"use strict";

function applyFinish() {
  const surface = document.createElement("canvas");
  surface.width = surface.height = 192;
  const ctx = surface.getContext("2d");
  const grain = ctx.createImageData(192, 192);
  let seed = 41;
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const tint = (seed >>> 22) & 1 ? 255 : 0;
    grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = tint;
    grain.data[i + 3] = (seed >>> 24) % 18;
  }
  ctx.putImageData(grain, 0, 0);
  document.documentElement.style.setProperty("--grain", "url(" + surface.toDataURL() + ")");
}

function line(ctx, x1, y1, x2, y2, width = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.stroke();
}

function createSignalMeter(canvas, round) {
  const face = document.createElement("canvas");
  face.width = canvas.width;
  face.height = canvas.height;
  const c = face.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const x = width / 2;
  const y = round ? 294 : 324;
  const radius = round ? 155 : 217;
  const paper = c.createRadialGradient(x, height / 3, 10, x, height / 2, width * .6);
  paper.addColorStop(0, "#ffebbe");
  paper.addColorStop(.7, "#dbbf89");
  paper.addColorStop(1, "#907044");
  c.fillStyle = "#25281e";
  if (round) {
    c.beginPath();
    c.arc(x, height / 2, width / 2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = paper;
    c.beginPath();
    c.arc(x, height / 2, width / 2 - 15, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#96805c";
    c.lineWidth = 5;
    c.stroke();
  } else {
    c.fillRect(0, 0, width, height);
    c.fillStyle = paper;
    c.fillRect(7, 7, width - 14, height - 14);
  }
  c.save();
  c.translate(x, y);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#332b1c";
  for (let tick = 0; tick <= 50; tick++) {
    const angle = -1.08 + tick / 50 * 2.16;
    const major = tick % 5 === 0;
    c.save();
    c.rotate(angle);
    c.strokeStyle = tick > 40 ? "#913c2a" : "#332b1c";
    line(c, 0, -radius, 0, -radius - (major ? 20 : 10), major ? 3 : 1.5);
    if (major) {
      c.font = (round ? "27px" : "34px") + ' "Marsh Stencil", sans-serif';
      c.fillStyle = tick > 40 ? "#913c2a" : "#332b1c";
      paintMarshCanvasText(c, String(tick / 5), 0, -radius - 40);
    }
    c.restore();
  }
  c.beginPath();
  c.arc(0, 0, radius - 4, -Math.PI / 2 - 1.08, -Math.PI / 2 + 1.08);
  c.lineWidth = 2;
  c.strokeStyle = "#433820";
  c.stroke();
  c.restore();
  c.textAlign = "center";
  c.fillStyle = "#3a3120";
  c.font = (round ? "21px" : "28px") + ' "Marsh Stencil", sans-serif';
  paintMarshCanvasText(c, "SIGNAL", x, round ? 345 : 240);
  paintMarshCanvasText(c, "S", round ? 73 : 61, round ? 284 : 312);
  c.fillStyle = "#8c3b32";
  paintMarshCanvasText(c, "dB", width - (round ? 75 : 65), round ? 284 : 312);
  const ctx = canvas.getContext("2d");
  return function setSignal(value) {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(face, 0, 0);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-1.08 + Math.max(0, Math.min(1, value)) * 2.16);
    ctx.fillStyle = "#231f16";
    ctx.shadowColor = "#4b301a66";
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 3;
    ctx.beginPath();
    ctx.moveTo(-5, 6);
    ctx.lineTo(-1.5, -radius - 23);
    ctx.lineTo(1.5, -radius - 23);
    ctx.lineTo(5, 6);
    ctx.fill();
    ctx.restore();
    const cap = ctx.createRadialGradient(x - 5, y - 5, 1, x, y, 18);
    cap.addColorStop(0, "#9d8c65");
    cap.addColorStop(.5, "#4a4634");
    cap.addColorStop(1, "#1a1b13");
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
  };
}

function drawRoundScale(canvas) {
  const ctx = canvas.getContext("2d");
  const radius = canvas.width / 2;
  ctx.fillStyle = "#26291f";
  ctx.beginPath();
  ctx.arc(radius, radius, radius - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a79d78";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i <= 50; i++) {
    ctx.save();
    ctx.translate(radius, radius);
    ctx.rotate((-140 + i * 5.6) * Math.PI / 180);
    const major = i % 5 === 0;
    line(ctx, 0, -radius + 12, 0, -radius + (major ? 35 : 22), major ? 3 : 1.6);
    if (major) {
      ctx.font = '32px "Marsh Stencil", sans-serif';
      ctx.fillStyle = "#dbd4b8";
      paintMarshCanvasText(ctx, String(6 + i / 5), 0, -radius + 60);
    }
    ctx.restore();
  }
}

function drawFrequencyScale(canvas) {
  const c = canvas.getContext("2d");
  const paper = c.createLinearGradient(0, 0, 0, 360);
  paper.addColorStop(0, "#ad8d56");
  paper.addColorStop(.4, "#ecd6a5");
  paper.addColorStop(1, "#bb995e");
  c.fillStyle = paper;
  c.fillRect(0, 0, 1280, 360);
  c.strokeStyle = "#3d321f";
  c.fillStyle = "#3d321f";
  c.textAlign = "center";
  c.font = '38px "Marsh Stencil", sans-serif';
  paintMarshCanvasText(c, "Mc/s", 83, 87);
  line(c, 160, 145, 1210, 145, 3);
  line(c, 160, 199, 1210, 199, 2);
  for (let i = 0; i <= 120; i++) {
    const x = 160 + i * 8.75;
    const major = i % 10 === 0;
    line(c, x, 145, x, major ? 92 : 120, major ? 3 : 1.6);
    if (major) paintMarshCanvasText(c, String(6 + i / 10), x, 65);
  }
  c.fillStyle = c.strokeStyle = "#903d2b";
  paintMarshCanvasText(c, "m", 83, 266);
  for (let m = 17; m <= 50; m++) {
    const x = 160 + (300 / m - 6) * 1050 / 12;
    line(c, x, 199, x, m % 5 ? 221 : 241, m % 5 ? 1.6 : 3);
    if (m % 5 === 0) paintMarshCanvasText(c, String(m), x, 277);
  }
  c.fillStyle = "#3d321f";
  c.font = '27px "Marsh Stencil", sans-serif';
  paintMarshCanvasText(c, "SHORT WAVE", 640, 331);
  line(c, 160, 324, 500, 324, 2);
  line(c, 780, 324, 1210, 324, 2);
  c.strokeStyle = "#8c3b32";
  line(c, 713, 0, 713, 360, 5);
  c.fillStyle = "#8c3b32";
  c.beginPath();
  c.moveTo(696, 0);
  c.lineTo(730, 0);
  c.lineTo(713, 31);
  c.fill();
}

function drawToolIcon(canvas) {
  const c = canvas.getContext("2d");
  const name = canvas.dataset.icon;
  c.clearRect(0, 0, 250, 160);
  c.lineJoin = "round";
  function rectangle(x, y, width, height, radius, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, width, height, radius);
    c.fill();
  }
  function circle(x, y, radius, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.fill();
  }
  function dial(x, y, radius) {
    circle(x, y, radius + 3, "#aa9567");
    circle(x, y, radius, "#20251b");
    circle(x, y, radius * .62, "#37392c");
    c.strokeStyle = "#ddd1a9";
    line(c, x, y - radius * .55, x, y - radius * .86, 4);
  }
  const cream = "#dccc9f";
  const brass = "#ac925f";
  if (name === "radio") {
    rectangle(30, 18, 190, 124, 9, brass);
    rectangle(34, 22, 182, 116, 7, "#58634a");
    circle(83, 76, 35, "#20251b");
    circle(83, 76, 29, cream);
    c.strokeStyle = "#323627";
    line(c, 83, 89, 64, 59, 3);
    circle(83, 89, 4, "#292d1e");
    dial(167, 78, 35);
    rectangle(50, 123, 150, 6, 3, "#252a1f");
  } else if (name === "final") {
    rectangle(20, 23, 210, 115, 10, "#22251b");
    rectangle(26, 29, 198, 102, 7, "#474634");
    rectangle(41, 43, 168, 38, 4, cream);
    c.strokeStyle = "#6e5d38";
    for (let x = 51; x < 203; x += 8) line(c, x, 53, x, 71, 2);
    c.strokeStyle = "#8c3b32";
    line(c, 139, 43, 139, 81, 3);
    dial(65, 107, 17);
    dial(185, 107, 17);
    rectangle(95, 98, 60, 16, 2, brass);
  } else if (name === "cipher") {
    dial(69, 76, 47);
    dial(181, 76, 47);
    c.strokeStyle = cream;
    for (const x of [69, 181]) {
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        line(c, x + Math.sin(a) * 49, 76 - Math.cos(a) * 49, x + Math.sin(a) * 57, 76 - Math.cos(a) * 57, 2);
      }
    }
  } else if (name === "seals") {
    for (const x of [73, 177]) {
      circle(x, 101, 34, brass);
      circle(x, 101, 27, cream);
      rectangle(x - 12, 33, 24, 55, 8, "#21261b");
      rectangle(x - 27, 73, 54, 17, 4, "#353c2b");
      c.strokeStyle = "#79573a";
      line(c, x - 13, 108, x - 3, 118, 4);
      line(c, x - 3, 118, x + 17, 98, 4);
    }
  } else if (name === "archive") {
    rectangle(33, 26, 184, 110, 7, brass);
    rectangle(39, 32, 172, 98, 5, "#1e271a");
    c.strokeStyle = "#bdd099";
    for (let y = 52; y <= 94; y += 14) line(c, 56, y, 140 + (y % 3) * 17, y, 3);
    rectangle(57, 110, 13, 8, 1, "#bdd099");
  } else {
    circle(125, 80, 65, brass);
    circle(125, 80, 59, "#22281b");
    circle(125, 80, 51, cream);
    c.strokeStyle = "#655a3d";
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      line(c, 125 + Math.sin(a) * 39, 80 + Math.cos(a) * 39, 125 + Math.sin(a) * 47, 80 + Math.cos(a) * 47, 2);
    }
    c.save();
    c.translate(125, 80);
    c.rotate(.55);
    c.fillStyle = "#8c3b32";
    c.beginPath();
    c.moveTo(0, -39);
    c.lineTo(10, 0);
    c.lineTo(0, 8);
    c.lineTo(-10, 0);
    c.fill();
    c.fillStyle = "#414532";
    c.beginPath();
    c.moveTo(0, 39);
    c.lineTo(10, 0);
    c.lineTo(0, -8);
    c.lineTo(-10, 0);
    c.fill();
    c.restore();
  }
}

function createDialClick() {
  let context;
  let noise;
  let lastTime = -1;
  return function playClick() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!context) {
        context = new AudioContext();
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * .025), context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (context.state !== "running") context.resume().catch(() => {});
      const now = context.currentTime;
      if (now - lastTime < .012) return;
      lastTime = now;
      const source = context.createBufferSource();
      source.buffer = noise;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1600;
      filter.Q.value = .8;
      const volume = context.createGain();
      volume.gain.setValueAtTime(.0001, now);
      volume.gain.exponentialRampToValueAtTime(.32, now + .001);
      volume.gain.exponentialRampToValueAtTime(.0001, now + .022);
      source.connect(filter).connect(volume).connect(context.destination);
      source.onended = () => { source.disconnect(); filter.disconnect(); volume.disconnect(); };
      source.start(now);
    } catch (error) {
      // Dial movement remains available when the browser has suspended audio.
    }
  };
}

function mountCipher() {
  const dials = [];
  const result = document.getElementById("result");
  const click = createDialClick();
  function setDial(dial, next, audible) {
    const digit = (next % 10 + 10) % 10;
    if (audible && digit !== dial.digit) click();
    const step = (digit - dial.digit + 15) % 10 - 5;
    dial.angle += step * 36;
    dial.digit = digit;
    dial.face.style.setProperty("--angle", dial.angle + "deg");
    dial.face.setAttribute("aria-valuenow", digit);
    dial.marks.forEach((mark, index) => mark.classList.toggle("selected", index === digit));
    setMarshText(result, (dials[0].digit - dials[1].digit + 10) % 10);
  }
  for (const assembly of document.querySelectorAll("[data-wheel]")) {
    const face = assembly.querySelector(".wheel");
    const dial = { face, digit: 0, angle: 0, marks: [] };
    dials.push(dial);
    face.querySelector(".rotor").append(document.createElement("i"));
    for (let digit = 0; digit < 10; digit++) {
      const mark = document.createElement("span");
      const radians = digit * Math.PI / 5;
      mark.style.left = 50 + 41 * Math.sin(radians) + "%";
      mark.style.top = 50 - 41 * Math.cos(radians) + "%";
      setMarshText(mark, digit);
      mark.setAttribute("aria-hidden", "true");
      face.append(mark);
      dial.marks.push(mark);
    }
    function pointToDigit(event) {
      const rect = face.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      if (Math.hypot(dx, dy) < rect.width * .1) return;
      setDial(dial, Math.round(Math.atan2(dx, -dy) * 5 / Math.PI), true);
    }
    face.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      face.setPointerCapture(event.pointerId);
      pointToDigit(event);
    });
    face.addEventListener("pointermove", event => {
      if (face.hasPointerCapture(event.pointerId)) pointToDigit(event);
    });
    face.addEventListener("keydown", event => {
      const values = {
        ArrowRight: dial.digit + 1, ArrowUp: dial.digit + 1,
        ArrowLeft: dial.digit - 1, ArrowDown: dial.digit - 1,
        Home: 0, End: 9
      };
      const target = /^\d$/.test(event.key) ? Number(event.key) : values[event.key];
      if (!Number.isInteger(target)) return;
      event.preventDefault();
      setDial(dial, target, true);
    });
    for (const button of assembly.querySelectorAll("[data-step]")) {
      button.addEventListener("click", () => setDial(dial, dial.digit + Number(button.dataset.step), true));
    }
  }
  function reset() { dials.forEach(dial => setDial(dial, 0, false)); }
  document.getElementById("reset").addEventListener("click", reset);
  reset();
  return reset;
}
