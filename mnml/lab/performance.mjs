import { firstAcid, modes } from "./pattern.mjs";

export class Performance {
  constructor(pattern, send) {
    this.pattern = pattern;
    this.send = send;
    this.acid = this.lane = firstAcid;
    this.index = this.serial = 0;
    this.keys = new Map();
  }

  select(lane, index = 0) {
    if (lane !== this.lane) this.releaseAll();
    this.lane = lane;
    this.index = index;
    if (this.pattern.tracks[lane].kind === "acid") this.acid = lane;
  }

  // Each physical key owns its original lane, even across repeated pitches.
  press(key, midi, { quick = false, write = false, tick = null } = {}) {
    if (this.keys.has(key)) return;
    const lane = quick ? this.acid : this.lane;
    const track = this.pattern.tracks[lane];
    const pitch = track.patch ? midi : midi - 48;
    const token = ++this.serial;
    if (write || tick !== null) {
      const index = (tick ?? this.index) % track.length;
      const step = track.steps[index];
      const overlap = [...this.keys.values()].some(k => k.lane === lane && k.index === index);
      const capacity = track.patch ? modes[track.patch.mode] : 1;
      step.notes = overlap && capacity > 1 ? [...step.notes, pitch].slice(-capacity) : [pitch];
      step.active = true;
      this.keys.set(key, { lane, token, index });
    } else {
      this.keys.set(key, { lane, token });
    }
    this.send({ note: { lane, pitch, token } });
  }

  release(key) {
    const held = this.keys.get(key);
    if (!held) return;
    this.send({ release: held.token });
    this.keys.delete(key);
  }

  releaseAll() {
    for (const key of this.keys.keys()) this.release(key);
  }
}
