import { $, clamp, icon, knob, pad, segment } from "./controls.mjs";
import { setupGrid } from "./grid.mjs";
import { modes, newPattern } from "./pattern.mjs";

const pattern = newPattern();
let context, node, analyser;
let running = false;
let position = -1;
let pendingStart = false;
const update = () => node?.port.postMessage({ pattern });
const showGrid = setupGrid(pattern, update);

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
$("#duck").onclick = () => {
  pattern.duck.enabled = !pattern.duck.enabled;
  $("#duck").setAttribute("aria-pressed", pattern.duck.enabled);
  $("#duck span").textContent = pattern.duck.enabled ? "On" : "Bypass";
  update();
};

segment($("#mode"), Object.keys(modes), pattern.bass.mode, mode => {
  pattern.bass.mode = mode;
  update();
});
segment($("#wave"), ["Saw", "Square"], pattern.bass.wave, wave => {
  pattern.bass.wave = wave;
  update();
});
knob($("#swing"), pattern, "swing", "Swing", 0, 50, "%", update);
knob($("#master"), pattern, "master", "Master", 0, 100, "%", update);
for (const params of [
  ["cutoff", "Cutoff", 60, 7000, "Hz"],
  ["resonance", "Reso", 0, 100, "%"],
  ["envAmount", "Env mod", 0, 100, "%"],
  ["envDecay", "Env decay", 20, 900, "ms"],
  ["ampDecay", "Amp decay", 20, 1200, "ms"],
  ["accent", "Accent", 0, 100, "%"],
  ["glide", "Glide", 0, 300, "ms"],
]) knob($("#bassKnobs"), pattern.bass, ...params, update);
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
  if (running) analyser.getFloatTimeDomainData(samples);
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

let peak = 0;
function display({ tick, peaks, reduction }) {
  position = tick;
  $("#bar").textContent = pad(1 + Math.floor(Math.max(0, tick) / 16));
  $("#step").textContent = pad(1 + Math.max(0, tick) % 16);
  peak = Math.max(peak * 0.94, peaks[4]);
  const db = 20 * Math.log10(peak);
  $("#db").value = (db < -60 ? "−∞" : db.toFixed(1)) + " dBFS";
  $("#peak").style.setProperty("--peak", clamp(100 + db * 100 / 48, 0, 100) + "%");
  $("#duck i").style.setProperty("--reduction", reduction);
  showGrid(tick, peaks);
  scope();
}

function transport(play, reset = false) {
  running = play;
  node?.port.postMessage({ running, reset });
  $("#status").textContent = play ? "Audio live" : reset ? "Audio idle" : "Paused";
  $("#status").classList.toggle("live", play);
  $("#play").innerHTML = play ? icon("pause") + "Pause" : icon("play") + "Play";
  if (!play) {
    peak = 0;
    display({ tick: reset ? -1 : position, peaks: [0, 0, 0, 0, 0], reduction: 0 });
  }
}

function showError(error) {
  transport(false, true);
  $("#error").hidden = false;
  $("#error").textContent = "Audio unavailable. Use a current browser on localhost or HTTPS. " + error.message;
}

$("#play").onclick = async () => {
  if (running) return transport(false);
  pendingStart = true;
  $("#play").disabled = true;
  $("#error").hidden = true;
  try {
    context ??= new AudioContext();
    await context.resume();
    if (!node) {
      await context.audioWorklet.addModule("./processor.mjs");
      node = new AudioWorkletNode(context, "mnml-groovebox", {
        numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { pattern },
      });
      analyser = context.createAnalyser();
      analyser.fftSize = samples.length;
      node.connect(analyser).connect(context.destination);
      node.port.onmessage = ({ data }) => { if (running) display(data); };
      node.onprocessorerror = () => showError(new Error("Processor stopped. Reload the page."));
    }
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
transport(false, true);
