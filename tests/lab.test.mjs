import test from "node:test";
import assert from "node:assert/strict";
import { euclidean, generate, newPattern, stepAt, stepFrames } from "../mnml/lab/pattern.mjs";
import { Voices, BassVoice } from "../mnml/lab/voices.mjs";
import { Duck, Engine, levels, acidLevel } from "../mnml/lab/engine.mjs";

const rate = 48000;

function events(pattern, lane) {
  return Array.from({ length: 128 }, (_, tick) => Boolean(stepAt(pattern, lane, tick)));
}

test("Euclidean phase, signed rotation and pulse counts follow the Python grid", () => {
  const grid = rotation => euclidean(3, 8, rotation).map(v => v ? "x" : ".").join("");
  assert.equal(grid(0), "x..x..x.");
  assert.equal(grid(1), ".x..x..x");
  assert.equal(grid(-9), "..x..x.x");
  for (let n = 1; n <= 16; n++) {
    for (let p = 0; p <= n; p++) {
      assert.equal(euclidean(p, n, -7).filter(Boolean).length, p);
    }
  }
  assert.throws(() => euclidean(9, 8), RangeError);
});

test("cycle gates wrap per lane and combine with fill and chance", () => {
  const p = newPattern();
  const lane = p.tracks[1];
  Object.assign(lane, { length: 5, pulses: 1, rotation: 0 });
  generate(lane);
  const step = lane.steps[0];
  Object.assign(step, { on: 2, every: 3, fill: true });
  assert.equal(stepAt(p, 1, 5), null);
  p.fill = true;
  assert.equal(stepAt(p, 1, 0), null);
  assert.equal(stepAt(p, 1, 5), step);
  assert.equal(stepAt(p, 1, 20), step);
  assert.equal(stepAt(p, 0, 20), p.tracks[0].steps[4]);
  step.chance = 0;
  assert.equal(stepAt(p, 1, 5), null);
});

test("seeded probability is repeatable and insensitive to earlier step edits", () => {
  const p = newPattern();
  for (const step of p.tracks[4].steps) step.chance = 50;
  const expected = events(p, 4);
  assert.deepEqual(events(p, 4), expected);
  p.seed++;
  assert.notDeepEqual(events(p, 4), expected);
  p.seed--;
  p.tracks[4].steps[0].active = false;
  assert.deepEqual(events(p, 4), expected.map((hit, i) => i % 16 !== 0 && hit));
});

test("evolution preserves loop one and kick and never writes back to the grid", () => {
  const p = newPattern();
  const original = events(p, 10);
  p.evolve = 100;
  const evolved = events(p, 10);
  assert.deepEqual(evolved.slice(0, 16), original.slice(0, 16));
  assert.notDeepEqual(evolved, original);
  assert.deepEqual(events(p, 10), evolved);
  assert.deepEqual(events(p, 0), events(newPattern(), 0));
  p.evolve = 0;
  assert.deepEqual(events(p, 10), original);
});

test("swing delays offbeats without changing the pair length", () => {
  const p = newPattern();
  p.bpm = 120;
  p.swing = 20;
  assert.equal(stepFrames(rate, p, 0), 7200);
  assert.equal(stepFrames(rate, p, 1), 4800);
});

test("mono overlap restores held notes and ignores stale releases", () => {
  const pool = new Voices("MONO");
  const a = pool.noteOn(36, 50);
  const b = pool.noteOn(40, 30);
  assert.deepEqual(pool.slots, [b]);
  pool.expire(30);
  assert.deepEqual(pool.slots, [a]);
  const c = pool.noteOn(36, 60);
  pool.noteOff(a.id);
  assert.deepEqual(pool.slots, [c]);
  pool.expire(60);
  assert.deepEqual(pool.slots, [null]);
});

test("legato glides without restarting envelopes, mono retriggers", () => {
  for (const mode of ["MONO", "LEGATO"]) {
    const bass = { ...newPattern().tracks[10].patch, mode };
    const voice = new BassVoice(rate);
    const a = { pitch: 36, velocity: 100 };
    for (let i = 0; i < 1200; i++) voice.sample(a, bass);
    const { env, hz } = voice;
    voice.sample({ ...a, pitch: 48 }, bass);
    assert.ok(voice.hz > hz && voice.hz < voice.target);
    assert.equal(voice.env > env, mode === "MONO");
    assert.equal(voice.attack > 0, mode === "MONO");
  }
});

for (const count of [2, 4]) {
  test(`POLY ${count} allocates independently, steals oldest, guards same-pitch owners`, () => {
    const pool = new Voices(`POLY ${count}`);
    const first = Array.from({ length: count }, () => pool.noteOn(36, 20));
    assert.deepEqual(pool.slots, first);
    const newer = pool.noteOn(36, 40);
    pool.noteOff(first[0].id);
    assert.equal(pool.slots[0], newer);
    const next = pool.noteOn(43, 35);
    assert.equal(pool.slots[1], next);
    pool.expire(20);
    assert.deepEqual(pool.held, [newer, next]);
    pool.expire(40);
    assert.ok(pool.slots.every(slot => slot === null));
  });
}

test("a four-note chord has distinct oscillators, filters and envelope state", () => {
  const p = newPattern();
  p.tracks[10].patch.mode = "POLY 4";
  p.tracks[10].steps[0].notes = [36, 40, 43, 48];
  const engine = new Engine(rate, p);
  for (let i = 0; i < 1000; i++) engine.sample();
  assert.equal(new Set(engine.instruments[10].voices.map(v => v.phase)).size, 4);
  assert.equal(new Set(engine.instruments[10].voices.map(v => v.low)).size, 4);
  engine.instruments[10].pool.noteOff(engine.instruments[10].pool.slots[2].id);
  engine.sample();
  assert.ok(engine.instruments[10].voices[2].amp < engine.instruments[10].voices[1].amp);
  engine.update(newPattern());
  assert.equal(engine.instruments[10].voices.length, 1);
  assert.equal(engine.instruments[10].pool.held.length, 0);
});

test("duck attack, release, retrigger continuity and full bypass", () => {
  const duck = new Duck(1000);
  const config = { enabled: true, depth: 80, attack: 10, release: 20 };
  duck.trigger();
  const gains = Array.from({ length: 31 }, () => duck.sample(config));
  assert.equal(gains[0], 1);
  assert.ok(Math.abs(gains[10] - 0.2) < 1e-9);
  assert.equal(gains[20], 0.6);
  assert.equal(gains[30], 1);
  duck.trigger();
  for (let i = 0; i < 6; i++) duck.sample(config);
  const before = 1 - duck.reduction;
  duck.trigger();
  assert.equal(duck.sample(config), before);
  assert.equal(duck.sample({ ...config, enabled: false }), 1);
  assert.equal(duck.sample(config), 1);
});

test("kick ducks only bass, muted kicks do not trigger it", () => {
  function peaks(enabled, mute) {
    const p = newPattern();
    Object.assign(p.duck, { enabled, depth: 100, attack: 1, release: 500 });
    p.tracks[0].mute = mute;
    const engine = new Engine(rate, p);
    for (let i = 0; i < 1500; i++) engine.sample();
    return engine.peaks;
  }
  const dry = peaks(false, false);
  const wet = peaks(true, false);
  assert.deepEqual(wet.slice(0, 10), dry.slice(0, 10));
  assert.ok(wet[10] < dry[10] / 2);
  assert.equal(peaks(true, true)[10], dry[10]);
});

test("reset restores clock, voices, noise, duck and deterministic output", () => {
  const p = newPattern();
  p.evolve = 100;
  p.choke = false;
  p.tracks[9].steps[0].active = true;
  p.duck.enabled = true;
  const engine = new Engine(rate, p);
  engine.clips.set(9, { rate, channels: [[0.5], [-0.5]] });
  const render = () => Float32Array.from({ length: rate * 3 }, () => engine.sample());
  const original = render();
  assert.ok(engine.tick > 16);
  assert.ok(engine.peaks.every(peak => peak > 0));
  engine.reset();
  assert.equal(engine.tick, 0);
  assert.equal(engine.frame, 0);
  assert.deepEqual(engine.instruments[10].pool.held, []);
  assert.deepEqual(render(), original);
});

test("unity controls and four resonant bass notes stay inside mix budget", () => {
  const p = newPattern();
  p.master = 100;
  Object.assign(p.tracks[10].patch, { mode: "POLY 4", resonance: 100, cutoff: 7000, accent: 100 });
  for (const track of p.tracks) {
    track.volume = 100;
    for (const step of track.steps) {
      Object.assign(step, { active: true, velocity: 100, accent: true, gate: 300 });
    }
  }
  for (const step of p.tracks[10].steps) step.notes = [36, 36, 36, 36];
  const bound = levels.reduce((sum, v) => sum + v) + 4 * acidLevel;
  assert.ok(bound < 1);
  p.choke = false;
  for (const wave of ["Saw", "Square"]) {
    p.tracks[10].patch.wave = wave;
    const engine = new Engine(rate, p);
    engine.clips.set(9, { rate, channels: [[1], [1]] });
    for (let i = 0; i < rate; i++) engine.sample();
    assert.ok(engine.masterPeak > 0 && engine.masterPeak <= bound);
    assert.ok(engine.peaks.every(peak => peak > 0 && peak <= bound));
  }
});
