// All indices start at zero, cycle and condition numbers at one.
export const names = ["Kick", "Clap", "Hi-hat", "Bass"];
export const modes = { MONO: 1, LEGATO: 1, "POLY 2": 2, "POLY 4": 4 };

export function euclidean(pulses, length, rotation = 0) {
  if (![pulses, length, rotation].every(Number.isInteger) ||
      length < 1 || pulses < 0 || pulses > length) {
    throw new RangeError("Expected 0 ≤ pulses ≤ length and length ≥ 1");
  }
  return Array.from({ length }, (_, i) =>
    ((i - rotation) % length + length) * pulses % length < pulses);
}

// Position-addressed 32-bit draws. Turning a hit into a rest never moves
// another step's draw. Separate streams for evolution and probability.
function draw(seed, cycle, index) {
  let x = Math.imul(seed, 0x9e3779b1) ^ Math.imul(cycle, 0x85ebca77) ^ index;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function stepAt(pattern, lane, tick) {
  const { length, steps } = pattern.tracks[lane];
  const cycle = 1 + Math.floor(tick / length);
  const index = tick % length;
  const seed = pattern.seed + lane;
  // Evolve only the rhythm. Keep the first loop and downbeat kick stable.
  const shift = lane !== 0 && cycle > 1 && draw(seed, cycle, -1) < pattern.evolve / 100
    ? (draw(seed, cycle, -2) < 0.5 ? -1 : 1) : 0;
  const step = steps[index];
  const hit = steps[(index - shift + length) % length].active &&
    (cycle - 1) % step.every === step.on - 1 &&
    (step.fill === null || step.fill === pattern.fill) &&
    draw(seed, cycle, index) < step.chance / 100;
  return hit ? step : null;
}

export function stepFrames(rate, pattern, tick) {
  const straight = rate * 15 / pattern.bpm;
  return straight * (1 + (tick % 2 ? -1 : 1) * pattern.swing / 100);
}

export function generate(track) {
  euclidean(track.pulses, track.length, track.rotation).forEach((hit, i) => {
    track.steps[i].active = hit;
  });
}

export function newPattern() {
  const rhythms = [
    [0, 4, 8, 12],
    [4, 12, 15],
    [0, 2, 3, 6, 8, 10, 11, 14],
    [0, 3, 6, 7, 10, 12, 14],
  ];
  const melody = [36, 36, 39, 48, 36, 43, 39, 36, 36, 36, 43, 41, 34, 36, 39, 43];
  const tracks = rhythms.map((hits, lane) => ({
    length: 16, pulses: hits.length, rotation: lane === 1 ? 4 : 0,
    volume: [88, 77, 61, 86][lane], mute: false,
    steps: Array.from({ length: 16 }, (_, i) => ({
      active: hits.includes(i),
      notes: lane === 3 ? [melody[i], ...(i === 0 || i === 10 ? [melody[i] + 7] : [])] : [0],
      velocity: lane === 2 && i % 4 !== 2 ? 55 : 88,
      chance: 100, on: 1, every: 1, fill: null,
      gate: i === 6 ? 140 : 85, accent: lane === 3 && i % 4 === 0,
    })),
  }));
  // Keep the main backbeat and add a pickup clap while Fill is latched.
  tracks[1].steps[15].fill = true;
  tracks[1].steps[15].velocity = 60;
  tracks[1].pulses = 2;
  return {
    tracks, bpm: 126, swing: 8, seed: 303, evolve: 0, fill: false, master: 80,
    bass: { mode: "MONO", wave: "Saw", cutoff: 550, resonance: 48,
      ampDecay: 280, envAmount: 55, envDecay: 140, accent: 50, glide: 55 },
    duck: { enabled: false, depth: 55, attack: 6, release: 240 },
  };
}
