# Firmware architecture and evidence

## Scope of the audit

At `6756977` the repository contained a title, a read-only
[Python inspector](../minimal_inspect.py) and one [text report](../minimal_inspection.txt).
There was no binary, source tree for the instrument, build system,
test suite, CI or audio capture. The inspector labels its target
MINIMAL v1.0.58. The report itself has no independently established
version or provenance beyond its recorded digest.

**Confirmed** below means visible in those two files or reproducible
arithmetic on the text. **Candidate** means a possible interpretation
of those observations. All addresses, function identities, class
relationships and execution paths remain unverified on the instrument.

## Container model

The script reads little-endian 32-bit fields. It checks for `cmtd` and
a total length, takes the inner offset from outer `+0x28`, checks
`mmtd` and a length through EOF, and reads a count at inner `+0x20`.
From inner `+0x24` it consumes a 12-byte `sect` header (marker,
address, size) and payload per section, rejecting leftover data.

The report gives 1,416,001 bytes, product field 16 and an entry field
of `0xc0a24720`. Words at outer and inner `+0x08` are reported as
`0x08eef40c` and `0x5d76f2ab`. Their algorithms, coverage and even
their roles as checksums are unknown. No boot or update behavior has
been established.

| Section in file order | Payload offset | Reported base | Bytes (hex) |
| --- | --- | --- | --- |
| 1 | `0x00000060` | `0xc0ab6720` | `0x10b8` |
| 2 | `0x00001124` | `0xc0ab6310` | `0xec` |
| 3 | `0x0000121c` | `0xc0ab6400` | `0x200` |
| 4 | `0x00001428` | `0xc0959c00` | `0xd76c0` |
| 5 | `0x000d8af4` | `0xc0959970` | `0x290` |
| 6 | `0x000d8d90` | `0xc0a312c0` | `0x80599` |
| 7 | `0x00159335` | `0xc0ab5514` | `0x80c` |

The payloads total 1,415,833 bytes. The first 84 bytes and seven
12-byte headers account for the remaining 168 bytes. All 31 listed
name offsets agree with `base + file_offset - payload_offset` within
their sections. The entry field falls inside the fourth reported
range. These cross-checks only establish consistency of the report.

## What the names suggest

Search the report for the fragments below. Names are abbreviated for
readability. Each row presents a question for future work.

| Observed name fragments | Candidate role | What would distinguish it |
| --- | --- | --- |
| `SoundEffect10Compressor` | Dynamics processing | Test whether level loss follows summed level, a particular trigger or an effect setting. An unused class is also possible. |
| `VoiceAssignerBaseMono`, `VoiceAssignerMono`, `VoiceAssignerLegato`, `VoiceAssignerLoop` | Note allocation or articulation policies | Compare overlapping and separated notes for pitch priority, envelope retrigger and glide. The voice limit is unknown. |
| `OSCTB303Generator`, `TB303FilterSlope`, `TB303AccSlope`, `RandomLFO` | Oscillator, envelopes and modulation | Compare controlled pitch, accent and decay changes. A name alone cannot identify a DSP algorithm. |
| `SequencerEngine`, `SequencerPlayer`, `VoicePlayer`, `SequencerHostController` | Scheduling and playback | Compare repeatable onset times with step edits and transport changes. Timing resolution and event ordering are unknown. |
| `SequencerRecorder`, `RealTimeRecorder`, `StepRecorder`, `MIDINoteMap` | Recording and note translation | Compare step and real-time entry on the same musical phrase. |
| `DataArchiverPattern`, `DataArchiverTrack`, `DataStructureBass`, `DataHandlerBass`, `PrmLockTrackTemplate` | Pattern, track, bass and parameter-lock data | Compare documented behavior across recalled user patterns. No field offsets, format or spare capacity are established. |

One model to test is that pattern events drive a player, an allocator
selects a voice, and bass and drums meet in a shared mix. The report
contains no call graph or audio routing. A compressor could be per
part, on a bus, optional, or absent from the active path. The
[ducking experiment](audio-diagnostics.md) tests audible predictions
without presuming that model.

## How to read a candidate

The inspector searches a filtered set of printable runs 5–200
characters long. For example, the report places
`N11SoundEffect10CompressorE` at file offset `0x00156fe0`.
The section-six calculation yields `0xc0aaf510`. The report then lists
a name reference at `0xc0ab0a70`, a candidate runtime type information
(RTTI) object at `0xc0ab0a6c`, and a candidate typeinfo slot at
`0xc0aaef54`. None of these identifies a processing function.

- Raw four-byte matches can be unaligned or coincidental. Treating the
  preceding word as the start of a C++ RTTI object assumes a layout.
- The script labels 21 possible virtual table slots by checking whether
  the following four words fall inside section four. Executability,
  calling convention, dispatch order and reachability are all open.
  `VoicePlayer` even has two candidate slots.
- The exact `DUCK` alternative can never match. The scanner excludes
  four-character runs before applying the name filter. No conclusion
  about a ducking feature follows from its absence.

For a stronger claim, record the input digest, file offset, method,
competing interpretation and independent evidence. Repeat the
[read-only replay](analysis.md), then compare with a separately
derived layout or documented symbols and controlled measurements.
A replay verifies reproducibility. Correlated audio alone cannot bind
a particular function to an address.
