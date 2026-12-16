"""Replay the archived read-only inspection on a matching local input."""

import argparse
import hashlib
import io
from contextlib import redirect_stdout
from pathlib import Path

import minimal_inspect

REFERENCE = Path(__file__).resolve().parents[1] / "minimal_inspection.txt"


def replay(firmware: Path, reference: str) -> str:
    """Check identity before parsing, then compare the entire inspector output."""
    if not firmware.is_file():
        raise ValueError("expected a regular firmware file")
    with firmware.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    if reference.partition("\n")[0] != f"SHA256: {digest}":
        raise ValueError("SHA-256 differs from the archived report. Inspection skipped.")

    output = io.StringIO()
    with redirect_stdout(output):
        minimal_inspect.inspect(firmware)
    report = output.getvalue()
    if report != reference:
        raise ValueError("inspector output differs from the archived report")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("firmware", type=Path, help="local MINIMAL v1.0.58 image")
    args = parser.parse_args()
    try:
        report = replay(args.firmware, REFERENCE.read_text(encoding="ascii"))
    except (OSError, ValueError) as error:
        parser.exit(1, f"Inspection failed: {error}\n")
    print(report, end="")


if __name__ == "__main__":
    main()
