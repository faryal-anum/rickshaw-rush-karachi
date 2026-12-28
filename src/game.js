/*
 * Rickshaw Rush — canvas renderer and game loop.
 * All rules live in src/logic.js (unit tested); this file draws and wires input.
 */
(function () {
  "use strict";
  var L = window.RickshawLogic;
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;

  var overlay = document.getElementById("overlay");
  var overlayTitle = document.getElementById("overlayTitle");
  var overlayText = document.getElementById("overlayText");
  var startBtn = document.getElementById("startBtn");
  var bestLine = document.getElementById("bestLine");
  var themeBtn = document.getElementById("themeBtn");
  var soundBtn = document.getElementById("soundBtn");

  var BEST_KEY = "rickshaw-rush-best";
  var best = Number(localStorage.getItem(BEST_KEY) || 0);

  var state = "menu"; // menu | playing | paused | over
  var sunset = false;
  var soundOn = false;
  var audio = null, engineOsc = null, engineGain = null;

  var rng, player, vehicles, pickups, particles, floaters;
  var score, combo, distanceKm, speed, spawnTimer, pickupTimer, nextId;
  var shield, shake, roadOffset, time;
  var keys = { left: false, right: false, boost: false };
  var dragX = null;

  function reset() {
    rng = L.makeRng((Math.random() * 1e9) | 0);
    player = { x: L.laneCenter(1), y: 0.80, w: 0.082, h: 0.17, tilt: 0 };
    vehicles = []; pickups = []; particles = []; floaters = [];
    score = 0; combo = 1; distanceKm = 0; speed = 0.55;
    spawnTimer = 0.6; pickupTimer = 1.4; nextId = 1;
    shield = false; shake = 0; roadOffset = 0; time = 0;
  }
  reset();

  function showBest() {
    bestLine.textContent = best > 0 ? "🏆 Best score: " + best.toLocaleString() : "";
  }
  showBest();

  // ---------- audio (tiny WebAudio blips, off by default) ----------
  function ensureAudio() {
    if (audio) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio = new AC();
    engineOsc = audio.createOscillator();
    engineGain = audio.createGain();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 55;
    engineGain.gain.value = 0;
    var filter = audio.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 320;
    engineOsc.connect(filter); filter.connect(engineGain);
    engineGain.connect(audio.destination);
    engineOsc.start();
  }
  function blip(freq, dur, type) {
    if (!soundOn || !audio) return;
    var o = audio.createOscillator(), g = audio.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  }

  // ---------- flow ----------
  function start() {
    reset();
    state = "playing";
    overlay.classList.add("hidden");
    canvas.focus();
    if (soundOn) { ensureAudio(); if (audio) audio.resume(); }
  }
  function gameOver() {
    state = "over";
    shake = 14;
    blip(120, 0.5, "square");
    burst(player.x * W, player.y * H, "#f2a81d", 42);
    if (score > best) {
      best = score;
      localStorage.setItem(BEST_KEY, String(best));
    }
    overlayTitle.textContent = "Crash! Ride over 🛺💥";
    overlayText.innerHTML =
      "You covered <strong>" + distanceKm.toFixed(2) + " km</strong> and scored <strong>" +
      score.toLocaleString() + "</strong>. The chai was worth it. One more ride?";
    startBtn.textContent = "↻ Ride again";
    showBest();
    setTimeout(function () { overlay.classList.remove("hidden"); }, 650);
  }
  function togglePause() {
    if (state === "playing") {
      state = "paused";
      overlayTitle.textContent = "Paused ☕";
      overlayText.textContent = "Chai break. Press Space or tap resume when you are ready.";
      startBtn.textContent = "▶ Resume";
      overlay.classList.remove("hidden");
    } else if (state === "paused") {
      state = "playing";
      overlay.classList.add("hidden");
      canvas.focus();
    }
  }

  startBtn.addEventListener("click", function () {
    if (state === "paused") togglePause(); else start();
  });
  themeBtn.addEventListener("click", function () {
    sunset = !sunset;
    themeBtn.textContent = sunset ? "☀️ Day" : "🌇 Sunset";
    themeBtn.setAttribute("aria-pressed", String(sunset));
  });
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? "🔊 Sound on" : "🔇 Sound off";
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    if (soundOn) { ensureAudio(); if (audio) audio.resume(); }
  });

  // ---------- input ----------
  window.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
    if (e.key === "Shift") keys.boost = true;
    if (e.code === "Space") {
      e.preventDefault();
      if (state === "playing" || state === "paused") togglePause();
      else start();
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(e.key) >= 0) e.preventDefault();
  });
  window.addEventListener("keyup", function (e) {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
    if (e.key === "Shift") keys.boost = false;
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && state === "playing") togglePause();
  });
  function bindHold(id, prop) {
    var el = document.getElementById(id);
    ["pointerdown", "touchstart"].forEach(function (ev) {
      el.addEventListener(ev, function (e) { e.preventDefault(); keys[prop] = true; }, { passive: false });
    });
    ["pointerup", "pointerleave", "pointercancel", "touchend"].forEach(function (ev) {
      el.addEventListener(ev, function () { keys[prop] = false; });
    });
  }
  bindHold("leftBtn", "left"); bindHold("rightBtn", "right"); bindHold("boostBtn", "boost");
  canvas.addEventListener("pointerdown", function (e) {
    var r = canvas.getBoundingClientRect();
    dragX = (e.clientX - r.left) / r.width;
  });
  canvas.addEventListener("pointermove", function (e) {
    if (dragX == null) return;
    var r = canvas.getBoundingClientRect();
    dragX = (e.clientX - r.left) / r.width;
  });
  ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
    canvas.addEventListener(ev, function () { dragX = null; });
  });

  // ---------- effects ----------
  function burst(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 190;
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: 0.7 + Math.random() * 0.5, color: color, r: 2 + Math.random() * 4 });
    }
  }
  function floater(x, y, text, color) {
    floaters.push({ x: x, y: y, text: text, color: color, life: 1.1 });
  }
  function award(kind, x, y, label) {
    var pts = L.eventScore(kind, combo);
    score += pts;
    combo = L.nextCombo(combo, kind);
    floater(x, y, label + " +" + pts + (combo > 1 ? "  ×" + combo : ""), "#fff3c4");
  }

  // ---------- update ----------
  function update(dt) {
    time += dt;
    if (state !== "playing") { updateFx(dt); return; }

    var diff = L.difficulty(distanceKm);
    var target = diff.cruiseSpeed * (keys.boost ? 1.45 : 1);
    speed += (target - speed) * Math.min(1, dt * 2.2);
    distanceKm += speed * dt * 0.045;
    roadOffset = (roadOffset + speed * dt * 1.35) % 1;

    var steer = 0.85 * dt;
    if (keys.left) player.x -= steer;
    if (keys.right) player.x += steer;
    if (dragX != null) player.x += (dragX - player.x) * Math.min(1, dt * 9);
    var minX = L.ROAD_LEFT + player.w / 2, maxX = L.ROAD_RIGHT - player.w / 2;
    var before = player.x;
    player.x = L.clamp(player.x, minX, maxX);
    player.tilt += (((player.x - before) / Math.max(dt, 0.001)) * 0.16 - player.tilt) * Math.min(1, dt * 10);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      var v = L.spawnVehicle(rng, vehicles, nextId++);
      if (v) vehicles.push(v);
      spawnTimer = diff.spawnInterval * (0.75 + rng() * 0.5);
    }
    pickupTimer -= dt;
    if (pickupTimer <= 0) {
      pickups.push(L.spawnPickup(rng, nextId++));
      pickupTimer = 1.6 + rng() * 1.8;
    }

    vehicles.forEach(function (veh) {
      veh.y += (speed - veh.speed * 0.55 + diff.trafficSpeedBonus) * dt * 0.62;
      if (L.isNearMiss(player, veh)) {
        veh.counted = true;
        award("nearMiss", player.x * W, (player.y - 0.13) * H, "Near miss!");
        blip(880, 0.12, "triangle");
        burst(player.x * W, player.y * H - 30, "#9be7c4", 10);
      }
      if (veh.y > player.y + 0.22) veh.counted = true;
    });
    vehicles = vehicles.filter(function (veh) { return veh.y < 1.35; });

    pickups.forEach(function (p) {
      p.y += speed * dt * 0.62;
      p.spin += dt * 5;
      if (!p.taken && L.overlaps(player, p, 1.15)) {
        p.taken = true;
        if (p.kind === "shield") {
          shield = true;
          award("shield", p.x * W, p.y * H, "Shield!");
          blip(520, 0.2, "sine");
        } else {
          award(p.kind, p.x * W, p.y * H, p.kind === "chai" ? "Chai ☕" : "Coin");
          blip(p.kind === "chai" ? 990 : 1320, 0.1, "sine");
        }
        burst(p.x * W, p.y * H, p.kind === "chai" ? "#ffb35c" : "#ffd94d", 14);
      }
    });
    pickups = pickups.filter(function (p) { return !p.taken && p.y < 1.2; });

    for (var i = 0; i < vehicles.length; i++) {
      if (L.overlaps(player, vehicles[i], 0.72)) {
        if (shield) {
          shield = false;
          combo = 1;
          vehicles.splice(i, 1);
          shake = 8;
          floater(player.x * W, (player.y - 0.16) * H, "Shield saved you!", "#bfe9ff");
          blip(240, 0.3, "square");
          burst(player.x * W, player.y * H, "#bfe9ff", 26);
        } else {
          gameOver();
        }
        break;
      }
    }

    if (engineGain && soundOn) {
      engineGain.gain.value = 0.035;
      engineOsc.frequency.value = 48 + speed * 70 + (keys.boost ? 22 : 0);
    } else if (engineGain) engineGain.gain.value = 0;

    updateFx(dt);
  }
  function updateFx(dt) {
    particles.forEach(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; p.life -= dt;
    });
    particles = particles.filter(function (p) { return p.life > 0; });
    floaters.forEach(function (f) { f.y -= 42 * dt; f.life -= dt; });
    floaters = floaters.filter(function (f) { return f.life > 0; });
    if (shake > 0) shake = Math.max(0, shake - dt * 26);
  }

  // ---------- drawing ----------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, H * 0.42);
    if (sunset) { g.addColorStop(0, "#3b2a63"); g.addColorStop(0.55, "#c94f6d"); g.addColorStop(1, "#ffb35c"); }
    else { g.addColorStop(0, "#6ec1e8"); g.addColorStop(1, "#d8f2fb"); }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.42);

    // sun + clouds
    ctx.fillStyle = sunset ? "#ffd9a0" : "#fff3b0";
    ctx.beginPath();
    ctx.arc(W * 0.83, sunset ? H * 0.30 : H * 0.13, sunset ? 44 : 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sunset ? "rgba(255,190,170,.75)" : "rgba(255,255,255,.9)";
    [[0.14, 0.10, 1], [0.42, 0.07, 0.7], [0.62, 0.16, 0.85]].forEach(function (c, i) {
      var cx = ((c[0] + time * 0.004 * (i + 1)) % 1.15) * W, cy = c[1] * H, s = c[2];
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 34 * s, cy + 4, 38 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 36 * s, cy + 5, 34 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // skyline silhouette with clock tower
    ctx.fillStyle = sunset ? "#2c2145" : "#7fa8b8";
    var base = H * 0.42;
    var buildings = [0.00, 0.07, 0.13, 0.30, 0.37, 0.55, 0.63, 0.72, 0.88, 0.95];
    var heights = [0.13, 0.19, 0.10, 0.16, 0.11, 0.20, 0.12, 0.17, 0.11, 0.15];
    buildings.forEach(function (bx, i) {
      ctx.fillRect(bx * W, base - heights[i] * H, W * 0.065, heights[i] * H);
    });
    // clock tower
    var tx = W * 0.465;
    ctx.fillRect(tx, base - H * 0.30, W * 0.045, H * 0.30);
    ctx.beginPath();
    ctx.moveTo(tx - 6, base - H * 0.30);
    ctx.lineTo(tx + W * 0.0225, base - H * 0.385);
    ctx.lineTo(tx + W * 0.045 + 6, base - H * 0.30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = sunset ? "#ffe9b8" : "#ffffff";
    ctx.beginPath();
    ctx.arc(tx + W * 0.0225, base - H * 0.255, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#33424d"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx + W * 0.0225, base - H * 0.255);
    ctx.lineTo(tx + W * 0.0225, base - H * 0.255 - 9);
    ctx.moveTo(tx + W * 0.0225, base - H * 0.255);
    ctx.lineTo(tx + W * 0.0225 + 7, base - H * 0.255 + 3);
    ctx.stroke();
    // lit windows at sunset
    if (sunset) {
      ctx.fillStyle = "rgba(255,220,140,.9)";
      for (var i = 0; i < 46; i++) {
        var wx = ((i * 197) % 940) + 8, wy = base - 14 - ((i * 89) % 110);
        ctx.fillRect(wx, wy, 4, 5);
      }
    }
  }

  function drawRoadside() {
    // ground / footpaths
    ctx.fillStyle = sunset ? "#4a3a52" : "#e8d9ae";
    ctx.fillRect(0, H * 0.42, W, H * 0.58);
    ctx.fillStyle = sunset ? "#3d5a4a" : "#8fce7e";
    ctx.fillRect(0, H * 0.42, W * L.ROAD_LEFT - 14, H * 0.58);
    ctx.fillRect(W * L.ROAD_RIGHT + 14, H * 0.42, W, H * 0.58);

    // scrolling palms + billboards
    var spacing = 0.34;
    for (var side = 0; side < 2; side++) {
      for (var i = -1; i < 4; i++) {
        var t = (i + (roadOffset % spacing) / spacing) / 3;
        var y = H * (0.42 + t * 0.62);
        var scale = 0.35 + t * 1.15;
        var x = side === 0 ? W * (L.ROAD_LEFT - 0.075 - t * 0.035)
                           : W * (L.ROAD_RIGHT + 0.075 + t * 0.035);
        if ((i + side) % 2 === 0) drawPalm(x, y, scale);
        else drawBillboard(x, y, scale, ((i + side * 3) % 4 + 4) % 4);
      }
    }
  }
  function drawPalm(x, y, s) {
    ctx.strokeStyle = "#7a5a38"; ctx.lineWidth = 5 * s; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 8 * s, y - 44 * s, x + 16 * s, y - 78 * s);
    ctx.stroke();
    ctx.strokeStyle = sunset ? "#2e6b4f" : "#2f9e5f"; ctx.lineWidth = 4 * s;
    for (var i = 0; i < 6; i++) {
      var a = Math.PI * (0.08 + i * 0.17);
      ctx.beginPath();
      ctx.moveTo(x + 16 * s, y - 78 * s);
      ctx.quadraticCurveTo(
        x + 16 * s + Math.cos(a) * 34 * s, y - 78 * s - Math.sin(a) * 30 * s,
        x + 16 * s + Math.cos(a) * 52 * s, y - 78 * s - Math.sin(a) * 30 * s + 18 * s);
      ctx.stroke();
    }
  }
  var BILLBOARDS = [
    ["CHAI", "#0e7a5f", "#ffffff"], ["BIRYANI", "#c0392b", "#ffe9b8"],
    ["TRUCK ART", "#7d3c98", "#ffffff"], ["SEA VIEW", "#1a6fa8", "#ffffff"]
  ];
  function drawBillboard(x, y, s, idx) {
    var b = BILLBOARDS[idx];
    ctx.fillStyle = "#5a4a36";
    ctx.fillRect(x - 3 * s, y - 46 * s, 6 * s, 46 * s);
    ctx.fillStyle = b[1];
    rr(x - 46 * s, y - 92 * s, 92 * s, 48 * s, 7 * s); ctx.fill();
    ctx.strokeStyle = "#f2a81d"; ctx.lineWidth = 3 * s; ctx.stroke();
    ctx.fillStyle = b[2];
    ctx.font = "800 " + Math.round(17 * s) + "px 'Segoe UI', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(b[0], x, y - 68 * s);
  }

  function drawRoad() {
    var left = W * L.ROAD_LEFT, right = W * L.ROAD_RIGHT, top = H * 0.42;
    // kerbs
    for (var i = 0; i < 14; i++) {
      var t = (i + (roadOffset * 3 % 1)) / 14;
      var y = top + t * (H - top), h = (H - top) / 14;
      ctx.fillStyle = i % 2 ? "#f5f0e0" : "#c0392b";
      ctx.fillRect(left - 14, y, 14, h + 1);
      ctx.fillRect(right, y, 14, h + 1);
    }
    var g = ctx.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, sunset ? "#3a3f52" : "#565d66");
    g.addColorStop(1, sunset ? "#262a3a" : "#3d434b");
    ctx.fillStyle = g;
    ctx.fillRect(left, top, right - left, H - top);

    // lane dashes
    ctx.fillStyle = "rgba(255,244,200,.92)";
    for (var lane = 1; lane < L.LANES; lane++) {
      var x = left + (right - left) * lane / L.LANES;
      for (var j = -1; j < 9; j++) {
        var tt = (j + (roadOffset * 2.2 % 1)) / 8;
        var yy = top + tt * (H - top);
        ctx.fillRect(x - 3, yy, 6, 26 + tt * 30);
      }
    }
    // edge lines
    ctx.fillStyle = "#ffd94d";
    ctx.fillRect(left + 4, top, 5, H - top);
    ctx.fillRect(right - 9, top, 5, H - top);
  }

  function shadow(x, y, w, h) {
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.beginPath();
    ctx.ellipse(x, y + h / 2 - 2, w / 2, h * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function wheels(x, y, w, h) {
    ctx.fillStyle = "#15181c";
    [[-0.44, -0.34], [0.44, -0.34], [-0.44, 0.36], [0.44, 0.36]].forEach(function (p) {
      rr(x + p[0] * w - w * 0.075, y + p[1] * h, w * 0.15, h * 0.20, 4); ctx.fill();
    });
  }
  function truckArt(x, y, w, h, hue) {
    // floral border + peacock-ish medallion, the classic truck back panel
    ctx.save();
    ctx.strokeStyle = "hsl(" + ((hue + 140) % 360) + ",85%,60%)";
    ctx.lineWidth = Math.max(2, w * 0.045);
    rr(x - w * 0.40, y - h * 0.40, w * 0.80, h * 0.80, 8); ctx.stroke();
    ctx.fillStyle = "hsl(" + ((hue + 40) % 360) + ",90%,62%)";
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * w * 0.17, y + Math.sin(a) * h * 0.17,
        w * 0.085, h * 0.06, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fff7dd";
    ctx.beginPath(); ctx.arc(x, y, w * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "hsl(" + hue + ",80%,42%)";
    ctx.beginPath(); ctx.arc(x, y, w * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawVehicle(v) {
    var x = v.x * W, y = v.y * H, w = v.w * W, h = v.h * H;
    if (y < -h || y > H + h) return;
    shadow(x, y, w, h);
    wheels(x, y, w, h);
    var body = "hsl(" + v.hue + ",62%," + (sunset ? 42 : 52) + "%)";
    var dark = "hsl(" + v.hue + ",58%,32%)";
    ctx.fillStyle = body;
    rr(x - w / 2, y - h / 2, w, h, Math.min(16, w * 0.22)); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = 2; ctx.stroke();

    if (v.kind === "car") {
      ctx.fillStyle = dark;
      rr(x - w * 0.38, y - h * 0.22, w * 0.76, h * 0.46, 10); ctx.fill();
      ctx.fillStyle = sunset ? "#2c3e63" : "#bfe6f5";
      rr(x - w * 0.33, y - h * 0.18, w * 0.66, h * 0.17, 7); ctx.fill();
      rr(x - w * 0.33, y + h * 0.08, w * 0.66, h * 0.13, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.35)";
      ctx.fillRect(x - w * 0.5, y - h * 0.06, w, 3);
    } else if (v.kind === "bus") {
      ctx.fillStyle = "#fdf6e3";
      rr(x - w * 0.42, y - h * 0.46, w * 0.84, h * 0.92, 12); ctx.fill();
      ctx.fillStyle = body;
      ctx.fillRect(x - w * 0.42, y + h * 0.10, w * 0.84, h * 0.16);
      ctx.fillStyle = sunset ? "#2c3e63" : "#9fd4ec";
      for (var i = 0; i < 5; i++) {
        rr(x - w * 0.34, y - h * 0.40 + i * h * 0.115, w * 0.30, h * 0.085, 4); ctx.fill();
        rr(x + w * 0.04, y - h * 0.40 + i * h * 0.115, w * 0.30, h * 0.085, 4); ctx.fill();
      }
      ctx.fillStyle = "#33424d";
      ctx.font = "800 " + Math.round(w * 0.20) + "px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("KARACHI", x, y + h * 0.40);
    } else if (v.kind === "truck") {
      ctx.fillStyle = dark;
      rr(x - w * 0.46, y - h * 0.50, w * 0.92, h * 0.20, 9); ctx.fill(); // cab
      ctx.fillStyle = sunset ? "#2c3e63" : "#bfe6f5";
      rr(x - w * 0.38, y - h * 0.47, w * 0.76, h * 0.11, 6); ctx.fill();
      truckArt(x, y + h * 0.14, w * 0.96, h * 0.62, v.hue);
      ctx.fillStyle = "#fff7dd";
      ctx.font = "800 " + Math.round(w * 0.17) + "px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("HORN OK", x, y + h * 0.47);
    } else { // rival rickshaw
      drawRickshawBody(x, y, w, h, body, dark, false);
    }
    // tail lights
    ctx.fillStyle = "#ff4757";
    ctx.fillRect(x - w * 0.44, y + h / 2 - 6, w * 0.16, 5);
    ctx.fillRect(x + w * 0.28, y + h / 2 - 6, w * 0.16, 5);
  }

  function drawRickshawBody(x, y, w, h, body, dark, isPlayer) {
    // canopy
    ctx.fillStyle = dark;
    rr(x - w * 0.46, y - h * 0.30, w * 0.92, h * 0.58, w * 0.30); ctx.fill();
    ctx.fillStyle = body;
    rr(x - w * 0.40, y - h * 0.26, w * 0.80, h * 0.50, w * 0.26); ctx.fill();
    // windshield
    ctx.fillStyle = sunset ? "#31456e" : "#cdeefb";
    rr(x - w * 0.30, y - h * 0.40, w * 0.60, h * 0.16, 7); ctx.fill();
    // driver silhouette
    ctx.fillStyle = "#26313a";
    ctx.beginPath(); ctx.arc(x, y - h * 0.08, w * 0.13, 0, Math.PI * 2); ctx.fill();
    rr(x - w * 0.17, y + h * 0.02, w * 0.34, h * 0.18, 8); ctx.fill();
    // seat + decorated back panel
    ctx.fillStyle = "#5b3a24";
    rr(x - w * 0.34, y + h * 0.20, w * 0.68, h * 0.10, 5); ctx.fill();
    if (isPlayer) truckArt(x, y + h * 0.40, w * 0.78, h * 0.30, 160);
    // handlebar + front cowl
    ctx.strokeStyle = "#26313a"; ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.30, y - h * 0.34);
    ctx.lineTo(x + w * 0.30, y - h * 0.34);
    ctx.stroke();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(x, y - h * 0.44, w * 0.20, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    // mudguards
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(x - w * 0.44, y + h * 0.40, w * 0.14, h * 0.12, 0, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + w * 0.44, y + h * 0.40, w * 0.14, h * 0.12, 0, Math.PI, 0); ctx.fill();
  }

  function drawPlayer() {
    var x = player.x * W, y = player.y * H, w = player.w * W, h = player.h * H;
    shadow(x, y, w, h);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(L.clamp(player.tilt, -0.22, 0.22));
    ctx.translate(-x, -y);
    // exhaust puffs while boosting
    if (keys.boost && state === "playing" && Math.random() < 0.6) {
      particles.push({ x: x + (Math.random() - 0.5) * 16, y: y + h / 2,
        vx: (Math.random() - 0.5) * 30, vy: 130, life: 0.45,
        color: "rgba(220,228,232,.85)", r: 4 + Math.random() * 5 });
    }
    wheels(x, y, w, h);
    drawRickshawBody(x, y, w, h, "#0e9a6c", "#0a6e4e", true);
    ctx.restore();
    if (shield) {
      ctx.strokeStyle = "rgba(120,210,255," + (0.65 + Math.sin(time * 6) * 0.25) + ")";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.72, h * 0.60, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (sunset) { // headlight cone
      var g = ctx.createLinearGradient(0, y - h / 2, 0, y - h * 2.1);
      g.addColorStop(0, "rgba(255,240,170,.45)");
      g.addColorStop(1, "rgba(255,240,170,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.18, y - h / 2);
      ctx.lineTo(x + w * 0.18, y - h / 2);
      ctx.lineTo(x + w * 0.85, y - h * 2.1);
      ctx.lineTo(x - w * 0.85, y - h * 2.1);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawPickup(p) {
    var x = p.x * W, y = p.y * H + Math.sin(p.spin) * 4;
    if (p.kind === "coin") {
      var squash = Math.abs(Math.cos(p.spin)) * 0.75 + 0.25;
      ctx.fillStyle = "#f7c948";
      ctx.beginPath(); ctx.ellipse(x, y, 15 * squash, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#b8860b"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#8a6508";
      ctx.font = "800 15px 'Segoe UI', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (squash > 0.55) ctx.fillText("Rs", x, y + 1);
    } else if (p.kind === "chai") {
      ctx.fillStyle = "#ffffff";
      rr(x - 13, y - 9, 26, 20, 4); ctx.fill();
      ctx.strokeStyle = "#c8b48a"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#c47b3a";
      ctx.fillRect(x - 13, y - 9, 26, 6);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x + 17, y + 1, 7, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2.5;
      [-6, 4].forEach(function (dx) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y - 14);
        ctx.quadraticCurveTo(x + dx + Math.sin(time * 5 + dx) * 4, y - 22, x + dx, y - 29);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = "rgba(110,200,255,.30)";
      ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#6ec8ff"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#e8f7ff";
      ctx.font = "800 19px 'Segoe UI', sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🛡", x, y + 1);
    }
  }

  function drawHud() {
    ctx.textBaseline = "alphabetic";
    function panel(x, y, w, h) {
      ctx.fillStyle = "rgba(10,38,30,.72)";
      rr(x, y, w, h, 14); ctx.fill();
      ctx.strokeStyle = "rgba(255,217,77,.55)"; ctx.lineWidth = 1.5; ctx.stroke();
    }
    panel(16, 14, 218, 86);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd94d";
    ctx.font = "700 13px 'Segoe UI', sans-serif";
    ctx.fillText("SCORE", 32, 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Segoe UI', sans-serif";
    ctx.fillText(score.toLocaleString(), 32, 76);
    ctx.font = "700 14px 'Segoe UI', sans-serif";
    ctx.fillStyle = combo > 1 ? "#9be7c4" : "rgba(255,255,255,.65)";
    ctx.fillText("COMBO ×" + combo, 150, 76);

    panel(W - 234, 14, 218, 86);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd94d";
    ctx.font = "700 13px 'Segoe UI', sans-serif";
    ctx.fillText("SPEED", W - 32, 40);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 34px 'Segoe UI', sans-serif";
    ctx.fillText(L.kmh(speed) + "", W - 92, 76);
    ctx.font = "700 15px 'Segoe UI', sans-serif";
    ctx.fillText("km/h", W - 32, 76);
    ctx.font = "700 14px 'Segoe UI', sans-serif";
    ctx.fillStyle = "rgba(255,255,255,.8)";
    ctx.textAlign = "left";
    ctx.fillText(distanceKm.toFixed(2) + " km", W - 218, 76);

    if (shield) {
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(10,38,30,.72)";
      rr(W / 2 - 74, 14, 148, 36, 18); ctx.fill();
      ctx.fillStyle = "#bfe9ff";
      ctx.font = "800 16px 'Segoe UI', sans-serif";
      ctx.fillText("🛡 SHIELD ON", W / 2, 38);
    }
    if (state === "paused") {
      ctx.fillStyle = "rgba(10,30,24,.35)";
      ctx.fillRect(0, 0, W, H);
    }
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    drawSky();
    drawRoadside();
    drawRoad();
    pickups.forEach(drawPickup);
    vehicles.slice().sort(function (a, b) { return a.y - b.y; }).forEach(drawVehicle);
    if (state !== "over") drawPlayer();
    particles.forEach(function (p) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6));
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    floaters.forEach(function (f) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.font = "800 21px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(10,38,30,.85)"; ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;
    ctx.restore();
    drawHud();
  }

  // menu attract mode: gentle traffic behind the card
  function attract(dt) {
    time += dt;
    roadOffset = (roadOffset + dt * 0.55) % 1;
    if (vehicles.length < 4 && Math.random() < dt * 0.8) {
      var v = L.spawnVehicle(rng, vehicles, nextId++);
      if (v) vehicles.push(v);
    }
    vehicles.forEach(function (veh) { veh.y += dt * 0.30; });
    vehicles = vehicles.filter(function (veh) { return veh.y < 1.35; });
    updateFx(dt);
  }

  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame); // schedule first so one bad frame never freezes the game
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state === "menu" || state === "over") attract(dt);
    else update(dt);
    draw();
  }
  requestAnimationFrame(frame);
})();
