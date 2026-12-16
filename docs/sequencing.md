# Host sequencer

Run `python3 -m mnml.sequencer` for four loops. Read left to right with
`x` for a hit and `.` for a rest. The demo uses four independent lanes.
It prints decisions only. There is no audio, timing, MIDI or device I/O.

## Build a lane

```python
from mnml.sequencer import Trigger, euclidean, render

pattern = euclidean(3, 8)  # x..x..x.
rules = {
    3: Trigger(on=2, every=2),
    6: Trigger(probability=0.5, fill=True),
}
for cycle in range(1, 5):
    hits = render(pattern, cycle=cycle, seed=23, rules=rules, fill=cycle == 4)
    print("".join("x" if hit else "." for hit in hits))
```

- **Grid.** `euclidean(pulses, steps, rotation=0)` returns a tuple of
  booleans. Use a positive integer length and zero to that many pulses.
  At zero rotation a nonempty rhythm starts on a hit. Each step adds
  `pulses` modulo `steps`. A wrap marks a hit. This chooses a particular
  phase of an evenly distributed rhythm. Positive rotation shifts hits
  later, negative earlier, wrapping around the loop.
- **Gates.** Rule indices start at **zero**. A rest stays silent, an
  unruled hit plays, and all conditions on a ruled hit must pass. Cycle
  numbers start at **one**. `on=2, every=3` plays on cycles 2, 5, 8 and
  so on. `fill=True` requires a fill, `False` excludes fills, and
  `None` ignores the fill state. The caller controls the fill flag.
- **Chance.** A hit passes if its draw is below `probability` in [0, 1].
  Zero mutes and one always passes this gate. For repeatable decisions
  use the same integer seed and cycle. Use distinct seeds to decorrelate
  lanes. Python's local `Random` receives the string `"seed:cycle"`
  with both numbers in decimal and draws once per step, including rests.
  Skipping cycles or muting a step leaves subsequent draws in place.

For gradual variation, change rotation at a loop boundary while keeping
the kick fixed. Rules stay attached to grid indices when the mask rotates.
A rule on a rest only takes effect once a hit lands there. Preserve an
unmodified pattern and its seed for instant recall. This is a host design
choice. Device clocking, pattern storage and control mapping remain open.
