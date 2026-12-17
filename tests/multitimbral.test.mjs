import test from "node:test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readFileSync, existsSync } from "node:fs";
import { Engine } from "../mnml/lab/engine.mjs";
import { euclidean, makeTrack, newPattern, stepAt } from "../mnml/lab/pattern.mjs";
import { Performance } from "../mnml/lab/performance.mjs";
import { pcm, Sampler } from "../mnml/lab/sounds.mjs";

const rate = 48000;

function duo() {
  const p = newPattern();
  p.tracks.push(makeTrack(11));
  return p;
}

function render(engine, count = 4800, playing = true) {
  return Float32Array.from({ length: count }, () => engine.sample(playing));
}

function rms(samples) {
  return Math.sqrt(samples.reduce((s, x) => s + x * x, 0) / samples.length);
}

// First-difference RMS relative to signal RMS weights high frequencies.
function brightness(samples) {
  return rms(samples.slice(1).map((x, i) => x - samples[i])) / rms(samples);
}

test("standard layout starts with one mono acid and an empty stereo lane", () => {
  const p = newPattern();
  assert.deepEqual(p.tracks.map(t => t.name), [
    "Kick 1", "Kick 2", "Snare", "Clap", "Closed hat", "Open hat", "Tom",
    "Rim shot", "Percussion", "Stereo loop", "Acid 1",
  ]);
  assert.equal(p.tracks[10].patch.mode, "MONO");
  assert.equal(p.tracks[9].kind, "sample");
  assert.deepEqual(p.tracks.map((t, i) => t.sample && i).filter(Boolean), [6, 7, 8, 9]);
});

test("two mono tracks use independent patches, gates, pans and playheads", () => {
  const p = duo();
  const a = p.tracks[10], b = p.tracks[11];
  b.length = 5;
  b.steps[0].active = true;
  b.patch.quick[0] = 53;
  a.pan = -100;
  b.pan = 100;
  p.listen = true;
  assert.equal(a.patch.quick[0], 36);
  assert.equal(stepAt(p, 11, 5), b.steps[0]);
  assert.equal(stepAt(p, 10, 5), null);
  const e = new Engine(rate, p);
  render(e, 500);
  assert.equal(e.instruments[10].pool.slots[0].pitch, 36);
  assert.equal(e.instruments[11].pool.slots[0].pitch, 48);
  assert.notEqual(e.sample(), e.right);
  assert.ok(e.peaks[10] > 0 && e.peaks[11] > 0);
  b.mute = true;
  e.sample();
  assert.equal(e.right, 0);
  assert.notEqual(e.sample(), 0);
});

test("track selection and unrelated updates do not interrupt a sequence", () => {
  const p = duo();
  const e = new Engine(rate, p);
  const before = render(e);
  const keys = new Performance(p, () => assert.fail("Selection sent audio commands"));
  keys.select(11);
  keys.select(2);
  assert.equal(keys.acid, 11);
  const acid = e.instruments[10];
  e.update(structuredClone(p));
  assert.equal(e.instruments[10], acid);
  const after = render(e);
  const ref = new Engine(rate, duo());
  assert.deepEqual(render(ref), before);
  assert.deepEqual(render(ref), after);
  p.tracks[11].patch.mode = "POLY 4";
  e.update(p);
  assert.equal(e.instruments[10], acid);
  assert.equal(e.instruments[11].voices.length, 4);
});

test("Euclidean preview auditions and cancels without rewriting notes or gates", () => {
  const p = duo(), lane = p.tracks[11];
  const original = structuredClone(lane);
  lane.preview = euclidean(4, 16);
  assert.ok(stepAt(p, 11, 0));
  assert.equal(stepAt(p, 11, 2), null);
  delete lane.preview;
  assert.deepEqual(lane, original);
  assert.equal(stepAt(p, 11, 0), null);
});

test("step write, live quantization and quick notes keep independent owners", () => {
  const p = duo();
  p.tracks[11].length = 7;
  p.tracks[11].patch.mode = "POLY 2";
  const e = new Engine(rate, p);
  const keys = new Performance(p, ({ note, release }) => {
    if (note) e.trigger(note.lane, note.pitch, 90, Infinity, false, note.token);
    else e.release(release);
  });
  keys.select(11, 3);
  keys.press("A", 36, { write: true });
  keys.press("D", 43, { write: true });
  assert.deepEqual(p.tracks[11].steps[3].notes, [36, 43]);
  keys.releaseAll();
  keys.press(100, 41, { tick: 15 });
  assert.deepEqual(p.tracks[11].steps[1].notes, [41]);
  keys.select(6);
  assert.equal(e.live.size, 0);
  keys.press("1", 48, { quick: true });
  keys.press("2", 48, { quick: true });
  keys.release("1");
  keys.press("A", 50, { tick: 18 });
  assert.deepEqual(p.tracks[6].steps[2].notes, [2]);
  assert.equal(e.instruments[11].pool.held.length, 1);
  keys.releaseAll();
  assert.equal(e.instruments[11].pool.held.length, 0);
  assert.equal(e.live.size, 0);
});

test("sample downmix, rate conversion, chromatic pitch, crop, slope and one-shot", () => {
  const audio = { sampleRate: rate, numberOfChannels: 2,
    getChannelData: i => Float32Array.from(i ? [0, 0.5] : [1, 0.5]) };
  assert.deepEqual([...pcm(audio, false).channels[0]], [0.5, 0.5]);
  assert.equal(pcm(audio, true).channels.length, 2);
  const patch = makeTrack(6).sample;
  const clip = { rate, channels: [[0, 0.25, 0.5, 0.75, 1]] };
  const s = new Sampler(rate);
  const read = () => s.sample(patch)[0];
  s.trigger(clip, patch, 12, 100);
  assert.deepEqual([read(), read(), read(), read()], [0, 0.5, 1, 0]);
  s.trigger({ ...clip, rate: rate / 2 }, patch, 0, 100);
  assert.deepEqual([read(), read()], [0, 0.125]);
  Object.assign(patch, { start: 20, length: 50, slope: -25 });
  s.trigger(clip, patch, 0, 100);
  assert.deepEqual([read(), read(), read()], [0.25, 0.25, 0]);
});

test("stereo loop wraps, crossfades and ignores a stale note-off", () => {
  const patch = { ...makeTrack(9).sample, loop: true, crossfade: 0 };
  const clip = { rate, channels: [[0, 0, 1, 1], [1, 1, 0, 0]] };
  const s = new Sampler(rate);
  const read = () => [...s.sample(patch)];
  s.trigger(clip, patch, 0, 100, 1);
  assert.deepEqual(Array.from({ length: 5 }, read), [[0,1],[0,1],[1,0],[1,0],[0,1]]);
  patch.crossfade = 100;
  s.trigger(clip, patch, 0, 100, 2);
  s.release(1, patch);
  assert.deepEqual(Array.from({ length: 4 }, read).at(-1), [0.5, 0.5]);
  s.release(2, patch);
  assert.deepEqual(read(), [0, 0]);
});

test("hat choke follows final trigger, nudge delays onset by the selected time", () => {
  const e = new Engine(rate, newPattern());
  e.trigger(5, 0, 100);
  e.trigger(4, 0, 100);
  assert.equal(e.instruments[5].age, Infinity);
  e.pattern.choke = false;
  e.trigger(5, 0, 100);
  assert.equal(e.instruments[4].age, 0);
  e.reset();
  e.pattern.tracks[2].drum.nudge = 10;
  e.trigger(2, 0, 100);
  assert.equal(rms(render(e, 480, false)), 0);
  assert.ok(rms(render(e, 480, false)) > 0);
});

for (const mode of ["MONO", "POLY 2", "POLY 4"]) {
  test(`${mode} held audio responds to live filter, envelope, gain and drive edits`, () => {
    function sustain(patch, volume = 100) {
      const p = newPattern();
      Object.assign(p.tracks[10].patch, { mode, envAmount: 0, cutoff: 300 });
      const e = new Engine(rate, p);
      for (const pitch of [36, 40, 43, 48].slice(0, e.instruments[10].voices.length)) {
        e.trigger(10, pitch, 100, Infinity);
      }
      render(e, 960, false);
      const edit = structuredClone(p);
      Object.assign(edit.tracks[10].patch, patch);
      edit.tracks[10].volume = volume;
      e.update(edit);
      return render(e, 7200, false);
    }
    const dry = sustain({});
    assert.ok(brightness(sustain({ cutoff: 4200 })) > 1.5 * brightness(sustain({ cutoff: 100 })));
    assert.ok(rms(sustain({ resonance: 95 })) > rms(sustain({ resonance: 0 })));
    assert.ok(brightness(sustain({ envAmount: 75 })) > brightness(dry));
    assert.ok(brightness(sustain({ envAmount: 70, envDecay: 700 })) >
      brightness(sustain({ envAmount: 70, envDecay: 20 })));
    assert.ok(rms(sustain({ ampDecay: 900 })) > 1.5 * rms(sustain({ ampDecay: 20 })));
    assert.ok(rms(sustain({ driven: true, drive: 80 })) > 1.2 * rms(dry));
    assert.deepEqual(sustain({ drive: 100, driven: false }), dry);
    assert.ok(Math.abs(rms(sustain({}, 50)) / rms(dry) - 0.5) < 1e-6);
    assert.notDeepEqual(sustain({ wave: "Rect", width: 15 }), sustain({ wave: "Rect", width: 60 }));
  });
}

test("bass monitor preserves kick keying and does not change the drum bus", () => {
  const p = duo();
  p.listen = true;
  for (const track of p.tracks.slice(10)) {
    track.patch.mode = "POLY 4";
    Object.assign(track.steps[0], { active: true, notes: [36, 40, 43, 48] });
  }
  const dry = new Engine(rate, structuredClone(p));
  p.duck.enabled = true;
  const wet = new Engine(rate, p);
  const dryRms = rms(render(dry)), wetRms = rms(render(wet));
  assert.ok(wetRms < 0.5 * dryRms);
  assert.equal(wet.reduction, 0.82);
  assert.equal(dry.reduction, 0);
  assert.deepEqual(wet.peaks.slice(0, 10), dry.peaks.slice(0, 10));
  assert.ok(wet.bassPeak < dry.bassPeak);
});

test("nine drums plus full-scale stereo and eight correlated voices have headroom", () => {
  const p = duo();
  p.master = 100;
  p.choke = false;
  for (const track of p.tracks) {
    track.volume = 100;
    if (track.patch) Object.assign(track.patch, { mode: "POLY 4", resonance: 100, driven: true, drive: 100 });
    for (const step of track.steps) {
      Object.assign(step, { active: true, velocity: 100, gate: 300, fill: null });
      if (track.patch) step.notes = [36, 36, 36, 36];
    }
  }
  const e = new Engine(rate, p);
  e.clips.set(9, { rate, channels: [new Float32Array(rate).fill(1), new Float32Array(rate).fill(-1)] });
  render(e, rate);
  assert.ok(e.peaks.every(peak => peak > 0));
  assert.ok(e.masterPeak > 0 && e.masterPeak < 1);
  assert.equal(e.peaks[9], 0.10);
});

test("all browser assets and worklet imports resolve under a Pages project prefix", () => {
  const root = process.env.LAB_DIR ? pathToFileURL(process.env.LAB_DIR + "/") : new URL("../mnml/lab/", import.meta.url);
  const prefix = new URL("https://example.org/mnml-OS/");
  const seen = new Set();
  function check(path) {
    if (seen.has(path)) return;
    seen.add(path);
    assert.ok(new URL(path, prefix).href.startsWith(prefix.href));
    const file = new URL(path, root);
    assert.ok(existsSync(file), path);
    const source = readFileSync(file, "utf8");
    for (const [, ref] of source.matchAll(/(?:from |new URL\(|src=|href=)"([^"]+)"/g)) {
      if (!ref.startsWith("data:")) check(ref);
    }
  }
  check("index.html");
  assert.ok(seen.has("./processor.mjs"));
  assert.ok(seen.has("./sounds.mjs"));
});

test("switching to loop after a one-shot key-up cannot latch the old note", () => {
  const patch = { ...makeTrack(9).sample, loop: false };
  const sampler = new Sampler(rate);
  sampler.trigger({ rate, channels: [[1, 0.5]] }, patch, 0, 100, 4);
  sampler.release(4, patch);
  patch.loop = true;
  assert.equal(sampler.sample(patch)[0], 1);
  assert.equal(sampler.sample(patch)[0], 0.5);
  assert.equal(sampler.sample(patch)[0], 0);
});
