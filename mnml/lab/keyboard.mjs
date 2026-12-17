import { $ } from "./controls.mjs";
import { noteName } from "./grid.mjs";

export function bindKeys(pattern, performance, { tick, edit, changed, start }) {
  const keys = "awsedftgyhujk";
  const lit = new Map();
  let base = 48;
  let write = false, record = false, assign = false;
  const open = () => !$("#keyboard").hidden;

  function off(id) {
    performance.release(id);
    lit.get(id)?.classList.remove("held");
    lit.delete(id);
  }

  function release() {
    performance.releaseAll();
    for (const id of lit.keys()) off(id);
  }

  function press(id, pitch, quick, button) {
    lit.set(id, button);
    button.classList.add("held");
    const step = open() && write;
    const when = open() && record ? tick() : null;
    performance.press(id, pitch, { quick, write: step, tick: when });
    if (step || when !== null) changed();
  }

  function key(root, pitch, shortcut, quick) {
    const button = document.createElement("button");
    button.innerHTML = `<small>${shortcut.toUpperCase()}</small>${noteName(pitch)}`;
    button.className = noteName(pitch).includes("♯") ? "black" : "white";
    button.onpointerdown = event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      press(event.pointerId, pitch, quick, button);
    };
    button.onlostpointercapture = event => off(event.pointerId);
    root.append(button);
  }

  function piano() {
    $("#octave").value = noteName(base);
    $("#down").disabled = base === 12;
    $("#up").disabled = base === 84;
    $("#piano").replaceChildren();
    [...keys].forEach((letter, i) => key($("#piano"), base + i, letter, false));
  }

  function quickKeys() {
    const track = pattern.tracks[performance.acid];
    $("#quickTitle").textContent = track.name + " · Quick notes";
    $("#quick").replaceChildren();
    track.patch.quick.forEach((pitch, i) => {
      if (!assign) return key($("#quick"), pitch, String(i + 1), true);
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Quick note " + (i + 1));
      for (let n = 12; n <= 96; n++) select.add(new Option(noteName(n), n));
      select.value = pitch;
      select.onchange = () => { track.patch.quick[i] = +select.value; };
      $("#quick").append(select);
    });
  }

  function arm(step, live) {
    release();
    write = step;
    record = live;
    $("#write").setAttribute("aria-pressed", step);
    $("#record").setAttribute("aria-pressed", live);
  }

  $("#keys").onclick = () => {
    arm(false, false);
    $("#keyboard").hidden = open();
    $("#keys").setAttribute("aria-pressed", open());
    if (open()) {
      edit();
      piano();
      $("#keyboard").scrollIntoView({ block: "nearest" });
    }
  };
  $("#assign").onclick = () => {
    release();
    assign = !assign;
    $("#assign").setAttribute("aria-pressed", assign);
    $("#assign").textContent = assign ? "Done" : "Assign";
    quickKeys();
  };
  $("#down").onclick = () => { release(); base -= 12; piano(); };
  $("#up").onclick = () => { release(); base += 12; piano(); };
  $("#write").onclick = () => { arm(!write, false); edit(); };
  $("#record").onclick = () => {
    arm(false, !record);
    if (record && tick() === null) start();
  };

  document.addEventListener("keydown", e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || $("#guide").open ||
        e.target.matches("input[type=number],select,input[type=file]")) return;
    const match = keys.indexOf(e.key.toLowerCase());
    const number = Number(e.key) - 1;
    if (open() && match >= 0) {
      press(e.code, base + match, false, $("#piano").children[match]);
    } else if (!assign && number >= 0 && number < 6) {
      const pitch = pattern.tracks[performance.acid].patch.quick[number];
      press(e.code, pitch, true, $("#quick").children[number]);
    } else return;
    e.preventDefault();
  });
  document.addEventListener("keyup", e => off(e.code));
  window.addEventListener("blur", release);
  document.addEventListener("visibilitychange", () => { if (document.hidden) release(); });
  return {
    open, release, quickKeys,
    disarm() { arm(false, false); },
    target() { $("#target").textContent = pattern.tracks[performance.lane].name; },
  };
}
