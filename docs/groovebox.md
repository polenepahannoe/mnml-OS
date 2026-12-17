# Virtual groovebox and DSP lab

The lab is an independent host instrument for testing musical ideas.
It synthesizes every sound locally. It uses no firmware, hardware,
samples or vendor code. It makes no attempt at cycle-accurate emulation.
The [collaborator's inspection replay](analysis.md#externally-reported-reproduction)
is separate research.

## Run locally

With Python 3.11+ installed, run from the repository root.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory mnml/lab
```

Open `http://localhost:8765/` in a current browser supporting Web Audio
and AudioWorklet. Start at a low monitoring level. **Play** creates the
audio context. Pause keeps your place. The square Stop button rewinds
all lanes and resets voices, noise, envelopes and evolution while retaining
edits. Reset kit restores the demo after confirmation. Edits live in memory
and disappear on reload. Stop the local server with Ctrl+C.

Use localhost or HTTPS. Opening the HTML from disk can block worklet
modules. The static files use relative paths and require JavaScript MIME
types for `.mjs`. They can run under a project subdirectory. No GitHub
Pages deployment or settings change is part of this assignment.

## Make a pattern

- **Draw** toggles pads. Select the track name to change its length
  (1–16 sixteenths). Shortening a track hides later steps without deleting
  them. **Generate** replaces only the active-length rhythm with the
  selected Euclidean pulse count and signed rotation. Positive shifts
  delay hits. **Clear track** turns off all 16 hits but retains step data.
- **Edit** or Shift + click selects a pad without toggling it. The short
  line shows velocity. Drum pitch is a semitone offset. Bass uses up to
  four note selectors with C4 = MIDI 60. A plus on the pad means a chord.
  The small chevron marks an accent. Gate is a percentage of the current
  swung step duration. Use more than 100% for overlapping notes.
- **Chance** runs from 0 to 100%. For a conditional hit, set **of** first,
  then **On**. For example, 2 of 3 plays on track cycles 2, 5, 8 and so
  on. Fill can be Any, Only or Never. All gates must pass. A dot denotes
  chance or a condition. The latching **Fill** button enables the demo's
  step-16 pickup clap.
- **Seed** determines probability and evolution. **Evolve** is the chance
  on each later lane cycle to rotate its written hit mask one step earlier
  or later. Kick stays fixed. The pads show the written pattern. Pitch,
  velocity, accent and gates stay at their original grid positions. Set
  Evolve to zero to return immediately to the original rhythm. Stop and
  play to reproduce the same decisions.
- **BPM** covers 60–200. Swing lengthens the first sixteenth of each pair
  and shortens the next by the same amount. The display counts global
  16-step bars while each track wraps at its own length.
- Drag knobs vertically, hold Shift for finer movement or use arrow keys.
  Double-click a knob to restore its default. M mutes a lane. Use the
  lane sliders for individual volume and Master for output level.

The [Python conventions](sequencing.md) carry over to the browser.
Internally steps are zero-based, cycles one-based and each lane uses
the base seed plus its zero-based lane number. The UI labels pads 01–16.
The browser uses a 32-bit integer hash indexed by seed, cycle and step
instead of Python's string-seeded random stream. Decisions are repeatable
within each implementation. Identical numeric seeds can yield different
hits between them.

## Listen and compare

1. Start the demo in **Mono**. Solo each part by muting the others.
   Check for the falling kick tone, clustered clap, short bright hats
   and bass. Change Master and check that the scope and recent output
   peak follow it. Zero should give silence. Return Master to 80%.
2. Leave bass playing alone. Compare **Saw** and **Square**. Sweep
   Cutoff and Reso. Env mod sets filter sweep depth. Env decay sets
   how fast that sweep closes. Amp decay controls the independent
   volume envelope towards sustain. Accent boosts marked notes and
   their filter sweep. Compare step 7 into 8 using Glide around 150 ms.
   **Mono** retriggers both envelopes. **Legato** keeps them running
   on overlap. Both use the first pitch and return to a still-held
   previous note when a shorter overlapping note ends.
3. Switch to **Poly 2** to hear the opening fifth. Edit bass step 1
   and add C3 and D♯3 in slots three and four. Switch to **Poly 4** to
   hear them. Lengthen the gate and try successive chords. A free slot
   is used first, then the oldest active note is stolen. Each note-on
   owns a unique ID so a late release cannot cut off the new note.
   Capacity limits the number of pitches taken in selector order.
   Changing mode clears sounding bass voices.
4. Unmute all lanes. Compare the same first bar from Stop, first with
   ducking bypassed and then enabled. Try depth 80%, attack 5 ms and
   release 300 ms. Listen for bass recovery after each kick. Mute the
   kick to remove its trigger. Alternatively turn its slider to zero
   to keep a silent trigger. Compare the bass meter with the master.
5. Try a seven-step hat lane with three pulses and rotate it. Give one
   active step 50% chance. Set Evolve above zero, note the seed, and
   compare two passes from Stop. The playheads should wrap independently
   and the decisions should repeat.

## Signal path and limits

The worklet advances a sample clock, retaining fractional frames across
steps. The UI only displays time and sends control changes. Kick uses a
sine pitch sweep. Clap and hats use seeded filtered noise with different
envelopes. Each bass slot has its own oscillator phase, glide, resonant
low-pass state, amplitude and filter envelopes. The bass uses a smoothed
waveform discontinuity and bounded drive. A kick starts a linear bass-only
gain reduction and recovery. Depth is the fraction removed at maximum
reduction. Retriggers start at the current reduction. Bypass clears it
and passes unity gain. The stock instrument's routing remains unknown.

At maximum settings the unit-bounded kick, clap and hat are scaled by
0.28, 0.14 and 0.09. Bass sums N voices at 0.20 / √N per voice. The
worst aligned four-voice sum is therefore bounded by 0.91 before Master.
The output is mono. The display reports sample peaks with visual decay.
It does not measure loudness or true peak. There is no automatic gain compensation.
Real-time stability and sound quality depend on browser and device.
Physical sound character, processor load and hardware polyphony remain
unverified.

## Automated checks

Run from the repository root with Node.js 24 and Python 3.11+.
No package installation is required.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 -m mnml.sequencer
```

For a browser integration check, serve the repository root locally in a
separate terminal.

```sh
python3 -m http.server 8766 --bind 127.0.0.1
```

Open `http://localhost:8766/tests/worklet.html` and press **Run eight
offline renders**. This silent test renders two bars at 120 BPM and
48 kHz for each mode with and without ducking. It checks for nonzero
signal, headroom, reduced RMS on this test pattern and sample agreement
with the engine within 0.00001. Expect **PASS**. It exercises browser
integration separately from the Node and Python CI jobs. Listening
remains a human check.
