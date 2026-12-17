# Multitimbral groovebox and DSP lab

This independent browser instrument synthesizes its own drums and acid
sounds. It can also play audio selected from your computer. See the
[manual compatibility checklist](compatibility.md) for differences
from the stock instrument and [Pages setup](pages.md) for hosting.

## Play locally

Run from the repository root with Python 3.11+.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory mnml/lab
```

Open `http://localhost:8765/` in a current browser with AudioWorklet.
Use low monitoring levels. Play, Record or playing a key starts audio.
Space toggles playback. Pause silences voices and keeps the clock
position. Stop or Escape rewinds, clearing voices, noise and evolution.
Reset kit restores the demo after confirmation. Reload loses all edits
and local clips. Use localhost or HTTPS because opening files directly
can block browser modules. Ctrl+C stops the server.

## Track and step controls

The default has nine drums, a dedicated stereo sample lane and one mono
acid instrument. Select a row name to edit its sound. Each has a level
slider, mute button and pan control. The dedicated acid panel follows
the last selected acid row even while editing a drum. **+ Acid 2** adds
a different patch and melody. Removing it preserves its edits until
reload. Selection leaves sequenced voices alone.

- **Draw** toggles hits. **Edit** or Shift + click selects a pad without
  toggling. A bar shows velocity, a dot marks chance or a condition and
  a chevron marks accent. A plus after a pitch indicates multiple notes.
- In Draw, set length from 1–16. Shortening hides later steps. **Preview**
  auditions a Euclidean mask with the current pulses and rotation.
  Positive rotation delays hits. Apply saves the mask. Cancel restores
  the written rhythm. Clear track turns off all hits but keeps step data.
- In Edit, set **of** before **On**. On 2 of 3 plays on track cycles
  2, 5, 8… Chance and Fill must also pass. Try the Fill button for a
  pickup clap on step 16. Each track wraps at its own length.
- **Evolve** sets the probability of rotating a lane one step either
  way on later cycles. Track 1 stays fixed. Pitches, gates and conditions
  stay attached to grid positions. Set Evolve to zero to return to the
  written rhythm. Stop and replay with the same seed to repeat decisions.
  The [Python conventions](sequencing.md) carry over, but the browser's
  indexed 32-bit draws differ from Python's random stream.
- BPM spans 60–200. Swing delays offbeats while preserving pair length.
  Drag knobs vertically, hold Shift for fine changes or use arrow keys.
  Double-click restores the value from when that control was mounted.

## Keyboard and recording

**Keyboard** targets the selected row. Play the piano with mouse or
touch, or use A W S E D F T G Y H U J K for a chromatic octave. Use
the octave buttons to move the starting C. C3 plays drums and samples
at their untransposed pitch. Click away from number fields or selectors
before playing computer keys.

- **Step write** enters a note at a selected pad, stopped or running.
  Hold notes together to write a chord in a poly mode.
- **Record** starts playback if needed and writes triggers and pitches
  to the currently displayed sixteenth modulo lane length. A new note
  replaces the step pitches unless adding to a held chord. Velocity,
  gate and existing conditions remain editable. Recording is quantized
  to the display clock and may land a step early near a boundary.
- **Quick notes** and number keys 1–6 always play the last selected
  acid instrument. Assign opens six pitch selectors for that patch.
  Choose Done to play them. While writing from a drum row, quick notes
  write to the acid row at the corresponding step.
- Each press gets its own release token. Track changes, switching
  keyboard mode, Stop and focus loss release manual notes. One-shots
  play their finite tails. A running sequence continues on focus loss.

## Drum and sample sound controls

Use Sound to assign a generated drum to any of rows 1–9. Kick controls
set pitch sweep depth, modulation time, attack pulse and decay. Snare
uses pitched body, overtone and snappy noise. Other drums have bipolar
filtering, attack and decay. Nudge delays non-kick hits by 0–35 ms.
Hat choke on rows 5–6 gives priority to the last trigger.

Choose **Mono sample** on 7–9 or select **Stereo loop** on 10. Load a
local file, then draw a hit or play C3. PCM WAV is a good starting point.
The browser decodes locally at 48 kHz, averaging the first two channels
for mono. Stereo preserves both channels and duplicates a mono source.
No uploads, cloud storage or persistence. Choose short clips because
decoding and transfer to the worklet require memory.

- Negative filter values select low-pass, positive high-pass, zero bypass.
  Start is a percentage of the file. Length is a percentage of the
  remaining audio. Negative slope fades out and positive fades in.
- Pitch changes speed with linear interpolation. A shift of +12 semitones
  doubles playback speed. Tempo-following and independent stretching
  remain future work.
- Track 10 defaults to looping. A held key loops until release. Sequenced
  hits restart the loop, which runs until Stop, pause or another trigger.
  Crossfade overlaps up to half the selected region and shortens the
  repeat period. Switch Loop off for finite one-shots.

## Acid patches and the mixer

Saw, Square, Tri and Rect each feed a resonant low-pass with independent
filter and amplitude envelopes. Rect exposes pulse width. **Drive**
enables a nonlinear stage and its amount knob. Bypass leaves a safety
bound for resonant overshoot. Mono retriggers on overlap, Legato continues
its envelopes. Both take the first pitch and restore a held previous
note when a shorter overlap ends. Poly 2 and Poly 4 allocate free slots
first, then steal the oldest active owner. Each slot retains independent
phase, pitch glide, filter and envelopes. Changing mode resets only that
instrument. Gate scales the per-step percentage of the swung duration.

Cutoff, resonance, filter modulation, decay rates, tuning, drive, level
and pan affect ongoing audio. Oscillator changes are live. Velocity,
accent amount and amp attack latch at a fresh attack. Gate determines
scheduled note-off at onset. Glide acts on pitch transitions. Sample
crop and drum nudge take effect at the next trigger.

**Kick sounds → gain envelope → both acid tracks only.** Depth is the
fraction removed at maximum reduction. Linear attack and release
retrigger from current reduction. Bypass passes unity immediately.
Muting a kick suppresses its triggers. Zeroing its slider keeps silent
triggers. Bass listen solos the post-duck acid mix while preserving the
keying. Bass and master meters show recent stereo sample peaks with
visual decay. Reduction shows attenuation in dB. There is no master
compressor or automatic gain compensation.

At full level the ten non-acid rows have a combined absolute bound of
0.595 per channel. Each acid voice contributes at most 0.095 / √N for
capacity N. Two sets of four perfectly aligned voices add at most 0.38,
for a 0.975 bound before Master. Pan only attenuates. These conservative
fixed gains leave sparse poly patterns quieter than mono.

## Investigating the reported small change

Four-second, 48 kHz renders from Stop used the default demo for each
revision. For isolated readings drum faders were zero with triggers
retained. Values are wet minus bypass RMS in dB. The arrangements and
gain budgets differ between revisions.

| Version | Mode | Acid alone | Whole mix |
| --- | --- | ---: | ---: |
| PR #2, 55% depth, 6/240 ms | Mono | −1.46 | −0.42 |
| PR #2 | Poly 4 | −1.70 | −0.21 |
| Assignment 003, 82% depth, 3/360 ms | Mono | −3.56 | −0.91 |
| Assignment 003 | Poly 4 | −4.39 | −0.31 |

The earlier control did affect the audio. Drums dominated the whole-mix
measurement in Poly 4. Filter timbre can change without much RMS change.
The new tests compare the high-frequency content of sustained notes
using first-difference RMS relative to signal RMS, alongside level,
resonance, envelope, bypass and drive checks. These measurements apply
only to the browser model. They do not establish a hardware cause.

## Listening checks

1. Start with Mono. Compare steps 7 and 8 in Legato with glide around
   150 ms. Add Acid 2 and pan the pair apart. Change its patch, select
   Snare, then return to Acid 1 and check the original tone.
2. Choose Poly 4. Add C3 and D♯3 to the opening fifth. Use Bass listen.
   Hold a chord, set Env mod to zero and sweep Cutoff from 145 to
   2900 Hz. Raise resonance, compare Drive with bypass and try shorter
   decay settings. Keep monitoring levels safe.
3. Compare the first bar from Stop with ducking off and on. Watch
   reduction, check for recovery after each kick, then disable Bass
   listen and compare the same changes against the drums.
4. Import a short stereo WAV. Check one-shot and loop playback, C3
   against C4 and a held key during a track change. Verify Stop clears
   the sound. Test the six acid keys while a drum row is selected.

## Automated validation

Run with Node.js 24 and Python 3.11+ from the repository root.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 -m mnml.sequencer
python3 -m http.server 8766 --bind 127.0.0.1
```

Open `http://localhost:8766/tests/worklet.html` and run ten offline
renders. Expect PASS. This compares both output channels against the
engine within 0.00001, checks peaks and RMS and verifies stereo
separation for two panned synths. It runs separately from CI.
