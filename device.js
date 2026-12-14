"use strict";

const byId = id => document.getElementById(id);
const compact = input => input.normalize("NFKC").replace(/\s+/g, "");
const codes = " ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const twoDigits = value => String(value).padStart(2, "0");

function clock(time) {
  const seconds = Math.max(0, Math.round(time));
  return Math.floor(seconds / 60) + ":" + twoDigits(seconds % 60);
}

function mountReceiver(id) {
  const audio = byId(id);
  const target = byId(id + "-receiver");
  target.append(byId("radio-controls").content.cloneNode(true));
  const box = target.querySelector(".receiver");
  const play = box.querySelector(".play");
  const seek = box.querySelector("input");
  const repeat = box.querySelector(".repeat");
  const elapsed = box.querySelector(".elapsed");
  const total = box.querySelector(".duration");
  const error = box.querySelector(".error");
  frequencyScale(box.querySelector("canvas"));

  function sync() {
    const playing = !audio.paused && !audio.ended;
    box.classList.toggle("playing", playing);
    play.textContent = playing ? "Pause" : "Play";
    const lengthKnown = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !lengthKnown;
    if (lengthKnown) {
      seek.max = audio.duration;
      total.textContent = clock(audio.duration);
    }
    const position = audio.currentTime;
    seek.value = position;
    elapsed.textContent = clock(position);
    seek.setAttribute("aria-valuetext", elapsed.textContent + " of " + total.textContent);
    seek.style.setProperty("--elapsed", (100 * position / Number(seek.max)) + "%");
  }

  function showError() {
    error.textContent = "Recording unavailable. Reopen the device in your browser.";
  }
  async function start(fromBeginning) {
    error.textContent = "";
    try {
      if (audio.error) audio.load();
      if (fromBeginning || audio.ended) audio.currentTime = 0;
      await audio.play();
    } catch (reason) {
      if (reason.name !== "AbortError") showError();
    }
  }

  play.addEventListener("click", () => {
    if (audio.paused || audio.ended) start(false);
    else audio.pause();
  });
  box.querySelector(".replay").addEventListener("click", () => start(true));
  repeat.addEventListener("click", () => {
    audio.loop = !audio.loop;
    repeat.setAttribute("aria-pressed", String(audio.loop));
  });
  seek.addEventListener("input", () => {
    audio.currentTime = Number(seek.value);
    sync();
  });
  for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "seeked"]) {
    audio.addEventListener(event, sync);
  }
  audio.addEventListener("error", showError);
  sync();

  return () => {
    audio.pause();
    audio.loop = false;
    repeat.setAttribute("aria-pressed", "false");
    if (audio.readyState > 0) audio.currentTime = 0;
    error.textContent = "";
    sync();
  };
}

function mountSeal(id, expected, fragment) {
  const field = byId(id);
  const response = byId(id + "-response");
  function reset() {
    field.removeAttribute("aria-invalid");
    response.textContent = "";
    response.classList.remove("success");
  }
  field.addEventListener("input", reset);
  field.form.addEventListener("submit", event => {
    event.preventDefault();
    const entered = compact(field.value);
    const match = entered === expected;
    response.classList.toggle("success", match);
    field.setAttribute("aria-invalid", String(!match));
    response.textContent = match ? "Verified. Fragment recovered: " + fragment : "Code not recognised.";
  });
  return reset;
}

function mountArchive() {
  const input = byId("passphrase");
  const status = byId("archive-status");
  const grant = byId("archive-grant");
  function reset() {
    input.removeAttribute("aria-invalid");
    status.textContent = "Awaiting passphrase";
    status.classList.remove("denied");
    grant.hidden = true;
  }
  input.addEventListener("input", reset);
  input.form.addEventListener("submit", event => {
    event.preventDefault();
    const ok = input.value.normalize("NFKC").trim().toUpperCase() === "R413";
    status.classList.toggle("denied", !ok);
    status.textContent = ok ? "ACCESS AUTHORISED" : "ACCESS DENIED";
    input.setAttribute("aria-invalid", String(!ok));
    grant.hidden = !ok;
  });
  return reset;
}

function mountLocator() {
  const input = byId("reference");
  const map = byId("open-map");
  const error = byId("grid-error");
  function reset() {
    input.removeAttribute("aria-invalid");
    byId("latitude").textContent = "—";
    byId("longitude").textContent = "—";
    error.textContent = "";
    map.removeAttribute("href");
    map.setAttribute("aria-disabled", "true");
  }
  input.addEventListener("input", reset);
  input.form.addEventListener("submit", event => {
    event.preventDefault();
    reset();
    const position = locate(input.value);
    if (!position) {
      input.setAttribute("aria-invalid", "true");
      error.textContent = "Check your reference. Use a 9- or 11-character Taipower code.";
      return;
    }
    const lat = position.lat.toFixed(6);
    const lon = position.lon.toFixed(6);
    byId("latitude").textContent = lat + "° N";
    byId("longitude").textContent = lon + "° E";
    map.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(lat + "," + lon);
    map.removeAttribute("aria-disabled");
  });
  return reset;
}

function renderAlphabet() {
  const container = byId("reference-table");
  for (let value = 0; value < codes.length; value++) {
    const entry = document.createElement("span");
    const symbol = document.createElement("b");
    symbol.textContent = value === 0 ? "SPACE" : codes[value];
    if (value === 0) symbol.className = "space";
    entry.append(twoDigits(value), " ", symbol);
    container.append(entry);
  }
}

// Up to 15 decimal digits are exactly representable. Keep the written digits
// separately so the two leading zeroes of the radio format survive the join.
function decodeGroups(groups) {
  if (groups.length !== 3 || !groups.every(group => /^\d{5}$/.test(group))) return null;
  const joined = groups.join("");
  let number = Number(joined);
  const rows = [];
  do {
    const quotient = Math.floor(number / 27);
    rows.push({ dividend: number, quotient, remainder: number % 27 });
    number = quotient;
  } while (number > 0);
  const values = rows.map(row => row.remainder).reverse();
  const message = values.map(value => codes[value]).join("");
  return { joined, values, rows, message };
}

function printSlip(decoded) {
  const pairs = byId("pairs");
  const divisions = byId("divisions");
  pairs.replaceChildren();
  divisions.replaceChildren();
  byId("joined").textContent = decoded.joined;

  for (const value of decoded.values) {
    const cell = document.createElement("span");
    const letter = document.createElement("b");
    letter.textContent = codes[value] === " " ? "_" : codes[value];
    cell.append(twoDigits(value), letter);
    pairs.append(cell);
  }
  for (const row of decoded.rows) {
    const tr = divisions.insertRow();
    tr.insertCell().textContent = row.dividend;
    tr.insertCell().textContent = row.quotient;
    tr.insertCell().textContent = twoDigits(row.remainder);
  }

  const solved = decoded.message === "TOT ZIENS";
  byId("message").textContent = decoded.message;
  byId("unconfirmed").hidden = solved;
  byId("complete").hidden = !solved;
  const slip = byId("decode-slip");
  slip.hidden = false;
  slip.focus({ preventScroll: true });
  slip.scrollIntoView({ block: "nearest" });
}

function mountFinal() {
  renderAlphabet();
  const form = byId("final-form");
  const groups = [...form.querySelectorAll("input")];
  const error = byId("group-error");
  function reset() {
    error.textContent = "";
    byId("decode-slip").hidden = true;
    byId("math").open = false;
    byId("complete").hidden = true;
    for (const field of groups) field.removeAttribute("aria-invalid");
  }
  groups.forEach((field, index) => {
    field.maxLength = 30;
    field.enterKeyHint = index < 2 ? "next" : "done";
    field.addEventListener("input", event => {
      reset();
      const digits = compact(field.value);
      if (/^\d{15}$/.test(digits)) {
        groups.forEach((input, i) => { input.value = digits.slice(i * 5, i * 5 + 5); });
        groups[2].focus();
        return;
      }
      if (/^\d*$/.test(digits) && field.value !== digits) field.value = digits;
      if (digits.length === 5 && index < 2 && !groups[index + 1].value
          && event.inputType !== "deleteContentBackward") groups[index + 1].focus();
    });
    field.addEventListener("keydown", event => {
      if (event.key === "Backspace" && !field.value && index > 0) {
        event.preventDefault();
        groups[index - 1].focus();
      } else if (event.key === "Enter" && index < 2 && groups.slice(index + 1).some(input => !input.value)) {
        event.preventDefault();
        groups[index + 1].focus();
      }
    });
  });
  form.addEventListener("reset", reset);
  form.addEventListener("submit", event => {
    event.preventDefault();
    reset();
    const digits = groups.map(input => compact(input.value));
    const decoded = decodeGroups(digits);
    if (!decoded) {
      for (const input of groups) input.setAttribute("aria-invalid", String(!/^\d{5}$/.test(compact(input.value))));
      error.textContent = "Enter three groups of five digits, including any leading zeroes.";
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    printSlip(decoded);
  });
  return reset;
}

function runDevice() {
  const resetOpening = mountReceiver("opening");
  const resetClosing = mountReceiver("closing");
  const resetPine = mountSeal("pine", "2216", "2");
  const resetSun = mountSeal("sun", "3952", "65");
  const resetFinal = mountFinal();
  const tools = {
    radio: ["Shortwave Receiver", "Transmission Channel FS–001", resetOpening],
    cipher: ["Deciphering Instrument", "Type C–01", mountCipher()],
    seals: ["Authentication Unit", "Mountain Dispatch Files", () => { resetPine(); resetSun(); }],
    archive: ["Restricted Archive", "Local Access Terminal", mountArchive()],
    locator: ["Geographical Reference Instrument", "", mountLocator()],
    final: ["End of Transmission File", "FS–001", () => { resetClosing(); resetFinal(); }]
  };
  let current = null;
  let enteredFromHome = false;
  const home = byId("home");
  const tool = byId("tool");

  function showPage() {
    const hash = location.hash.slice(1);
    const next = Object.prototype.hasOwnProperty.call(tools, hash) ? hash : "home";
    if (current === next) return;
    const previous = current;
    if (previous && previous !== "home") {
      const old = byId("panel-" + previous);
      old.querySelectorAll("form").forEach(form => form.reset());
      tools[previous][2]();
      old.hidden = true;
    }
    enteredFromHome = previous === "home";
    current = next;
    home.hidden = next !== "home";
    tool.hidden = !home.hidden;
    if (next !== "home") {
      byId("unit").textContent = tools[next][0];
      byId("issue").textContent = tools[next][1];
      byId("panel-" + next).hidden = false;
    }
    const title = byId(next + "-title");
    document.title = title.textContent + " · Taiwan Quest";
    if (previous) {
      if (next === "home") home.querySelector('a[href="#' + previous + '"]').focus({ preventScroll: true });
      else title.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }

  byId("back").addEventListener("click", event => {
    if (window === window.top && enteredFromHome && history.length > 1) {
      event.preventDefault();
      history.back();
    }
  });
  window.addEventListener("hashchange", showPage);
  window.addEventListener("pagehide", () => {
    byId("opening").pause();
    byId("closing").pause();
  });
  showPage();
  applyFinish();
  signalMeter(byId("signal-meter"));
}

runDevice();
