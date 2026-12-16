import hashlib
import re
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import minimal_inspect
from mnml.analysis import REFERENCE, replay

ROOT = REFERENCE.parent


def sample() -> bytes:
    """An inert four-section example with one artificial reference chain."""
    sections = [
        (0x1000, b"VoiceAssigner\0"),
        (0x2000, struct.pack("<II", 0, 0x1000)),
        (0x3000, struct.pack("<5I", 0x2000, 0x4000, 0x4004, 0x4008, 0x400C)),
        (0x4000, bytes(16)),
    ]
    body = b"".join(
        b"sect" + struct.pack("<II", address, len(data)) + data
        for address, data in sections
    )
    header = bytearray(84)
    struct.pack_into("<4sI", header, 0, b"cmtd", len(header) + len(body))
    struct.pack_into("<I", header, 0x28, 48)
    struct.pack_into("<4sI", header, 48, b"mmtd", 36 + len(body))
    struct.pack_into("<II", header, 76, 0x4000, len(sections))
    return header + body


class ReplayTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "sample"
        self.data = sample()
        self.path.write_bytes(self.data)
        self.reference = f"""SHA256: {hashlib.sha256(self.data).hexdigest()}
Size: 190; product: 0; entry: 0x00004000
Header checksum-like fields (algorithm not verified): 0x00000000, 0x00000000

Sections: file offset, load address, size
0x00000060 0x00001000 0x0000000e
0x0000007a 0x00002000 0x00000008
0x0000008e 0x00003000 0x00000014
0x000000ae 0x00004000 0x00000010

Selected readable names and candidate references

0x00000060 / 0x00001000 VoiceAssigner
  name reference 0x00002004; candidate RTTI 0x00002000
    candidate vtable typeinfo slot 0x00003000; 0x00004000 0x00004004 0x00004008 0x0000400c
"""

    def test_read_only_replay(self):
        self.assertEqual(replay(self.path, self.reference), self.reference)
        self.assertEqual(self.path.read_bytes(), self.data)
        self.assertEqual(list(self.path.parent.iterdir()), [self.path])

    def test_unknown_digest_skips_inspector(self):
        self.path.write_bytes(self.data[:-1] + b"x")
        with patch.object(minimal_inspect, "inspect") as inspect:
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                replay(self.path, self.reference)
            inspect.assert_not_called()

    def test_same_digest_different_report(self):
        with self.assertRaisesRegex(ValueError, "output differs"):
            replay(self.path, self.reference.replace("product: 0", "product: 1"))

    def test_directory_rejected(self):
        with self.assertRaisesRegex(ValueError, "regular"):
            replay(self.path.parent, self.reference)

    def test_cli_rejects_unrelated_image_without_printing_report(self):
        result = subprocess.run(
            [sys.executable, "-m", "mnml.analysis", str(self.path)],
            cwd=ROOT, capture_output=True, text=True, timeout=10,
        )
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertIn("SHA-256", result.stderr)
        self.assertEqual(self.path.read_bytes(), self.data)

    def test_original_inspector_rejects_malformed_containers(self):
        for offset, value, error in [
            (0, b"bad!", "outer container"),
            (48, b"bad!", "inner container"),
            (84, b"bad!", "Section marker"),
            (92, struct.pack("<I", 1024), "Section exceeds file"),
            (80, struct.pack("<I", 3), "trailing bytes"),
        ]:
            with self.subTest(error=error):
                self.path.write_bytes(self.data[:offset] + value + self.data[offset + 4:])
                with self.assertRaisesRegex(ValueError, error):
                    minimal_inspect.inspect(self.path)


class ArchiveTests(unittest.TestCase):
    def test_original_files_unchanged(self):
        for path, expected in [
            (ROOT / "minimal_inspect.py",
             "207616e211125426c31c2a2d176824d1db5e6583f8704dd02abc72bb00fb278b"),
            (REFERENCE,
             "189fda73a0b74c32d8e44cf68c58378c7969cfec4c91952108d9148930be32f7"),
        ]:
            with self.subTest(path=path):
                self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(), expected)

    def test_report_arithmetic_only(self):
        # Internal consistency cannot confirm a device memory map.
        report = REFERENCE.read_text(encoding="ascii")
        sections = [
            tuple(int(x, 16) for x in row.split())
            for row in re.findall(r"^0x\w+ 0x\w+ 0x\w+$", report, re.M)
        ]
        self.assertEqual(len(sections), 7)
        end = 84
        for start, _, size in sections:
            self.assertEqual(start, end + 12)
            end = start + size
        self.assertEqual(end, 1_416_001)

        names = re.findall(r"^(0x\w+) / (0x\w+) ", report, re.M)
        self.assertEqual(len(names), 31)
        for offset, address in names:
            pos = int(offset, 16)
            mapped = [base + pos - start for start, base, size in sections
                      if start <= pos < start + size]
            self.assertEqual(mapped, [int(address, 16)])
        self.assertEqual(report.count("candidate vtable typeinfo slot"), 21)
