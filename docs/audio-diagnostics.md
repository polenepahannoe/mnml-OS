# Measuring unwanted ducking on a stock MINIMAL

**Status** — Procedure for a human operator. No hardware measurement
has been made here. The question is whether an already sounding part
loses level when kick, clap, hats and bass coincide, and what controls
the loss. A louder mix can mask the bass without changing its gain.

Use ordinary playback and the analog output only. Leave the instrument
closed and the installed firmware untouched. Use a disposable session
or an existing test pattern without overwriting user work. Start with
monitoring low and mute monitors while connecting cables.

## 1. Fix the recording chain

- Connect the normal audio output to suitable line inputs. Record
  unprocessed stereo WAV, preferably 24-bit at 48 kHz. Disable input
  auto-gain, pads that change automatically, interface DSP, DAW inserts,
  bus limiting, normalization and time stretching. Avoid microphone
  recordings. Check each channel separately.
- Log device version, output and power source, instrument master, part
  levels, pan, voice settings, effect amounts, interface model, input gain
  and DAW settings. Photograph the settings privately if useful.
- Rehearse the loudest combination. Set fixed input gain for peaks near
  −12 dBFS with no overload indicators. Keep at least 6 dB of margin.
  If anything clips, lower gain and redo the **whole** set. Never raise
  monitoring to compensate for suspected dips.

## 2. Create a controlled event

At 120 BPM in 4/4, use 16 straight sixteenths per bar (125 ms each).
Use a steady bass note starting at step 1 and sustained past step 9.
Place one short kick, clap and closed hat together on **step 9**
(1.000 s after step 1). Keep the remaining steps clear. Allow a quiet
bar between trials if tails persist. If a sustained note is unavailable,
use an identical repeated bass phrase and compare corresponding notes
and envelope positions. Mark that limitation.

Keep velocity, accents, note length, patch, swing and routing constant.
Disable random changes, modulation, sends and optional effects where
possible. Record unavoidable settings. Never assume a control bypasses
a particular processor. Use the same trigger pattern and document whether
parts were removed by muting or by omitting events. Mutes may change a
detector input.

## 3. Record matched takes

Use B for bass, K for kick, C for clap and H for hats. Record at least
three repeats of each condition, keeping several steady loops per take.
Discard the first loop after a change. Alternate the order of reference
and test takes and repeat B alone at the end to check drift.

| Set | Active parts or edit | Purpose |
| --- | --- | --- |
| Reference | Silence, B, K, C, H separately | Check noise, natural decay and spectral overlap |
| One drum | B+K, B+C, B+H | Look for a specific trigger |
| Two drums | B+K+C, B+K+H, B+C+H | Locate the onset of a load-dependent change |
| Full | B+K+C+H and K+C+H without B | Reproduce the complaint and measure drum bleed |
| Timing | Move C to step 10 and H to 11, then move K alone in a separate take | Test coincidence versus a kick-locked dip |
| Trigger control | Repeat the strongest case with the suspect part at minimum audible level, then with its event absent | Separate event dependence from contribution to the mix |

Record a matching drums-only take for each combination used in a
measurement. If the sustained test is clean, repeat with the original
performance pattern, including a simultaneous bass onset on step 9.
This checks retrigger and voice competition that the sustained test
might miss. Compare with its own bass-only reference.

## 4. Measure a part, then inspect the whole mix

1. Align takes by the grid and the bass onset. Use the expected step-9
   time as zero even on B alone. Verify alignment across loops. Do not
   normalize individual takes or align by the loudest peak.
2. In B alone choose a stable, isolated bass harmonic and use identical
   narrow-band filtering on all takes. Log frequency, bandwidth and
   filter delay. Inspect the matched drums-only control in the same band
   and windows. Aim for at least 20 dB below the measured tone, well above
   the noise floor for the tone itself. If there is overlap, try another
   note or harmonic, or mark those windows inconclusive. A kick can add
   energy or cancel bass at the same frequency.
3. Measure band RMS in matching 80 ms windows every 10 ms from −300 ms
   through +800 ms. Compute the level difference for each window with
   `D(t) = 20 log10(RMS_mix(t) / RMS_B(t))`. Subtract the median
   pre-event difference between −300 and −100 ms to estimate the change
   around the event. Also retain the raw pre-event levels to detect
   constant attenuation. A result of −4 dB means the measured tone fell
   4 dB relative to its normal envelope. Skip silence and contaminated
   windows. Whole-mix RMS alone cannot measure part gain.
4. Report the largest reliable drop, time to minimum and first return
   within 1 dB of baseline for at least 100 ms. Mark missing recovery
   or obscured onset explicitly. The window and filter smear fast
   changes. Report medians and ranges across repeats and compare with
   B-versus-B drift. Check a second harmonic before inferring gain change.
5. Separately inspect unfiltered peak dBFS, RMS, crest factor (peak minus
   RMS in dB), flattened peaks, added harmonics and abrupt note cutoffs.
   Listen at matched playback loudness using copies. Retain raw files.

## 5. Change one variable at a time

Repeat the strongest condition and matching references after **each**
change, then restore the baseline. Use documented dB values where
available, otherwise log exact knob or parameter positions.

| Intervention and observation | Hypothesis to investigate |
| --- | --- |
| Lower only the interface gain. Distortion or dipping disappears after accounting for the new gain. | Capture overload or automatic processing |
| Reduce all part levels together, keeping master fixed. Dipping eases as peaks fall and recovery is gradual. | Shared gain control or limited internal headroom |
| Lower only the instrument master. The effect persists after matching playback levels. | The change may occur before that control. Its actual position is unknown. |
| A quiet kick still predicts the dip, even when moving the other hits. Removing the kick event eliminates it. | Trigger-linked ducking or a detector receiving a separate feed |
| Toggle one documented dynamics or effect control, if available. The effect follows it across repeats. | That setting influences the path. The specific implementation remains unknown. |
| Peaks flatten and harmonics rise with no measurable recovery tail. | Clipping or saturation |
| A note ends or restarts abruptly at a repeatable event count. | Voice allocation, choking or retriggering |
| The tone stays stable in clean bands but sounds quieter in the mix. | Perceptual masking or a timbre change |

These are competing explanations and can coexist. Neither the test nor
the name `Compressor` establishes a firmware cause.

## Record for review

Keep raw audio private and outside Git. Share a table of measurements
with the settings above, the event grid, units, excluded windows and a
short statement of what would contradict the leading explanation.

```text
Take / repeat | active parts | single change | peak dBFS | tone Hz / bandwidth
Pre-event dBFS | drum margin dB | min change dB | time to min ms | recovery ms
Observed artifact | repeat range | confounds | next control
```
