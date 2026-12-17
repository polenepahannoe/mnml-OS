export const $ = selector => document.querySelector(selector);
export const pad = number => String(number).padStart(2, "0");
export const clamp = (number, min, max) => Math.min(max, Math.max(min, number));

const paths = {
  reset: "M4 4v6h6 M4 10a8 8 0 1 1 2 8",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18 M9.5 9a2.5 2.5 0 1 1 4 2c-1 .6-1.5 1.1-1.5 2.5 M12 16.5v.1",
  play: "M6 4l13 8-13 8z", pause: "M6 5h4v14H6z M14 5h4v14h-4z", stop: "M5 5h14v14H5z",
  grid: "M3 4h7v6H3z M14 4h7v6h-7z M3 14h7v6H3z M14 14h7v6h-7z",
  draw: "M4 16 16 4l4 4-12 12H4z M13 7l4 4",
  edit: "M4 7h6m4 0h6M4 17h11m4 0h1 M10 5h4v4h-4zM15 15h4v4h-4z",
  fill: "M3 18V8m6 10V4m6 14V9m6 9v-6",
  wave: "M2 13h3l3-9 4 16 4-13 2 6h4",
  duck: "M2 6h4l3 13c3-11 7-13 13-13",
  saw: "M1 18 12 6v12L23 6", square: "M1 18V6h11v12h11V6",
  Kick: "M2 12h2c1-12 3-12 4 0s3 11 4 0 3-5 4 0 3 5 4 0h2",
  Clap: "M2 12h2m2-5v10m3-14v18m3-16v14m3-11v8m3-6v4m3-2h1",
  "Hi-hat": "M2 8h20M2 15l10-3 10 3M12 4v4m0 7v5",
  Bass: "M2 16 9 6v10l7-10v10l6-9",
};

export function icon(name) {
  return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
    fill="${["play", "pause", "stop"].includes(name) ? "currentColor" : "none"}"
    stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">
    <path d="${paths[name]}"/></svg>`;
}

export function segment(root, options, current, select) {
  const buttons = [...root.children];
  function show(value) {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", options[i] === value));
  }
  buttons.forEach((button, i) => {
    button.onclick = () => {
      show(options[i]);
      select(options[i]);
    };
  });
  show(current);
}

// Use a real range for keyboard and assistive technology. The dial is its skin.
export function knob(root, model, key, name, min, max, unit, update) {
  const initial = model[key];
  const label = document.createElement("label");
  label.className = "knob";
  label.innerHTML = `<span>${name}</span>
    <span class="dial">
      <span class="cap"></span>
      <input aria-label="${name}" type="range" min="${min}" max="${max}" value="${initial}">
    </span><output></output>`;
  const input = label.querySelector("input");
  function paint() {
    const value = input.valueAsNumber;
    label.style.setProperty("--angle", 280 * (value - min) / (max - min) + "deg");
    const text = value >= 1000 && unit === "Hz" ? (value / 1000).toFixed(2) + "k" : value + unit;
    label.querySelector("output").value = text;
    input.setAttribute("aria-valuetext", value + unit);
  }
  input.oninput = () => {
    model[key] = input.valueAsNumber;
    paint();
    update();
  };
  input.onpointerdown = event => {
    event.preventDefault();
    input.focus();
    input.setPointerCapture(event.pointerId);
    const y = event.clientY;
    const value = model[key];
    input.onpointermove = move => {
      input.value = value + (y - move.clientY) * (max - min) / (move.shiftKey ? 700 : 140);
      input.oninput();
    };
  };
  input.onlostpointercapture = () => { input.onpointermove = null; };
  input.ondblclick = () => {
    input.value = initial;
    input.oninput();
  };
  paint();
  root.append(label);
}
