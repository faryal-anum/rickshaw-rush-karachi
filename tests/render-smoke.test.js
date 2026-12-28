"use strict";
// Regression smoke test: stub DOM/canvas and run real menu/playing/sunset frames.
// Added after a roadside billboard index bug froze the first live build.
const test = require("node:test");
const assert = require("node:assert/strict");

test("game renders menu, playing, sunset and pause frames without errors", () => {
  "use strict";
  // Headless smoke test: stub DOM/canvas, run menu + playing frames, catch draw errors.
  const fs = require("fs");
  const path = require("path");
  const base = path.join(__dirname, "..") + "/";

  const gradient = { addColorStop() {} };
  const ctxStub = new Proxy({}, {
    get(t, p) {
      if (p === "createLinearGradient") return () => gradient;
      if (typeof p === "string") return t[p] !== undefined ? t[p] : function () {};
      return undefined;
    },
    set(t, p, v) { t[p] = v; return true; }
  });

  function el(id) {
    return {
      id, width: 960, height: 600, textContent: "", innerHTML: "",
      classList: { add() {}, remove() {} },
      style: {}, listeners: {},
      getContext: () => ctxStub,
      addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
      setAttribute() {}, focus() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 })
    };
  }
  const elements = {};
  global.document = {
    getElementById: (id) => (elements[id] = elements[id] || el(id)),
    addEventListener() {}, hidden: false
  };
  const winListeners = {};
  global.window = {
    addEventListener(ev, fn) { (winListeners[ev] = winListeners[ev] || []).push(fn); },
    RickshawLogic: null
  };
  global.localStorage = { getItem: () => "0", setItem() {} };
  let rafCb = null;
  global.requestAnimationFrame = (cb) => { rafCb = cb; };
  global.performance = { now: () => 0 };

  eval(fs.readFileSync(base + "src/logic.js", "utf8").replace("root.RickshawLogic", "window.RickshawLogic"));
  if (!global.window.RickshawLogic) {
    // logic.js UMD took the module branch under node; load it directly
    global.window.RickshawLogic = require(base + "src/logic.js");
  }
  eval(fs.readFileSync(base + "src/game.js", "utf8"));

  let now = 0;
  function frames(n, label) {
    for (let i = 0; i < n; i++) {
      now += 16.7;
      const cb = rafCb; rafCb = null;
      cb(now);
      if (!rafCb) throw new Error("rAF loop died during " + label + " frame " + i);
    }
    console.log(label + ": " + n + " frames OK");
  }
  frames(120, "menu attract");
  // click Start
  elements.startBtn.listeners.click.forEach((fn) => fn());
  frames(600, "playing (10s, traffic+pickups+HUD)");
  // steer + boost + sunset toggle + pause/resume
  winListeners.keydown.forEach((fn) => fn({ key: "ArrowRight", code: "ArrowRight", preventDefault() {} }));
  winListeners.keydown.forEach((fn) => fn({ key: "Shift", code: "ShiftLeft", preventDefault() {} }));
  elements.themeBtn.listeners.click.forEach((fn) => fn());
  frames(600, "playing sunset+boost+steer");
  winListeners.keydown.forEach((fn) => fn({ key: " ", code: "Space", preventDefault() {} }));
  frames(60, "paused");
  winListeners.keydown.forEach((fn) => fn({ key: " ", code: "Space", preventDefault() {} }));
  frames(1800, "playing long run (30s, difficulty ramp)");

  assert.ok(true);
});
