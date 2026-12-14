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
  const box = target.querySelector(".receiver-controls");
  const play = box.querySelector(".play");
  const seek = box.querySelector("input");
  const elapsed = box.querySelector(".elapsed");
  const total = box.querySelector(".duration");
  const error = box.querySelector(".error");
  const lamp = byId(id + "-lamp");
  const envelope = recordingEnvelopes[id];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let setSignal = () => {};
  let frame = null;
  let previousTime = 0;
  let needle = 0;
  let velocity = 0;

  function playing() { return !audio.paused && !audio.ended; }
  function signalTarget() {
    if (!playing()) return 0;
    const amplitude = envelope[Math.min(envelope.length - 1, Math.floor(audio.currentTime * 25))] || 0;
    const flutter = Math.sin(audio.currentTime * 14) * .045 + Math.sin(audio.currentTime * 27) * .02;
    return Math.max(.02, Math.min(.98, .10 + amplitude * .72 + flutter));
  }

  function animate(now) {
    frame = null;
    const dt = Math.min(.04, (now - previousTime) / 1000 || 1 / 60);
    previousTime = now;
    const targetValue = signalTarget();
    velocity += ((targetValue - needle) * 90 - velocity * 12) * dt;
    needle = Math.max(0, Math.min(1, needle + velocity * dt));
    setSignal(needle);
    if (!document.hidden && (playing() || Math.abs(needle) > .001 || Math.abs(velocity) > .001)) {
      frame = requestAnimationFrame(animate);
    }
  }

  function animateIfNeeded() {
    if (reducedMotion.matches) {
      setSignal(signalTarget());
      return;
    }
    if (frame === null && !document.hidden) {
      previousTime = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  function sync() {
    const active = playing();
    box.classList.toggle("playing", active);
    lamp.classList.toggle("lit", active);
    play.textContent = active ? "Pause" : "Play";
    const lengthKnown = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !lengthKnown;
    if (lengthKnown) {
      seek.max = audio.duration;
      total.textContent = clock(audio.duration);
    }
    seek.value = audio.currentTime;
    elapsed.textContent = clock(audio.currentTime);
    seek.setAttribute("aria-valuetext", elapsed.textContent + " of " + total.textContent);
    seek.style.setProperty("--elapsed", (100 * audio.currentTime / Number(seek.max)) + "%");
    animateIfNeeded();
  }

  function showError() { error.textContent = "Recording unavailable."; }
  play.addEventListener("click", async () => {
    error.textContent = "";
    if (playing()) {
      audio.pause();
      return;
    }
    try {
      if (audio.error) audio.load();
      if (audio.ended) audio.currentTime = 0;
      await audio.play();
    } catch (reason) {
      if (reason.name !== "AbortError") showError();
    }
  });
  seek.addEventListener("input", () => { audio.currentTime = Number(seek.value); sync(); });
  for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "playing", "pause", "ended", "seeked"]) {
    audio.addEventListener(event, sync);
  }
  audio.addEventListener("error", showError);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    } else if (playing()) animateIfNeeded();
  });
  document.fonts.ready.then(() => {
    setSignal = createSignalMeter(byId(id + "-meter"), id === "opening");
    setSignal(needle);
  });
  sync();

  return () => {
    audio.pause();
    if (audio.readyState > 0) audio.currentTime = 0;
    error.textContent = "";
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    needle = velocity = 0;
    setSignal(0);
    sync();
  };
}

function mountSeals() {
  const seals = [
    { id: "pine", expected: "2216", positions: [0], fragment: "2", verified: false },
    { id: "sun", expected: "3952", positions: [2, 3], fragment: "65", verified: false }
  ];
  const cells = Array.from({ length: 5 }, (_, i) => byId("key-ii-" + (i + 1)));
  const terminal = byId("seal-terminal");

  function display() {
    const digits = Array(5).fill("");
    for (const seal of seals) {
      if (seal.verified) seal.positions.forEach((position, i) => { digits[position] = seal.fragment[i]; });
    }
    cells.forEach((cell, i) => {
      cell.textContent = digits[i];
      cell.classList.toggle("recovered", Boolean(digits[i]));
      cell.setAttribute("aria-label", "Position " + (i + 1) + ", " + (digits[i] || "empty"));
    });
    terminal.hidden = !seals.every(seal => seal.verified);
  }

  function clearSeal(seal) {
    seal.verified = false;
    byId(seal.id).removeAttribute("aria-invalid");
    const response = byId(seal.id + "-response");
    response.textContent = "";
    response.classList.remove("success");
  }

  for (const seal of seals) {
    const field = byId(seal.id);
    const response = byId(seal.id + "-response");
    field.addEventListener("input", () => { clearSeal(seal); display(); });
    field.form.addEventListener("submit", event => {
      event.preventDefault();
      seal.verified = compact(field.value) === seal.expected;
      response.classList.toggle("success", seal.verified);
      field.setAttribute("aria-invalid", String(!seal.verified));
      response.textContent = seal.verified ? "Verified." : "Code not recognised.";
      display();
      if (!terminal.hidden) {
        field.blur();
        requestAnimationFrame(() => terminal.scrollIntoView({ block: "nearest" }));
      }
    });
  }
  display();
  return () => { seals.forEach(clearSeal); display(); };
}

function mountArchive() {
  const input = byId("passphrase");
  const status = byId("archive-status");
  function reset() {
    input.removeAttribute("aria-invalid");
    status.textContent = "Ready";
    status.classList.remove("denied", "authorised");
  }
  input.addEventListener("input", reset);
  input.form.addEventListener("submit", event => {
    event.preventDefault();
    const ok = compact(input.value).toUpperCase() === "R413";
    status.classList.toggle("denied", !ok);
    status.classList.toggle("authorised", ok);
    status.textContent = ok ? "— The Orchid has the Sealed Alphabet —" : "ACCESS DENIED";
    input.setAttribute("aria-invalid", String(!ok));
    input.blur();
    requestAnimationFrame(() => status.scrollIntoView({ block: "nearest" }));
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
      error.textContent = "Reference not recognised.";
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
    const number = document.createElement("small");
    number.textContent = twoDigits(value);
    const symbol = document.createElement("b");
    symbol.textContent = value === 0 ? "SPACE" : codes[value];
    if (value === 0) symbol.className = "space";
    entry.append(number, symbol);
    container.append(entry);
  }
}

// A fifteen-digit decimal input is an exact integer within JavaScript's safe range.
function decodeGroups(groups) {
  if (groups.length !== 3 || !groups.every(group => /^\d{5}$/.test(group))) return null;
  const joined = groups.join("");
  let number = Number(joined);
  const values = [];
  do {
    values.unshift(number % 27);
    number = Math.floor(number / 27);
  } while (number > 0);
  return { joined, values, message: values.map(value => codes[value]).join("") };
}

function mountLetters() {
  const container = byId("letter-boxes");
  const fields = [];
  const status = byId("letter-status");
  const completed = byId("complete");
  let signalMessage = "";
  for (let index = 0; index < 9; index++) {
    const field = document.createElement("input");
    field.className = "letter-box";
    field.type = "text";
    field.autocomplete = "off";
    field.autocapitalize = "characters";
    field.spellcheck = false;
    field.maxLength = 1;
    field.disabled = true;
    field.setAttribute("aria-label", "Character " + (index + 1));
    if (index === 3) {
      field.readOnly = true;
      field.classList.add("space-slot");
      field.placeholder = "␣";
      field.setAttribute("aria-label", "Character 4, space");
      field.tabIndex = -1;
    }
    fields.push(field);
    container.append(field);
  }
  const editable = fields.filter(field => !field.readOnly);

  function validate() {
    const filled = editable.every(field => /^[A-Z]$/.test(field.value));
    const entered = fields.map(field => field.readOnly ? " " : field.value).join("");
    const correct = filled && signalMessage === "TOT ZIENS" && entered === signalMessage;
    completed.hidden = !correct;
    status.textContent = filled && !correct ? "Message not recognised." : "";
    for (const field of editable) {
      if (filled && !correct) field.setAttribute("aria-invalid", "true");
      else field.removeAttribute("aria-invalid");
    }
  }
  for (const [index, field] of editable.entries()) {
    field.enterKeyHint = index === editable.length - 1 ? "done" : "next";
    field.addEventListener("input", event => {
      if (event.isComposing) return;
      field.value = field.value.normalize("NFKC").toUpperCase().replace(/[^A-Z]/g, "").slice(-1);
      validate();
      if (field.value && index < editable.length - 1) editable[index + 1].focus();
    });
    field.addEventListener("paste", event => {
      const letters = event.clipboardData.getData("text").normalize("NFKC").toUpperCase().replace(/[^A-Z]/g, "");
      if (!letters) return;
      event.preventDefault();
      for (let offset = 0; offset < letters.length && index + offset < editable.length; offset++) {
        editable[index + offset].value = letters[offset];
      }
      validate();
      editable[Math.min(index + letters.length, editable.length - 1)].focus();
    });
    field.addEventListener("keydown", event => {
      if (event.key === "Backspace" && !field.value && index > 0) {
        event.preventDefault();
        editable[index - 1].value = "";
        editable[index - 1].focus();
        validate();
      } else if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        editable[index - 1].focus();
      } else if (event.key === "ArrowRight" && index < editable.length - 1) {
        event.preventDefault();
        editable[index + 1].focus();
      }
    });
    field.addEventListener("focus", () => field.select());
  }
  byId("letter-form").addEventListener("submit", event => { event.preventDefault(); validate(); });
  return function setSignal(message) {
    signalMessage = message;
    for (const field of fields) {
      field.value = "";
      field.disabled = !message;
      field.removeAttribute("aria-invalid");
    }
    status.textContent = "";
    completed.hidden = true;
  };
}

function mountFinal() {
  renderAlphabet();
  const setSignal = mountLetters();
  const form = byId("final-form");
  const groups = [...form.querySelectorAll("input")];
  const error = byId("group-error");
  function reset() {
    error.textContent = "";
    byId("decode-slip").hidden = true;
    setSignal("");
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
    const decoded = decodeGroups(groups.map(input => compact(input.value)));
    if (!decoded) {
      for (const input of groups) input.setAttribute("aria-invalid", String(!/^\d{5}$/.test(compact(input.value))));
      error.textContent = "Five digits per group.";
      form.querySelector('[aria-invalid="true"]').focus();
      return;
    }
    byId("joined").textContent = decoded.joined;
    const cells = decoded.values.map(value => {
      const cell = document.createElement("span");
      cell.textContent = twoDigits(value);
      return cell;
    });
    byId("pairs").replaceChildren(...cells);
    byId("decode-slip").hidden = false;
    setSignal(decoded.message);
  });
  return reset;
}

function runDevice() {
  const resetOpening = mountReceiver("opening");
  const resetClosing = mountReceiver("closing");
  const resetFinal = mountFinal();
  const tools = {
    radio: resetOpening,
    cipher: mountCipher(),
    seals: mountSeals(),
    archive: mountArchive(),
    locator: mountLocator(),
    final: () => { resetClosing(); resetFinal(); }
  };
  let current = null;
  let enteredFromHome = false;
  function showPage() {
    const hash = location.hash.slice(1);
    const next = Object.prototype.hasOwnProperty.call(tools, hash) ? hash : "home";
    if (current === next) return;
    const previous = current;
    if (previous && previous !== "home") {
      const old = byId("panel-" + previous);
      old.querySelectorAll("form").forEach(form => form.reset());
      tools[previous]();
      old.hidden = true;
    }
    enteredFromHome = previous === "home";
    current = next;
    byId("home").hidden = next !== "home";
    if (next !== "home") byId("panel-" + next).hidden = false;
    const title = byId(next + "-title");
    document.title = title.textContent + " · Taiwan Quest";
    if (previous) {
      if (next === "home") byId("home").querySelector('a[href="#' + previous + '"]').focus({ preventScroll: true });
      else title.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }
  for (const back of document.querySelectorAll(".back")) {
    back.addEventListener("click", event => {
      if (window === window.top && enteredFromHome && history.length > 1) {
        event.preventDefault();
        history.back();
      }
    });
  }
  window.addEventListener("hashchange", showPage);
  window.addEventListener("pagehide", () => { byId("opening").pause(); byId("closing").pause(); });
  showPage();
  applyFinish();
  document.fonts.ready.then(() => {
    document.querySelectorAll("[data-icon]").forEach(drawToolIcon);
    drawRoundScale(document.querySelector(".round-scale"));
    drawFrequencyScale(byId("closing-scale"));
  });
}

runDevice();
