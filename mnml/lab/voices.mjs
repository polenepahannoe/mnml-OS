import { modes } from "./pattern.mjs";

// Each note-on owns a unique event, even when notes have identical pitch.
// The engine attaches DSP state to slots, never to a pitch number.
export class Voices {
  constructor(mode) {
    this.mode = mode;
    this.slots = Array(modes[mode]).fill(null);
    this.held = [];
    this.serial = 0;
  }

  noteOn(pitch, end, velocity, accent) {
    let slot = this.slots.indexOf(null);
    if (slot === -1) {
      slot = this.slots.indexOf(this.held[0]);
      if (this.slots.length === 1) slot = 0;
      else this.held.shift(); // steal the oldest, discarding its ownership
    }
    const note = { id: ++this.serial, pitch, end, velocity, accent };
    this.held.push(note);
    this.slots[slot] = note;
    return note;
  }

  noteOff(id) {
    const index = this.held.findIndex(note => note.id === id);
    if (index === -1) return;
    const [note] = this.held.splice(index, 1);
    const slot = this.slots.indexOf(note);
    if (slot !== -1) {
      // Last-note priority with fallback only for monophonic modes.
      this.slots[slot] = this.slots.length === 1 ? this.held.at(-1) ?? null : null;
    }
  }

  expire(frame) {
    for (let i = this.held.length - 1; i >= 0; --i) {
      if (this.held[i].end <= frame) this.noteOff(this.held[i].id);
    }
  }
}

// Polynomial correction at each waveform discontinuity to reduce aliasing.
function edge(phase, delta) {
  if (phase < delta) return -((phase / delta - 1) ** 2);
  if (phase > 1 - delta) return ((phase - 1) / delta + 1) ** 2;
  return 0;
}

export class BassVoice {
  constructor(rate) {
    this.rate = rate;
    this.owner = null;
    this.phase = this.amp = this.env = this.low = this.band = 0;
    this.attack = 0;
  }

  assign(note, bass) {
    if (note) {
      this.base = 440 * 2 ** ((note.pitch - 69) / 12);
      this.target = this.base * 2 ** (bass.tune / 12);
      const overlap = this.owner !== null;
      if (!overlap || !bass.glide) this.hz = this.target;
      if (!overlap || bass.mode !== "LEGATO") {
        this.attack = Math.round(this.rate * bass.ampAttack / 1000);
        this.env = 1;
        this.strength = note.velocity / 100;
        this.boost = note.accent ? bass.accent / 100 : 0;
      }
    }
    this.owner = note;
  }

  sample(note, bass) {
    if (this.owner !== note) this.assign(note, bass);
    if (!note && this.amp < 0.0001) return 0;

    const ms = this.rate / 1000;
    if (!note) {
      this.amp *= 1 - 1 / (ms * 13);
    } else if (this.attack > 0) {
      this.amp += (1 - this.amp) / this.attack--;
    } else {
      this.amp += (0.18 - this.amp) / (ms * bass.ampDecay);
    }
    this.env *= 1 - 1 / (ms * bass.envDecay);

    this.target = this.base * 2 ** (bass.tune / 12);
    this.hz += (this.target - this.hz) / Math.max(1, ms * bass.glide / 3);
    const delta = this.hz / this.rate;
    const t = this.phase;
    this.phase = (t + delta) % 1;
    const width = bass.wave === "Rect" ? bass.width / 100 : 0.5;
    let wave;
    if (bass.wave === "Saw") wave = 2 * t - 1 - edge(t, delta);
    else if (bass.wave === "Triangle") wave = 1 - 4 * Math.abs(t - 0.5);
    else {
      const pulse = (t < width ? 1 : -1) + edge(t, delta) - edge((t + 1 - width) % 1, delta);
      wave = (pulse - (2 * width - 1)) / (2 * Math.max(width, 1 - width));
    }

    // Topology-preserving state-variable filter, with a bounded cutoff.
    const cutoff = bass.cutoff * 2 ** (this.env * (bass.envAmount / 20 + this.boost));
    const g = Math.tan(Math.PI * Math.min(0.42, cutoff / this.rate));
    const damping = 1.6 - bass.resonance * 0.0145;
    const band = (this.band + g * (wave - this.low)) / (1 + g * (g + damping));
    const low = this.low + g * band;
    this.band = 2 * band - this.band;
    this.low = 2 * low - this.low;
    // The safety bound only catches resonant overshoot in the dry path.
    const tone = bass.driven ? Math.tanh(low * (1 + bass.drive / 10))
      : Math.max(-1, Math.min(1, low * 0.82));
    return tone * this.amp * this.strength * (0.72 + 0.28 * this.boost);
  }
}
