# mnml OS

An experimental alternative firmware research project for the Sonicware
deconstruct MINIMAL groovebox. The first questions are why the bass can
seem to duck when the drums hit together and how to make a pattern evolve
without losing the original groove.

**Current scope is host-only.** This repository contains read-only
research tools and an independent browser groovebox. There is no installable
firmware. The cause of ducking, processor roles, memory addresses and
available voice count remain open questions.

## Play the virtual groovebox

From the repository root, start a static server with Python 3.11+.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory mnml/lab
```

Open `http://localhost:8765/` in a modern browser, start with your
monitor volume low and press **Play**. The default has nine drums, a
stereo sample lane and a mono acid synth. Use **+ Acid 2** for a second
independent melody. Select a row and open **Keyboard** to play or record.
**Bass listen** lets you compare ducking with the drum triggers intact.
All synthesis and sample decoding run locally. No packages are required.

- [Playing, recording and audio checks](docs/groovebox.md)
- [Prioritized manual compatibility checklist](docs/compatibility.md)
- [GitHub Pages setup for the owner](docs/pages.md)

## Python research tools

Use Python 3.11 or newer from the repository root. The standard library
is sufficient. No device, vendor image or network access is needed.

```sh
python3 -m unittest discover -s tests -v
python3 -m mnml.sequencer
```

The demo prints four 16-step loops. Each `x` is a hit and `.` is a rest.
Watch for the extra clap on even cycles and the bass
change on the last fill. The demo sends no MIDI and produces no audio.

```text
Cycle 1
kick x...x...x...x...
clap ....x...........
hats .x...x.....x.x.x
bass x...x..x..x.....
```

## Research and development

| Task | Start here |
| --- | --- |
| Measure bass loss while kick, clap, hats and bass coincide | [Stock hardware audio diagnostics](docs/audio-diagnostics.md) |
| Understand the archived findings and their limits | [Repository audit and firmware architecture](docs/architecture.md) |
| Reproduce the inspection on a matching private image | [Read-only analysis workflow](docs/analysis.md) |
| Program Euclidean rhythms, seeded probability, fills and cycle conditions | [Host sequencer examples](docs/sequencing.md) |
| Plan evolving patterns and optional two- then four-voice bass | [Roadmap and decision criteria](docs/roadmap.md) |

The original [inspector](minimal_inspect.py) and [report](minimal_inspection.txt)
are preserved as research artifacts. New Python code lives in [mnml/](mnml/),
automated checks in [tests/](tests/) and continuous integration in
[GitHub Actions](.github/workflows/host-tests.yml).

## Contributing

Read [AGENTS.md](AGENTS.md) and work on a development branch. Keep
proprietary firmware outside Git. Never flash or modify physical hardware.
Do not generate deployable firmware while integrity checks and recovery
procedures remain unverified. Any future sound or sequencing changes
should retain the instrument's mono behavior and performance workflow
by default.
