"use strict";

// The front panel and the install icon share a calibrated analogue scale.
function meterFace(canvas) {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const paper = ctx.createRadialGradient(width * .53, height * .37, 10, width * .5, height * .4, width * .6);
  paper.addColorStop(0, "#ffe7a9");
  paper.addColorStop(.63, "#e1c38a");
  paper.addColorStop(1, "#967442");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#342918";
  ctx.fillStyle = "#342918";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  return ctx;
}

function line(ctx, x1, y1, x2, y2, thickness) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = thickness;
  ctx.stroke();
}

function signalMeter(canvas) {
  const ctx = meterFace(canvas);
  const dark = "#302819";
  const red = "#9c3827";
  function arc(radius, start, end, thickness, colour) {
    ctx.beginPath();
    ctx.strokeStyle = colour;
    ctx.arc(460, 412, radius, start - Math.PI / 2, end - Math.PI / 2);
    ctx.lineWidth = thickness;
    ctx.stroke();
  }
  arc(316, -1.13, .47, 5, dark);
  arc(316, .47, 1.13, 7, red);
  arc(289, -1.13, 1.13, 2, dark);
  arc(249, -1.13, 1.13, 2, dark);
  for (let i = 0; i <= 60; i++) {
    const angle = -1.13 + 2.26 * i / 60;
    const major = i % 5 === 0;
    ctx.save();
    ctx.translate(460, 412);
    ctx.rotate(angle);
    ctx.strokeStyle = i > 42 ? red : dark;
    line(ctx, 0, -315, 0, major ? -348 : -331, major ? 5 : 2);
    ctx.strokeStyle = dark;
    line(ctx, 0, -288, 0, major ? -261 : -277, major ? 3 : 1.7);
    if (major) {
      ctx.fillStyle = i > 42 ? red : dark;
      ctx.font = "bold 36px 'Courier New',monospace";
      const marks = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+10", "+20", "+30"];
      ctx.fillText(marks[i / 5], 0, -376);
    }
    ctx.restore();
  }
  ctx.fillStyle = dark;
  ctx.font = "bold 36px 'Courier New', monospace";
  ctx.fillText("S I G N A L", 460, 273);
  ctx.font = "bold 23px 'Courier New', monospace";
  ctx.fillText("S", 153, 318);
  ctx.fillStyle = red;
  ctx.fillText("dB", 767, 318);
  ctx.save();
  ctx.translate(460, 412);
  ctx.rotate(-.8);
  ctx.shadowOffsetX = 7;
  ctx.shadowOffsetY = 7;
  ctx.shadowColor = "#60401873";
  ctx.shadowBlur = 4;
  ctx.fillStyle = "#211d14";
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(-2, -348);
  ctx.lineTo(2, -348);
  ctx.lineTo(12, 0);
  ctx.fill();
  ctx.restore();
  const cap = ctx.createLinearGradient(0, 338, 0, 418);
  cap.addColorStop(0, "#504d40");
  cap.addColorStop(.3, "#272822");
  cap.addColorStop(.9, "#171813");
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(460, 420, 83, Math.PI, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = "#b19054";
  ctx.beginPath();
  ctx.arc(460, 409, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#574631";
  line(ctx, 444, 402, 476, 416, 5);
}

function frequencyScale(canvas) {
  const ctx = meterFace(canvas);
  const ink = "#2d271a";
  const red = "#923321";
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.font = "bold 32px 'Courier New', monospace";
  ctx.fillText("Mc/s", 82, 88);
  ctx.fillText("m", 82, 257);
  line(ctx, 171, 152, 1206, 152, 4);
  line(ctx, 171, 193, 1206, 193, 3);
  for (let i = 0; i <= 120; i++) {
    const x = 171 + i * 1035 / 120;
    const major = i % 10 === 0;
    const medium = i % 5 === 0;
    line(ctx, x, 152, x, major ? 91 : medium ? 108 : 128, major ? 4 : 2);
    if (major) ctx.fillText(String(6 + i / 10), x, 64);
  }
  ctx.strokeStyle = red;
  ctx.fillStyle = red;
  ctx.font = "bold 29px 'Courier New', monospace";
  for (let m = 17; m <= 50; m++) {
    const x = 171 + (300 / m - 6) * 1035 / 12;
    const major = m % 5 === 0;
    line(ctx, x, 194, x, major ? 241 : 220, major ? 4 : 2);
    if (major) ctx.fillText(String(m), x, 269);
  }
  ctx.fillStyle = ink;
  ctx.font = "bold 23px 'Courier New', monospace";
  ctx.fillText("S H O R T   W A V E", 640, 320);
  line(ctx, 170, 317, 438, 317, 2);
  line(ctx, 842, 317, 1206, 317, 2);
  ctx.save();
  ctx.shadowColor = "#68221699";
  ctx.shadowOffsetX = 6;
  ctx.shadowBlur = 4;
  line(ctx, 702, 0, 702, 360, 6);
  ctx.fillStyle = red;
  ctx.beginPath();
  ctx.moveTo(682, 0);
  ctx.lineTo(722, 0);
  ctx.lineTo(702, 46);
  ctx.fill();
  ctx.restore();
}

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

function mountCipher() {
  const dials = [];
  const result = document.getElementById("result");

  function setDial(dial, next) {
    const digit = (next % 10 + 10) % 10;
    const shortestStep = (digit - dial.digit + 15) % 10 - 5;
    dial.angle += shortestStep * 36;
    dial.digit = digit;
    dial.face.style.setProperty("--angle", dial.angle + "deg");
    dial.face.setAttribute("aria-valuenow", digit);
    dial.label.textContent = digit;
    dial.marks.forEach((mark, index) => mark.classList.toggle("selected", index === digit));
    result.textContent = (dials[0].digit - dials[1].digit + 10) % 10;
  }

  for (const assembly of document.querySelectorAll("[data-wheel]")) {
    const face = assembly.querySelector(".wheel");
    const dial = {
      face,
      digit: 0,
      angle: 0,
      marks: [],
      label: document.getElementById(assembly.dataset.wheel + "-value")
    };
    dials.push(dial);
    face.querySelector(".rotor").append(document.createElement("i"));
    for (let digit = 0; digit < 10; digit++) {
      const mark = document.createElement("span");
      const radians = digit * Math.PI / 5;
      mark.style.left = 50 + 41 * Math.sin(radians) + "%";
      mark.style.top = 50 - 41 * Math.cos(radians) + "%";
      mark.textContent = digit;
      mark.setAttribute("aria-hidden", "true");
      face.append(mark);
      dial.marks.push(mark);
    }

    function pointToDigit(event) {
      const rect = face.getBoundingClientRect();
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      if (Math.hypot(dx, dy) < rect.width * .1) return;
      setDial(dial, Math.round(Math.atan2(dx, -dy) * 5 / Math.PI));
    }

    face.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      face.setPointerCapture(event.pointerId);
      pointToDigit(event);
    });
    face.addEventListener("pointermove", (event) => {
      if (face.hasPointerCapture(event.pointerId)) pointToDigit(event);
    });
    face.addEventListener("keydown", (event) => {
      const keyValues = {
        ArrowRight: dial.digit + 1, ArrowUp: dial.digit + 1,
        ArrowLeft: dial.digit - 1, ArrowDown: dial.digit - 1,
        Home: 0, End: 9
      };
      const target = /^\d$/.test(event.key) ? Number(event.key) : keyValues[event.key];
      if (!Number.isInteger(target)) return;
      event.preventDefault();
      setDial(dial, target);
    });
    for (const button of assembly.querySelectorAll("[data-step]")) {
      button.addEventListener("click", () => setDial(dial, dial.digit + Number(button.dataset.step)));
    }
  }

  function reset() {
    dials.forEach(dial => setDial(dial, 0));
  }
  document.getElementById("reset").addEventListener("click", reset);
  reset();
  return reset;
}
