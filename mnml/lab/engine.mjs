import { stepAt, stepFrames } from "./pattern.mjs";
import { BassVoice, Voices } from "./voices.mjs";
import { Drum, Sampler } from "./sounds.mjs";

// Fixed bus budgets. Adding a second acid instrument never moves the first fader.
export const levels = [0.11, 0.075, 0.063, 0.05, 0.034, 0.035, 0.046, 0.04, 0.042, 0.10];
export const acidLevel = 0.095;

export class Duck {
  constructor(rate) {
    this.ms = rate / 1000;
    this.age = Infinity;
    this.reduction = 0;
  }

  trigger() {
    this.age = 0;
    this.start = this.reduction;
  }

  sample({ enabled, attack, release, depth }) {
    if (!enabled) {
      this.age = Infinity;
      this.reduction = 0;
      return 1;
    }
    const t = this.age++ / this.ms;
    const peak = depth / 100;
    if (t < attack) this.reduction = this.start + (peak - this.start) * t / attack;
    else this.reduction = peak * Math.max(0, 1 - (t - attack) / release);
    return 1 - this.reduction;
  }
}

class Acid {
  constructor(rate, mode) {
    this.pool = new Voices(mode);
    this.voices = this.pool.slots.map(() => new BassVoice(rate));
    this.scale = acidLevel / Math.sqrt(this.voices.length);
  }

  sample(patch) {
    let sum = 0;
    for (let i = 0; i < this.voices.length; i++) {
      sum += this.voices[i].sample(this.pool.slots[i], patch);
    }
    return sum * this.scale;
  }
}

export class Engine {
  constructor(rate, pattern) {
    this.rate = rate;
    this.pattern = pattern;
    this.clips = new Map();
    this.reset();
  }

  reset() {
    this.frame = this.next = this.tick = 0;
    this.silence();
  }

  silence() {
    this.instruments = [];
    this.live = new Map();
    this.duck = new Duck(this.rate);
    this.update(this.pattern);
    this.clearMeters();
  }

  clearMeters() {
    this.peaks.fill(0);
    this.masterPeak = this.bassPeak = this.reduction = 0;
  }

  update(pattern) {
    this.pattern = pattern;
    this.instruments = pattern.tracks.map((track, i) => {
      const current = this.instruments[i];
      if (track.kind === "acid") {
        if (current?.pool?.mode === track.patch.mode) return current;
        return new Acid(this.rate, track.patch.mode);
      }
      if (track.kind === "sample") return current instanceof Sampler ? current : new Sampler(this.rate);
      if (current instanceof Drum && current.sound === track.drum.sound) return current;
      const drum = new Drum(this.rate, i + 1);
      drum.sound = track.drum.sound;
      return drum;
    });
    this.peaks = pattern.tracks.map((_, i) => this.peaks?.[i] ?? 0);
  }

  trigger(lane, pitch, velocity, end, accent = false, token = null) {
    const track = this.pattern.tracks[lane];
    if (!track || track.mute) return;
    const instrument = this.instruments[lane];
    let owner;
    if (track.kind === "acid") {
      owner = instrument.pool.noteOn(pitch, end, velocity, accent);
    } else if (track.kind === "sample") {
      instrument.trigger(this.clips.get(lane), track.sample, pitch, velocity, token);
    } else {
      if (this.pattern.choke && (lane === 4 || lane === 5)) this.instruments[9 - lane].age = Infinity;
      instrument.trigger(pitch, velocity, track.drum);
      if (track.drum.sound.startsWith("Kick") && this.pattern.duck.enabled) this.duck.trigger();
    }
    if (token !== null) this.live.set(token, { lane, instrument, owner });
  }

  release(token) {
    const key = this.live.get(token);
    if (!key) return;
    const { lane, instrument, owner } = key;
    this.live.delete(token);
    if (instrument !== this.instruments[lane]) return;
    if (owner) instrument.pool.noteOff(owner.id);
    else if (instrument instanceof Sampler) instrument.release(token, this.pattern.tracks[lane].sample);
  }

  advance() {
    const length = stepFrames(this.rate, this.pattern, this.tick);
    this.pattern.tracks.forEach((track, lane) => {
      const hit = stepAt(this.pattern, lane, this.tick);
      if (!hit || !hit.velocity || track.mute) return;
      const capacity = this.instruments[lane].voices?.length ?? 1;
      const gate = hit.gate * (track.patch?.gate ?? 100) / 10000;
      const end = this.frame + Math.round(length * gate);
      for (const pitch of hit.notes.slice(0, capacity)) {
        this.trigger(lane, pitch, hit.velocity, end, hit.accent);
      }
    });
    this.tick++;
    this.next += length;
  }

  // Return the left sample and expose the right without allocating a pair per frame.
  sample(playing = true) {
    const { tracks, duck, master } = this.pattern;
    for (const instrument of this.instruments) {
      if (!instrument.pool) continue;
      instrument.pool.expire(this.frame);
      if (playing && this.frame >= this.next) {
        instrument.voices.forEach((voice, i) => {
          if (!instrument.pool.slots[i]) voice.owner = null;
        });
      }
    }
    if (playing) {
      if (this.frame >= this.next) this.advance();
      this.frame++;
    }
    const gain = this.duck.sample(duck);
    this.reduction = Math.max(this.reduction, 1 - gain);
    let left = 0, right = 0, bassL = 0, bassR = 0;
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      const instrument = this.instruments[i];
      let a, b;
      if (track.kind === "acid") {
        a = b = instrument.sample(track.patch) * gain;
      } else if (track.kind === "sample") {
        const pair = instrument.sample(track.sample);
        a = pair[0] * levels[i];
        b = pair[1] * levels[i];
      } else {
        a = b = instrument.sample(track.drum) * levels[i];
      }
      if (track.mute) continue;
      a *= track.volume / 100 * Math.min(1, 1 - track.pan / 100);
      b *= track.volume / 100 * Math.min(1, 1 + track.pan / 100);
      this.peaks[i] = Math.max(this.peaks[i], Math.abs(a), Math.abs(b));
      if (track.kind === "acid") {
        bassL += a;
        bassR += b;
      }
      left += a;
      right += b;
    }
    this.bassPeak = Math.max(this.bassPeak, Math.abs(bassL), Math.abs(bassR));
    if (this.pattern.listen) {
      left = bassL;
      right = bassR;
    }
    left *= master / 100;
    this.right = right * master / 100;
    this.masterPeak = Math.max(this.masterPeak, Math.abs(left), Math.abs(this.right));
    return left;
  }
}
