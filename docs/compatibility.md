# MINIMAL workflow checklist

This checklist uses the *Sonicware deconstruct MINIMAL English manual*, printed page
numbers in the supplied PDF. The manual describes user-facing operations.
It cannot confirm a firmware implementation. The PDF and factory sounds
are excluded from the project.

**Implemented** means the action is available in the browser.
**Approximated** means a related workflow uses different timing, ranges
or synthesis. **Planned** identifies gaps for review. P0 covers the
core playing workflow, P1 the next musical comparisons and P2 broader
device functions. These priorities apply to the host instrument only.

| Priority | Manual pages | Status | Workflow and limits |
| --- | --- | --- | --- |
| P0 | 60–62, 67, 72, 116–117 | Implemented | Nine drum rows, mono sample options on 7–9, stereo loop on 10 and monophonic Acid 1 on 11. Select a row to edit it while the last acid controls remain accessible. |
| P0 | 60–65 | Approximated | Select original synthetic drum sounds. Both kick models expose tuning, tone, modulation time, attack pulse and decay. Snare has snappy level, tuning, overtone, nudge and decay. The remaining drums use tuning, bipolar LP/HP, attack, decay and positive nudge. |
| P0 | 66 | Implemented | Optional last-trigger choke on rows 5 and 6. On a same-step tie row 6 is processed last. |
| P0 | 67–70, 116 | Implemented | Local file decoding, mono downmix or stereo playback, start, length, filter, pitch, one-shot slope and loop crossfade. Stereo starts in loop mode. |
| P0 | 42, 67–70, 116 | Approximated | One in-memory clip per eligible row. Linear resampling changes duration. Crossfade overlaps the loop head and tail. Step hits restart loops on the ordinary sixteenth grid. The hardware's four-bar loop input and bank limits differ. |
| P0 | 72–77, 116 | Approximated | Saw, square, triangle, variable rectangular pulse, tuning, resonant low-pass, envelopes, accent, optional drive, level, overlap glide and gate. The host filter is a two-pole state-variable design. No stock ladder response or control calibration is claimed. |
| P0 | 24, 72, 78 | Implemented | Chromatic keyboard, octave shifts and six assignable acid notes. The quick keys stay independent of drum selection. |
| P0 | 38–41, 117 | Approximated | Select a pad and write notes while stopped or playing. Real-time recording uses the displayed step and captures pitch and triggers. It retains existing velocity and gate. No duration capture or exact physical key combinations. |
| P0 | 117 | Implemented | Independent 1–16 step lengths, track mute and playback with live edits. |
| P1 | 60–66, 116 | Planned | Broader original kits, multiple snappy noise types, SY/BS curves, feel and per-track random velocity. Factory recordings remain out of scope. |
| P1 | 68–71, 116 | Planned | Tempo-linked repitch, melodic and rhythmic stretching, loop retrigger position, isolator routing and persistent sample slots. |
| P1 | 72, 76–77, 116 | Planned | Sine sub-oscillator with octave and independent routing, S01 saw/square mix and rectangular sub, linked envelopes, decay curve, per-step glide flags and glide curve. |
| P1 | 38–43, 117 | Planned | Auto-advance, explicit ties, parameter locks, A–D variations and chaining, track-specific note divisions and performance fills. |
| P2 | 71, 116–117 | Planned | Pattern storage, sampling and export, isolator, sends, master effects, solo groups, transpose, MIDI and hardware interaction review. |

## Host extensions

Acid 2, optional two- and four-voice allocation on either acid track,
independent pan, Euclidean preview, probability, cycle conditions and
seeded evolution are host experiments. The Fill switch gates steps.
The kicks drive an optional **acid-only** gain envelope. The manual
lists a ducking compressor among master effects on p. 117. The browser
does not model that master effect or establish the cause of the
[reported hardware level loss](audio-diagnostics.md).

The track factory reserves names and patch construction through Acid 6
(rows 13–16). Only rows through 12 can be enabled. Recalculate the
stereo peak budget and profile worklet load before enabling more rows.
