import { $, knob, segment } from "./controls.mjs";
import { drums, drumPatch, modes } from "./pattern.mjs";
import { pcm } from "./sounds.mjs";

function toggle(root, text, model, key, update) {
  const button = document.createElement("button");
  button.textContent = text;
  button.setAttribute("aria-pressed", model[key]);
  button.onclick = () => {
    model[key] = !model[key];
    button.setAttribute("aria-pressed", model[key]);
    update();
  };
  root.append(button);
}

function choice(root, name, options, value, change) {
  const select = document.createElement("select");
  select.setAttribute("aria-label", name);
  for (const text of options) select.add(new Option(text, text));
  select.value = value;
  select.onchange = () => change(select.value);
  root.append(select);
}

export function acidPanel(track, update, release) {
  const patch = track.patch;
  $("#acidName").textContent = track.name;
  segment($("#mode"), Object.keys(modes), patch.mode, mode => {
    release();
    patch.mode = mode;
    update();
  });
  segment($("#wave"), ["Saw", "Square", "Triangle", "Rect"], patch.wave, wave => {
    patch.wave = wave;
    extra();
    update();
  });
  const main = $("#bassKnobs");
  main.replaceChildren();
  for (const params of [
    ["cutoff", "Cutoff", 45, 7000, "Hz"],
    ["resonance", "Reso", 0, 100, "%"],
    ["envAmount", "Env mod", 0, 100, "%"],
    ["envDecay", "Env decay", 20, 900, "ms"],
    ["ampAttack", "Amp atk", 1, 200, "ms"],
    ["ampDecay", "Amp decay", 20, 1200, "ms"],
    ["accent", "Accent", 0, 100, "%"],
  ]) knob(main, patch, ...params, update);

  function extra() {
    const root = $("#extra");
    root.replaceChildren();
    knob(root, patch, "tune", "Tune", -24, 24, "st", update);
    if (patch.wave === "Rect") knob(root, patch, "width", "Width", 8, 92, "%", update);
    knob(root, patch, "glide", "Glide", 0, 300, "ms", update);
    knob(root, patch, "gate", "Gate", 20, 200, "%", update);
    knob(root, track, "pan", "Pan", -100, 100, "", update);
    toggle(root, "Drive", patch, "driven", () => { extra(); update(); });
    if (patch.driven) knob(root, patch, "drive", "Amount", 0, 100, "%", update);
  }
  extra();
}

export function channelPanel(pattern, lane, update, release, importClip, fileNames) {
  const track = pattern.tracks[lane];
  const source = $("#source");
  const root = $("#soundKnobs");
  $("#channel").hidden = !!track.patch;
  if (track.patch) return;
  source.replaceChildren();
  root.replaceChildren();
  const title = document.createElement("strong");
  title.textContent = track.name;
  source.append(title);
  const refresh = () => {
    update();
    channelPanel(pattern, lane, update, release, importClip, fileNames);
  };

  if (track.drum) {
    const banks = track.sample ? [...drums, "Mono sample"] : drums;
    choice(source, "Sound", banks, track.kind === "sample" ? "Mono sample" : track.drum.sound, sound => {
      release();
      track.kind = sound === "Mono sample" ? "sample" : "drum";
      if (track.kind === "drum" && track.drum.sound !== sound) track.drum = drumPatch(sound);
      refresh();
    });
  }
  if (lane === 4 || lane === 5) toggle(source, "Hat choke", pattern, "choke", update);

  const model = track.kind === "sample" ? track.sample : track.drum;
  const dial = (...params) => knob(root, model, ...params, update);
  const filter = () => {
    dial("filter", "LP ↔ HP", -100, 100, "");
    root.lastChild.title = "Negative = low-pass, 0 = off, positive = high-pass";
  };
  knob(root, track, "pan", "Pan", -100, 100, "", update);

  if (track.kind === "sample") {
    const stereo = lane === 9;
    const file = document.createElement("input");
    file.type = "file";
    file.accept = "audio/*";
    file.setAttribute("aria-label", "Load local audio");
    const status = document.createElement("span");
    status.textContent = fileNames[lane] ?? "Choose local audio";
    file.onchange = async () => {
      const selected = file.files[0];
      if (!selected) return;
      status.textContent = "Decoding…";
      file.disabled = true;
      try {
        const decoder = new OfflineAudioContext(2, 1, 48000);
        const buffer = await decoder.decodeAudioData(await selected.arrayBuffer());
        const clip = pcm(buffer, stereo);
        fileNames[lane] = selected.name;
        status.textContent = selected.name;
        importClip(lane, clip);
      } catch {
        status.textContent = "Cannot decode this file. Try PCM WAV.";
      } finally {
        file.disabled = false;
      }
    };
    source.append(file, status);
    if (stereo) toggle(source, "Loop", model, "loop", refresh);
    dial("tune", "Pitch", -24, 24, "st");
    filter();
    dial("start", "Start", 0, 99, "%");
    dial("length", "Length", 1, 100, "%");
    if (model.loop) dial("crossfade", "X-fade", 0, 100, "%");
    else dial("slope", "Slope", -50, 50, "");
    return;
  }

  dial("tune", "Tune", -24, 24, "st");
  if (model.sound.startsWith("Kick")) {
    dial("tone", "Tone", 0, 100, "%");
    dial("mod", "Mod time", 1, 120, "ms");
    dial("pulse", "Attack", 0, 100, "%");
  } else {
    if (model.sound === "Snare") {
      dial("snap", "Snappy", 0, 100, "%");
      dial("pulse", "Overtone", 0, 100, "%");
    } else {
      filter();
      dial("attack", "Attack", 0, 100, "ms");
    }
    dial("nudge", "Nudge", 0, 35, "ms");
  }
  dial("decay", "Decay", 5, 650, "ms");
}
