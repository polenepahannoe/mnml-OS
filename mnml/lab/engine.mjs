import { stepAt, stepFrames } from "./pattern.mjs";
import { BassVoice, Voices } from "./voices.mjs";

// Unit-bounded instruments, one drum per lane, bass scaled by sqrt(capacity).
// Even four perfectly correlated voices leave room at unity master gain.
export const levels = [0.28, 0.14, 0.09, 0.20];

class Drum {
  constructor(index, rate) {
    this.index = index;
    this.rate = rate;
    this.age = Infinity;
    this.noise = index;
  }

  trigger(step) {
    this.age = this.phase = this.low = 0;
    this.gain = step.velocity / 100;
    this.tune = 2 ** (step.notes[0] / 12);
  }

  sample() {
    const t = this.age++ / this.rate;
    if (t > 0.65) return 0;
    if (this.index === 0) {
      const hz = this.tune * (48 + 135 * Math.exp(-t * 45));
      this.phase += 2 * Math.PI * hz / this.rate;
      return this.gain * Math.sin(this.phase) * Math.exp(-t * 9);
    }

    this.noise = (Math.imul(1664525, this.noise) + 1013904223) >>> 0;
    const noise = this.noise / 2147483648 - 1;
    const clap = this.index === 1;
    const hz = this.tune * (clap ? 950 : 7200);
    this.low += (noise - this.low) * (1 - Math.exp(-2 * Math.PI * hz / this.rate));
    const high = noise - this.low;
    // Three close palm strikes followed by a diffuse tail, or a short bright hat.
    const envelope = clap
      ? (t < 0.033 ? Math.exp(-(t % 0.011) * 230) : Math.exp(-(t - 0.033) * 22))
      : Math.exp(-t * 49);
    return Math.tanh(high * (clap ? 2.1 : 3.5)) * this.gain * envelope;
  }
}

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

export class Engine {
  constructor(rate, pattern) {
    this.rate = rate;
    this.pattern = pattern;
    this.reset();
  }

  reset() {
    this.frame = this.next = this.tick = 0;
    this.drums = [0, 1, 2].map(i => new Drum(i, this.rate));
    this.duck = new Duck(this.rate);
    this.peaks = [0, 0, 0, 0, 0];
    this.setMode();
  }

  setMode() {
    this.pool = new Voices(this.pattern.bass.mode);
    this.voices = this.pool.slots.map(() => new BassVoice(this.rate));
    this.bassScale = levels[3] / Math.sqrt(this.voices.length);
  }

  update(pattern) {
    this.pattern = pattern;
    if (this.pool.mode !== pattern.bass.mode) this.setMode();
  }

  advance() {
    const length = stepFrames(this.rate, this.pattern, this.tick);
    for (let i = 0; i < 4; i++) {
      const track = this.pattern.tracks[i];
      const hit = stepAt(this.pattern, i, this.tick);
      if (!hit || !hit.velocity || track.mute) continue;
      if (i === 3) {
        const end = this.frame + Math.round(length * hit.gate / 100);
        for (const pitch of hit.notes.slice(0, this.voices.length)) {
          this.pool.noteOn(pitch, end, hit.velocity, hit.accent);
        }
      } else {
        this.drums[i].trigger(hit);
        if (i === 0 && this.pattern.duck.enabled) this.duck.trigger();
      }
    }
    this.tick++;
    this.next += length; // Keep fractional frames to avoid cumulative tempo drift.
  }

  mix(i, signal) {
    const track = this.pattern.tracks[i];
    const value = track.mute ? 0 : signal * track.volume / 100;
    this.peaks[i] = Math.max(this.peaks[i], Math.abs(value));
    return value;
  }

  sample() {
    const { bass, duck, master } = this.pattern;
    this.pool.expire(this.frame);
    if (this.frame >= this.next) {
      // Touching gates are separate attacks even if they share a frame.
      this.voices.forEach((voice, i) => {
        if (!this.pool.slots[i]) voice.owner = null;
      });
      this.advance();
    }
    this.frame++;
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      sum += this.mix(i, this.drums[i].sample() * levels[i]);
    }
    let chord = 0;
    for (let i = 0; i < this.voices.length; i++) {
      chord += this.voices[i].sample(this.pool.slots[i], bass);
    }
    sum += this.mix(3, chord * this.bassScale * this.duck.sample(duck));
    const output = sum * master / 100;
    this.peaks[4] = Math.max(this.peaks[4], Math.abs(output));
    return output;
  }
}
