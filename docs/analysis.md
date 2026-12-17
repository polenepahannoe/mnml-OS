# Replaying the MINIMAL inspection

Run from the repository root with Python 3.11 or newer. Everything runs on
the host using the standard library. There is no hardware or network step.

## Externally reported reproduction

A project collaborator reports independently replaying the inspection
on the original uploaded firmware with Python 3.13.5. They reported
that the SHA-256 below and the entire archived report matched exactly.
This is an external report. The Assignment 002 implementation and tests
did not access the binary. The match supports reproducibility of the
inspection while leaving device behavior and the proposed address map
unverified.

## With only the checkout

```sh
git rev-parse HEAD
python3 --version
python3 -B -m unittest -v tests.test_analysis
```

The tests pin the two original files from commit `6756977`, check the
[report](../minimal_inspection.txt) for consistent section boundaries
and name offsets, and exercise the original inspector on an inert example
in a temporary directory. They also cover rejection of malformed input,
a changed digest and changed output. The example contains no vendor bytes.

## Reproduce the archived report locally

Use a lawfully obtained, **unpacked**, stable local copy of the image
identified in the report. Keep it outside this checkout and outside
cloud snapshots, CI, commits and issues. Work on a machine where you
already have the file. Disconnect the instrument. Do not open a device
path or point output redirection at the input.

```sh
python3 -B -m mnml.analysis /absolute/path/to/local-image.bin
```

1. The wrapper checks for a regular file and computes its SHA-256.
   The archived input is labeled v1.0.58 and has 1,416,001 bytes.
   The expected digest comes from the report's first line.
   ```text
   4de0d2cc41eb13dd7f33104e896a63368f15d6be1cc085f85a8a2401d12c41ab
   ```
2. A mismatch stops before parsing. For a match, the unchanged
   [inspector](../minimal_inspect.py) reopens the file read-only and
   prints its own input digest, metadata, section table and candidate
   references into memory. Leave the file unchanged throughout both reads.
3. Success prints the complete text to stdout and exits zero only if it
   matches the archive, including the second digest. No output file is
   required. A different image or report returns a nonzero status.
   Check the input version, whether it is still in an archive, the Git
   revision and the original file hashes. Keep discrepancies as separate
   observations. Do not replace the baseline or relax the digest check.

Record the Git revision, Python version, input size, digest, exit status
and any discrepancy in the research notes. Share metadata only. The
digest checks identity against one recorded input. It cannot authenticate
the publisher, verify the two unknown header fields or establish that any
image will boot.

## Limits of the original tool

The inspector assumes one layout and performs partial bounds checks. For
example, it indexes the fourth section for a code-range heuristic and
uses fixed-width reads at offsets taken from the file. A short table or
truncated metadata can raise a Python exception. Keep arbitrary inputs
away from this version. Study new revisions in a separate reviewed
workflow with independent evidence and synthetic tests.

See [Architecture and evidence](architecture.md) for the actual
heuristics and what they leave unresolved.
