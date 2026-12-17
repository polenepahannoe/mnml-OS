const limit = value => Math.min(1, Math.max(-1, value));

class Filter {
  low = 0;

  process(value, amount, rate) {
    if (!amount) return value;
    const hz = amount < 0 ? 18000 * 0.003 ** (-amount / 100) : 40 * 300 ** (amount / 100);
    this.low += (value - this.low) * (1 - Math.exp(-2 * Math.PI * hz / rate));
    return limit(amount < 0 ? this.low : value - this.low);
  }
}

export class Drum {
  constructor(rate, seed) {
    this.rate = rate;
    this.noise = seed;
    this.age = Infinity;
    this.filter = new Filter();
  }

  trigger(pitch, velocity, patch) {
    this.age = 0 - Math.round((patch.sound.startsWith("Kick") ? 0 : patch.nudge) * this.rate / 1000);
    this.phase = this.low = this.filter.low = 0;
    this.gain = velocity / 100;
    this.pitch = pitch;
  }

  sample(patch) {
    if (this.age === Infinity || this.age++ < 0) return 0;
    const t = (this.age - 1) / this.rate;
    const { sound, decay, tune } = patch;
    if (t > decay * 0.008 + 0.04) {
      this.age = Infinity;
      return 0;
    }
    const pitch = 2 ** ((this.pitch + tune) / 12);
    const envelope = this.gain * Math.exp(-t * 1000 / decay);
    const kick = sound.startsWith("Kick");
    const snare = sound === "Snare";
    const body = kick ? (sound === "Kick 1" ? 48 : 64) : snare ? 185 : sound === "Tom" ? 112 : 460;
    const sweep = kick ? patch.tone * 2.7 * Math.exp(-t * 1000 / patch.mod) : 0;
    this.phase += 2 * Math.PI * (body + sweep) * pitch / this.rate;
    const sine = Math.sin(this.phase);
    this.noise = (Math.imul(1664525, this.noise) + 1013904223) >>> 0;
    const noise = this.noise / 2147483648 - 1;
    if (kick) return limit(sine + noise * patch.pulse / 100 * Math.exp(-t * 350)) * envelope;

    const hz = pitch * (sound.endsWith("hat") ? 7200 : 950);
    this.low += (noise - this.low) * (1 - Math.exp(-2 * Math.PI * hz / this.rate));
    const high = noise - this.low;
    if (snare) {
      const snap = patch.snap / 100;
      const overtone = Math.sin(this.phase * 1.71) * patch.pulse / 100;
      return Math.tanh((sine + overtone) * Math.exp(-t * 28) + high * snap * 2) * envelope;
    }

    let soundSample;
    switch (sound) {
      case "Clap":
        soundSample = Math.tanh(high * 2) * (t < 0.033 ? Math.exp(-(t % 0.011) * 230) : 1);
        break;
      case "Closed hat":
      case "Open hat":
        soundSample = Math.tanh(high * 3.5);
        break;
      case "Tom":
        soundSample = sine;
        break;
      case "Rim shot":
        soundSample = (sine + Math.sin(this.phase * 1.54)) / 2;
        break;
      case "Percussion":
        soundSample = Math.sin(this.phase + 2.5 * Math.sin(this.phase * 2.73));
        break;
    }
    const attack = patch.attack ? Math.min(1, t * 1000 / patch.attack) : 1;
    return this.filter.process(soundSample, patch.filter, this.rate) * attack * envelope;
  }
}

// Audio is decoded locally and transferred once, separately from patch edits.
export function pcm(buffer, stereo) {
  const left = buffer.getChannelData(0).slice();
  const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1).slice() : left.slice();
  if (!stereo) {
    for (let i = 0; i < left.length; i++) left[i] = (left[i] + right[i]) / 2;
  }
  return { rate: buffer.sampleRate, channels: stereo ? [left, right] : [left] };
}

function read(channel, position, end) {
  const i = Math.floor(position);
  return channel[i] + (channel[Math.min(i + 1, end - 1)] - channel[i]) * (position - i);
}

export class Sampler {
  constructor(rate) {
    this.rate = rate;
    this.filters = [new Filter(), new Filter()];
    this.output = [0, 0];
    this.active = false;
  }

  trigger(clip, patch, pitch, velocity, owner) {
    if (!clip) return;
    this.clip = clip;
    this.active = true;
    this.owner = owner;
    this.held = true;
    this.pitch = pitch;
    this.volume = velocity / 100;
    const size = clip.channels[0].length;
    this.start = Math.min(size - 1, Math.floor(size * patch.start / 100));
    this.size = Math.max(1, Math.floor((size - this.start) * patch.length / 100));
    this.position = 0;
    this.filters[0].low = this.filters[1].low = 0;
  }

  release(owner, patch) {
    if (owner !== this.owner) return;
    this.held = false;
    if (patch.loop) this.active = false;
  }

  sample(patch) {
    if (!this.active) {
      this.output.fill(0);
      return this.output;
    }
    const { start, size, position, clip } = this;
    // A released one-shot must not become an ownerless loop on a mode edit.
    const looping = patch.loop && this.held;
    const fade = looping ? Math.floor(size * patch.crossfade / 200) : 0;
    const overlap = position - (size - fade);
    const slope = looping ? 0 : patch.slope;
    const progress = position / size;
    const amp = slope === 0 ? 1 : (slope > 0 ? progress : 1 - progress) ** (Math.abs(slope) / 25);
    for (let i = 0; i < clip.channels.length; i++) {
      const channel = clip.channels[i];
      let value = read(channel, start + position, start + size);
      if (fade && overlap >= 0) {
        const head = read(channel, start + overlap, start + size);
        value += (head - value) * overlap / fade;
      }
      this.output[i] = this.filters[i].process(limit(value), patch.filter, this.rate) * amp * this.volume;
    }
    if (clip.channels.length === 1) this.output[1] = this.output[0];
    this.position += clip.rate / this.rate * 2 ** ((this.pitch + patch.tune) / 12);
    if (this.position >= size) {
      if (looping) this.position = fade + (this.position - size) % (size - fade);
      else this.active = false;
    }
    return this.output;
  }
}
