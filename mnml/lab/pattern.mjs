// All indices start at zero, cycle and condition numbers at one.
export const drums = ["Kick 1", "Kick 2", "Snare", "Clap", "Closed hat", "Open hat", "Tom", "Rim shot", "Percussion"];
export const names = [...drums, "Stereo loop", ...Array.from({ length: 6 }, (_, i) => "Acid " + (i + 1))];
export const firstAcid = 10;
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
  const source = (index - shift + length) % length;
  const hit = (pattern.tracks[lane].preview?.[source] ?? steps[source].active) &&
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

export function acidPatch(second = false) {
  return {
    mode: "MONO", wave: second ? "Square" : "Saw", tune: 0, width: 30,
    cutoff: second ? 900 : 330, resonance: second ? 24 : 52,
    ampAttack: 3, ampDecay: 280, envAmount: 48, envDecay: second ? 80 : 140,
    accent: 50, glide: 55, gate: 100, driven: false, drive: 38,
    quick: [36, 39, 41, 43, 46, 48],
  };
}

export function drumPatch(sound) {
  const decay = [130, 190, 115, 65, 22, 180, 190, 38, 100];
  return { sound, tune: 0, tone: 55, mod: 24, snap: 65, filter: 0,
    attack: 1, pulse: 35, nudge: 0, decay: decay[drums.indexOf(sound)] };
}

export function makeTrack(index) {
  const acid = index >= firstAcid;
  const rhythms = [
    [0, 4, 8, 12], [10], [4, 12], [4, 12, 15], [0, 2, 3, 6, 8, 10, 11, 14],
    [6, 14], [11], [3, 13], [7, 15], [], [0, 3, 6, 7, 10, 12, 14], [2, 5, 9, 11, 15],
  ];
  const melody = index === firstAcid
    ? [36, 36, 39, 48, 36, 43, 39, 36, 36, 36, 43, 41, 34, 36, 39, 43]
    : [48, 51, 55, 58, 48, 51, 55, 58, 48, 46, 43, 48, 51, 46, 48, 55];
  const hits = rhythms[index] ?? [];
  const track = {
    name: names[index], kind: acid ? "acid" : index === 9 ? "sample" : "drum",
    length: 16, pulses: hits.length, rotation: index === 3 ? 4 : 0,
    volume: [88, 53, 56, 75, 61, 49, 60, 56, 58, 82, 95, 67][index] ?? 70,
    pan: 0, mute: false,
    steps: Array.from({ length: 16 }, (_, i) => ({
      active: hits.includes(i),
      notes: acid ? [melody[i], ...(index === firstAcid && (i === 0 || i === 10) ? [melody[i] + 7] : [])] : [0],
      velocity: index === 4 && i % 4 !== 2 ? 55 : 88,
      chance: 100, on: 1, every: 1, fill: null,
      gate: i === 6 ? 140 : 85, accent: acid && i % 4 === 0,
    })),
  };
  if (acid) track.patch = acidPatch(index > firstAcid);
  if (index < drums.length) track.drum = drumPatch(drums[index]);
  if (index >= 6 && index <= 9) {
    track.sample = { tune: 0, filter: 0, start: 0, length: 100, slope: 0, crossfade: 5, loop: index === 9 };
  }
  return track;
}

export function newPattern() {
  const tracks = Array.from({ length: 11 }, (_, i) => makeTrack(i));
  Object.assign(tracks[3].steps[15], { fill: true, velocity: 60 });
  tracks[3].pulses = 2;
  return {
    tracks, bpm: 126, swing: 8, seed: 303, evolve: 0, fill: false, master: 86, choke: true,
    duck: { enabled: false, depth: 82, attack: 3, release: 360 },
  };
}
