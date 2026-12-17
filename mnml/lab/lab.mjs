import { $, clamp, icon, knob, pad } from "./controls.mjs";
import { setupGrid } from "./grid.mjs";
import { acidPanel, channelPanel } from "./panels.mjs";
import { Performance } from "./performance.mjs";
import { bindKeys } from "./keyboard.mjs";
import { firstAcid, makeTrack, newPattern } from "./pattern.mjs";

const pattern = newPattern();
let context, node, analyser;
let running = false;
let position = -1;
let pendingStart = false;
const update = () => node?.port.postMessage({ pattern });
let grid, initializing, lastLane, lastAcid, second;
const clips = new Map();
const fileNames = {};
const perform = new Performance(pattern, message => {
  // Commands queued on the same promise retain press/release order during startup.
  if (node) node.port.postMessage(message);
  else ensureAudio().then(() => node.port.postMessage(message)).catch(showError);
});

for (const item of document.querySelectorAll("[data-icon]")) {
  item.insertAdjacentHTML("afterbegin", icon(item.dataset.icon));
}
$("#help").onclick = () => $("#guide").showModal();
$("#restore").onclick = () => {
  if (confirm("Restore the demo pattern and all controls? This discards your edits.")) location.reload();
};

function numeric(key) {
  const input = $("#" + key);
  input.value = pattern[key];
  input.onchange = () => {
    const value = input.valueAsNumber;
    if (Number.isFinite(value)) pattern[key] = clamp(Math.round(value), +input.min, +input.max);
    input.value = pattern[key];
    update();
  };
}
numeric("bpm");
numeric("seed");
$("#tempo").querySelectorAll("button").forEach((button, i) => {
  button.onclick = () => {
    $("#bpm").value = pattern.bpm + (i ? 1 : -1);
    $("#bpm").onchange();
  };
});
$("#evolve").oninput = e => {
  pattern.evolve = e.target.valueAsNumber;
  e.target.nextElementSibling.value = pattern.evolve + "%";
  update();
};
$("#evolve").value = pattern.evolve;
$("#evolve").nextElementSibling.value = "0%";
$("#fill").onclick = () => {
  pattern.fill = !pattern.fill;
  $("#fill").setAttribute("aria-pressed", pattern.fill);
  update();
};
$("#listen").onclick = () => {
  pattern.listen = !pattern.listen;
  $("#listen").setAttribute("aria-pressed", pattern.listen);
  update();
};
$("#duck").onclick = () => {
  pattern.duck.enabled = !pattern.duck.enabled;
  $("#duck").setAttribute("aria-pressed", pattern.duck.enabled);
  $("#duck span").textContent = pattern.duck.enabled ? "On" : "Bypass";
  update();
};

knob($("#swing"), pattern, "swing", "Swing", 0, 50, "%", update);
knob($("#master"), pattern, "master", "Master", 0, 100, "%", update);
for (const params of [
  ["depth", "Depth", 0, 100, "%"],
  ["attack", "Attack", 0, 100, "ms"],
  ["release", "Release", 10, 1200, "ms"],
]) knob($("#duckKnobs"), pattern.duck, ...params, update);

const canvas = $("canvas");
const pen = canvas.getContext("2d");
const samples = new Float32Array(1024);
function scope() {
  const { width, height } = canvas;
  pen.clearRect(0, 0, width, height);
  if (analyser) analyser.getFloatTimeDomainData(samples);
  else samples.fill(0);
  pen.beginPath();
  for (let x = 0; x < width; x++) {
    const y = height * (0.5 - clamp(samples[2 * x] * 1.45, -0.49, 0.49));
    pen.lineTo(x, y);
  }
  pen.strokeStyle = "#ff844d";
  pen.lineWidth = 2;
  pen.stroke();
}

let peak = 0, bassPeak = 0;

function meter(id, output, value) {
  const db = 20 * Math.log10(value);
  $(output).value = (db < -60 ? "−∞" : db.toFixed(1)) + " dBFS";
  $(id).style.setProperty("--peak", clamp(100 + db * 100 / 48, 0, 100) + "%");
}

function display({ tick, peaks, reduction, master, bass }) {
  position = tick;
  $("#bar").textContent = pad(1 + Math.floor(Math.max(0, tick) / 16));
  $("#step").textContent = pad(1 + Math.max(0, tick) % 16);
  peak = Math.max(peak * 0.94, master);
  bassPeak = Math.max(bassPeak * 0.90, bass);
  meter("#peak", "#db", peak);
  meter("#bassPeak", "#bassDb", bassPeak);
  $("#duck i").style.setProperty("--reduction", reduction);
  $("#gainReduction meter").value = reduction;
  $("#gainReduction output").value = (reduction >= 1 ? "∞" : (-20 * Math.log10(1 - reduction)).toFixed(1)) + " dB";
  grid.display(tick, peaks);
  scope();
}

function transport(play, reset = false) {
  if (!play) keyboard.disarm();
  running = play;
  node?.port.postMessage({ running, reset });
  $("#status").textContent = play ? "Audio live" : reset ? "Audio idle" : "Paused";
  $("#status").classList.toggle("live", play);
  $("#play").innerHTML = play ? icon("pause") + "Pause" : icon("play") + "Play";
  if (!play) {
    peak = bassPeak = 0;
    display({ tick: reset ? -1 : position, peaks: pattern.tracks.map(() => 0), master: 0, bass: 0, reduction: 0 });
  }
}

function showError(error) {
  transport(false, true);
  $("#error").hidden = false;
  $("#error").textContent = "Audio unavailable. Use a current browser on localhost or HTTPS. " + error.message;
}

async function ensureAudio() {
  context ??= new AudioContext();
  await context.resume();
  if (node) return;
  initializing ??= context.audioWorklet.addModule(new URL("./processor.mjs", import.meta.url));
  await initializing;
  if (node) return;
  node = new AudioWorkletNode(context, "mnml-groovebox", {
    numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { pattern },
  });
  analyser = context.createAnalyser();
  analyser.fftSize = samples.length;
  node.connect(analyser).connect(context.destination);
  node.port.onmessage = ({ data }) => display(data);
  node.onprocessorerror = () => showError(new Error("Processor stopped. Reload the page."));
  for (const [lane, clip] of clips) node.port.postMessage({ lane, clip });
}

$("#play").onclick = async () => {
  if (running) return transport(false);
  pendingStart = true;
  $("#play").disabled = true;
  $("#error").hidden = true;
  try {
    await ensureAudio();
    if (pendingStart) transport(true);
  } catch (error) {
    showError(error);
  } finally {
    pendingStart = false;
    $("#play").disabled = false;
  }
};
$("#stop").onclick = () => {
  pendingStart = false;
  transport(false, true);
};
document.addEventListener("keydown", event => {
  if (event.repeat || $("#guide").open || event.target.matches("input[type=number],select")) return;
  if (event.code === "Space") {
    event.preventDefault();
    $("#play").click();
  }
  if (event.key === "Escape") $("#stop").click();
});
const keyboard = bindKeys(pattern, perform, {
  tick: () => running ? Math.max(0, position) : null,
  edit: () => grid.edit(),
  changed() { grid.refresh(); update(); },
  start: () => $("#play").click(),
});

function select() {
  keyboard.target();
  if (lastLane !== perform.lane) {
    keyboard.release();
    channelPanel(pattern, perform.lane, update, keyboard.release, (lane, clip) => {
      clips.set(lane, clip);
      node?.port.postMessage({ lane, clip });
    }, fileNames);
    lastLane = perform.lane;
  }
  if (lastAcid !== perform.acid) {
    acidPanel(pattern.tracks[perform.acid], update, keyboard.release);
    keyboard.quickKeys();
    lastAcid = perform.acid;
  }
}

$("#addAcid").onclick = () => {
  keyboard.disarm();
  const adding = pattern.tracks.length === firstAcid + 1;
  if (adding) pattern.tracks.push(second ?? makeTrack(firstAcid + 1));
  else second = pattern.tracks.pop();
  for (const track of pattern.tracks) delete track.preview;
  perform.select(adding ? firstAcid + 1 : firstAcid);
  $("#addAcid").setAttribute("aria-pressed", adding);
  $("#addAcid").textContent = adding ? "− Acid 2" : "+ Acid 2";
  grid = setupGrid(pattern, update, perform, select, keyboard.open);
  update();
};
grid = setupGrid(pattern, update, perform, select, keyboard.open);
transport(false, true);
