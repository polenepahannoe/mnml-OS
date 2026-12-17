import { $, clamp, pad, segment } from "./controls.mjs";
import { euclidean, names } from "./pattern.mjs";

const pitches = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
export const noteName = n => pitches[n % 12] + (Math.floor(n / 12) - 1);

export function setupGrid(pattern, update, performance, onSelect, keyboardOpen) {
  const grid = $("#grid");
  const editor = $("#editor");
  grid.replaceChildren();
  let lane = performance.lane;
  let index = performance.index;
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
        const active = track.preview?.[i] ?? step.active;
        button.setAttribute("aria-pressed", active);
        button.classList.toggle("preview", !!track.preview);
        const note = track.patch ? noteName(step.notes[0]) + (step.notes.length > 1 ? "+" : "") : "";
        button.textContent = active ? note : "";
        button.style.setProperty("--velocity", step.velocity + "%");
        button.classList.toggle("conditional", step.chance < 100 || step.every > 1 || step.fill !== null);
        button.classList.toggle("accent", step.accent);
        const hint = `${names[n]} step ${i + 1} · ${active ? "On" : "Off"} ${note}`;
        button.setAttribute("aria-label", hint);
        button.title = hint + " · Shift + click to edit";
      });
    });
  }

  function choose(n, i, edit) {
    if (pattern.tracks[lane].preview && (n !== lane || edit)) {
      delete pattern.tracks[lane].preview;
      update();
    }
    performance.select(n, i);
    lane = n;
    index = i;
    editing = edit;
    onSelect();
    draw();
    showEditor();
  }

  pattern.tracks.forEach((track, n) => {
    const row = document.createElement("div");
    row.className = `row lane lane${n}`;
    row.innerHTML = `<div class="track">
      <button class="name"><small>${pad(n + 1)}</small>${names[n]}</button>
      <button class="mute" aria-label="Mute ${names[n]}" aria-pressed="false">M</button>
    </div>`;
    row.querySelector(".name").onclick = () => choose(n, 0, keyboardOpen());
    const mute = row.querySelector(".mute");
    mute.setAttribute("aria-pressed", track.mute);
    row.classList.toggle("muted", track.mute);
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
        const preview = track.preview;
        if (preview) delete track.preview;
        if (!edit) step.active = !step.active;
        choose(n, i, edit);
        if (!edit || preview) update();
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
    editor.innerHTML = `<strong>${pad(lane + 1)} · ${names[lane]}${editing ? " · " + pad(index + 1) : ""}</strong>`;
    [...$("#tools").children].forEach((button, i) => button.setAttribute("aria-pressed", i === +editing));
    if (!editing) {
      if (track.preview) {
        action("Apply", () => {
          track.preview.forEach((value, i) => { track.steps[i].active = value; });
          delete track.preview;
          showEditor();
          changed();
        });
        action("Cancel", () => {
          delete track.preview;
          showEditor();
          changed();
        });
        editor.insertAdjacentHTML("beforeend", '<span class="hint">Auditioning Euclidean rhythm</span>');
        return;
      }
      number("Length", track, "length", 1, 16, () => {
        track.pulses = Math.min(track.pulses, track.length);
        performance.index = index = Math.min(index, track.length - 1);
        showEditor();
      });
      number("Pulses", track, "pulses", 0, track.length);
      number("Rotate", track, "rotation", -16, 16);
      action("Preview", () => {
        track.preview = euclidean(track.pulses, track.length, track.rotation);
        showEditor();
        changed();
      }).title = "Preview a Euclidean rhythm";
      editor.insertAdjacentHTML("beforeend", '<span class="hint">Euclidean rhythm</span>');
      action("Clear track", () => {
        track.steps.forEach(item => { item.active = false; });
        changed();
      }).className = "quiet clear";
      return;
    }

    if (track.patch) {
      const options = Array.from({ length: 85 }, (_, i) => [i + 12, noteName(i + 12)]);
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
      number("Pitch ±", step.notes, 0, -36, 48);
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

  segment($("#tools"), [false, true], false, edit => { performance.releaseAll(); choose(lane, index, edit); });
  choose(lane, index, editing);
  let lastTick;
  function display(tick, peaks) {
    rows.forEach(({ pads, track, meter }, n) => {
      if (tick !== lastTick) {
        pads.forEach((pad, i) => pad.classList.toggle("playing", i === tick % track.length));
      }
      meter.style.width = Math.min(100, 100 * (peaks[n] ?? 0) / 0.15) + "%";
    });
    if (tick === lastTick) return;
    lastTick = tick;
    [...ruler.children].forEach((label, i) => label.classList.toggle("now", tick >= 0 && i === tick % 16 + 1));
  }
  return { display, refresh() { draw(); showEditor(); }, edit() { choose(lane, index, true); } };
}
