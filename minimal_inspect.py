#!/usr/bin/env python3
"""Read-only inspection of MINIMAL v1.0.58 firmware. No flashing or patching."""
import argparse, hashlib, re, struct
from pathlib import Path

def inspect(path):
    data = Path(path).read_bytes()
    def u32(offset):
        return struct.unpack_from("<I", data, offset)[0]
    if len(data) < 84 or data[:4] != b"cmtd" or u32(4) != len(data):
        raise ValueError("Unexpected outer container")
    image = u32(0x28)
    if data[image:image+4] != b"mmtd" or image + u32(image+4) != len(data):
        raise ValueError("Unexpected inner container")
    count = u32(image+32)
    pos = image+36
    sections = []
    for _ in range(count):
        if data[pos:pos+4] != b"sect":
            raise ValueError(f"Section marker missing at {pos:#x}")
        va, size = struct.unpack_from("<II", data, pos+4)
        pos += 12
        if pos+size > len(data):
            raise ValueError("Section exceeds file")
        sections.append((pos, va, size))
        pos += size
    if pos != len(data):
        raise ValueError("Unexpected trailing bytes")
    def address(offset):
        return next((va+offset-start for start,va,n in sections
                     if start <= offset < start+n), None)
    def refs(va):
        return [m.start() for m in re.finditer(re.escape(struct.pack("<I",va)),data)]
    print("SHA256:", hashlib.sha256(data).hexdigest())
    print(f"Size: {len(data):,}; product: {u32(0x10)}; "
          f"entry: {u32(image+28):#010x}")
    print("Header checksum-like fields (algorithm not verified):",
          f"{u32(8):#010x}, {u32(image+8):#010x}")
    print("\nSections: file offset, load address, size")
    for start,va,n in sections:
        print(f"{start:#010x} {va:#010x} {n:#010x}")
    targets = re.compile(r"VoiceAssigner|OSCTB303Generator|TB303.*Slope|"
                         r"Sequencer(?:Engine|Player|Recorder|HostController)|"
                         r"VoicePlayer|StepRecorder|RealTimeRecorder|"
                         r"DataStructureBass|DataHandlerBass|DataArchiverPattern|"
                         r"DataArchiverTrack|PrmLockTrackTemplate|MIDINoteMap|SoundEffect.*Compressor|RandomLFO|^DUCK$")
    print("\nSelected readable names and candidate references")
    for m in re.finditer(rb"[\x20-\x7e]{5,}", data):
        name = m.group().decode("ascii")
        if len(name)>200 or not targets.search(name):
            continue
        va = address(m.start())
        if va is None:
            continue
        print(f"\n{m.start():#010x} / {va:#010x} {name}")
        for r in refs(va):
            # Assumes a C++ RTTI object with name pointer in the second word.
            # Reference chains are candidates, not identified function semantics.
            ti = address(r-4)
            if ti is None:
                continue
            print(f"  name reference {address(r):#010x}; candidate RTTI {ti:#010x}")
            for q in refs(ti):
                qva = address(q)
                if qva is None or q+20>len(data):
                    continue
                words = struct.unpack_from("<4I",data,q+4)
                # vtable candidate: four subsequent words point to code section.
                _,code,code_size = sections[3]
                if all(code <= w < code+code_size for w in words):
                    print(f"    candidate vtable typeinfo slot {qva:#010x}; "
                          + " ".join(f"{w:#010x}" for w in words))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("firmware", type=Path)
    args = parser.parse_args()
    inspect(args.firmware)
