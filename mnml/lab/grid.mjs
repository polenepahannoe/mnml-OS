import { $, clamp, icon, pad, segment } from "./controls.mjs";
import { generate, names } from "./pattern.mjs";

const pitches = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const noteName = n => pitches[n % 12] + (Math.floor(n / 12) - 1);

export function setupGrid(pattern, update) {
  const grid = $("#grid");
  const editor = $("#editor");
  let lane = 3;
  let index = 0;
  let editing = false;
  const rows = [];

  const ruler = document.createElement("div");
  ruler.className = "row ruler";
  ruler.innerHTML = "<span>Track</span>" +
    Array.from({ length: 16 }, (_, i) => `<span>${pad(i + 1)}</span>`).join("") +
    "<span>Level</span>";
  grid.append(ruler);

  function draw() {
    rows.forEach(({ row, pads, track }, n) => {
      row.classList.toggle("selected", n === lane);
      row.querySelector(".name").setAttribute("aria-pressed", n === lane);
      pads.forEach((button, i) => {
        const step = track.steps[i];
        button.disabled = i >= track.length;
        button.classList.toggle("chosen", editing && n === lane && i === index);
        button.setAttribute("aria-pressed", step.active);
        const note = n === 3 ? noteName(step.notes[0]) + (step.notes.length > 1 ? "+" : "") : "";
        button.textContent = step.active ? note : "";
        button.style.setProperty("--velocity", step.velocity + "%");
        button.classList.toggle("conditional", step.chance < 100 || step.every > 1 || step.fill !== null);
        button.classList.toggle("accent", step.accent);
        const hint = `${names[n]} step ${i + 1} · ${step.active ? "On" : "Off"} ${note}`;
        button.setAttribute("aria-label", hint);
        button.title = hint + " · Shift + click to edit";
      });
    });
  }

  function choose(n, i, edit) {
    lane = n;
    index = i;
    editing = edit;
    draw();
    showEditor();
  }

  pattern.tracks.forEach((track, n) => {
    const row = document.createElement("div");
    row.className = `row lane lane${n}`;
    row.innerHTML = `<div class="track">
      <button class="name">${icon(names[n])}${names[n]}</button>
      <button class="mute" aria-label="Mute ${names[n]}" aria-pressed="false">M</button>
    </div>`;
    row.querySelector(".name").onclick = () => choose(n, 0, false);
    const mute = row.querySelector(".mute");
    mute.onclick = () => {
      track.mute = !track.mute;
      mute.setAttribute("aria-pressed", track.mute);
      row.classList.toggle("muted", track.mute);
      update();
    };
    const pads = track.steps.map((step, i) => {
      const button = document.createElement("button");
      button.className = "pad";
      button.onclick = e => {
        const edit = editing || e.shiftKey;
        if (!edit) step.active = !step.active;
        choose(n, i, edit);
        update();
      };
      row.append(button);
      return button;
    });
    const level = document.createElement("label");
    level.className = "level";
    level.innerHTML = `<input type="range" min="0" max="100" value="${track.volume}"
      aria-label="${names[n]} volume"><output>${track.volume}</output><i></i>`;
    const volume = level.querySelector("input");
    volume.oninput = () => {
      track.volume = volume.valueAsNumber;
      level.querySelector("output").value = track.volume;
      update();
    };
    row.append(level);
    rows.push({ row, pads, track, meter: level.querySelector("i") });
    grid.append(row);
  });

  function changed() {
    draw();
    update();
  }

  function field(label, type, initial, apply) {
    const wrap = document.createElement("label");
    wrap.textContent = label;
    const input = document.createElement(type);
    wrap.append(input);
    editor.append(wrap);
    input.onchange = () => {
      apply(input);
      changed();
    };
    input.value = initial;
    return input;
  }

  function number(label, object, key, min, max, after) {
    const input = field(label, "input", object[key], control => {
      const value = control.valueAsNumber;
      object[key] = Number.isFinite(value) ? clamp(Math.round(value), min, max) : object[key];
      control.value = object[key];
      if (after) after();
    });
    Object.assign(input, { type: "number", min, max });
  }

  function select(label, values, initial, apply) {
    const input = field(label, "select", "", control => apply(+control.value));
    values.forEach(([id, text]) => input.add(new Option(text, id)));
    input.value = initial;
  }

  function action(text, handler) {
    const button = document.createElement("button");
    button.textContent = text;
    button.onclick = handler;
    editor.append(button);
    return button;
  }

  function showEditor() {
    const track = pattern.tracks[lane];
    const step = track.steps[index];
    editor.className = `lane${lane}` + (editing ? " editing" : "");
    editor.innerHTML = `<strong>${icon(names[lane])}${names[lane]}${editing ? " · " + pad(index + 1) : ""}</strong>`;
    [...$("#tools").children].forEach((button, i) => button.setAttribute("aria-pressed", i === +editing));
    if (!editing) {
      number("Length", track, "length", 1, 16, () => {
        track.pulses = Math.min(track.pulses, track.length);
        index = Math.min(index, track.length - 1);
        showEditor();
      });
      number("Pulses", track, "pulses", 0, track.length);
      number("Rotate", track, "rotation", -16, 16);
      action("Generate", () => {
        generate(track);
        changed();
      }).title = "Replace this lane's rhythm with a Euclidean pattern";
      editor.insertAdjacentHTML("beforeend", '<span class="hint">Euclidean rhythm</span>');
      action("Clear track", () => {
        track.steps.forEach(item => { item.active = false; });
        changed();
      }).className = "quiet clear";
      return;
    }

    if (lane === 3) {
      const options = Array.from({ length: 49 }, (_, i) => [i + 24, noteName(i + 24)]);
      for (let i = 0; i < 4; i++) {
        select(i ? "+" : "Notes", i ? [[0, "–"], ...options] : options, step.notes[i] || 0, pitch => {
          step.notes[i] = pitch;
          step.notes = step.notes.filter(Boolean);
          showEditor();
        });
        editor.lastChild.lastChild.setAttribute("aria-label", "Bass pitch " + (i + 1));
      }
      number("Gate %", step, "gate", 10, 400);
      const accent = action("Accent", () => {
        step.accent = !step.accent;
        accent.setAttribute("aria-pressed", step.accent);
        changed();
      });
      accent.setAttribute("aria-pressed", step.accent);
    } else {
      number("Pitch ±", step.notes, 0, -12, 12);
    }
    number("Vel %", step, "velocity", 1, 100);
    number("Chance %", step, "chance", 0, 100);
    number("On", step, "on", 1, step.every);
    number("of", step, "every", 1, 16, () => {
      step.on = Math.min(step.on, step.every);
      showEditor();
    });
    select("Fill", [[0, "Any"], [1, "Only"], [2, "Never"]], [null, true, false].indexOf(step.fill),
      value => { step.fill = [null, true, false][value]; });
  }

  segment($("#tools"), [false, true], false, edit => choose(lane, index, edit));
  choose(lane, index, editing);
  let lastTick;
  return (tick, peaks) => {
    rows.forEach(({ pads, track, meter }, n) => {
      if (tick !== lastTick) {
        pads.forEach((pad, i) => pad.classList.toggle("playing", i === tick % track.length));
      }
      meter.style.width = Math.min(100, 100 * peaks[n] / 0.3) + "%";
    });
    if (tick === lastTick) return;
    lastTick = tick;
    [...ruler.children].forEach((label, i) => label.classList.toggle("now", tick >= 0 && i === tick % 16 + 1));
  };
}
