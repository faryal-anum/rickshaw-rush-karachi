"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const L = require("../src/logic.js");

test("rng is deterministic for a seed and stays in [0,1)", () => {
  const a = L.makeRng(42), b = L.makeRng(42);
  for (let i = 0; i < 200; i++) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test("lane centres sit inside the road and are evenly spaced", () => {
  const centres = [0, 1, 2, 3].map(L.laneCenter);
  centres.forEach((c) => assert.ok(c > L.ROAD_LEFT && c < L.ROAD_RIGHT));
  const gaps = [1, 2, 3].map((i) => centres[i] - centres[i - 1]);
  gaps.forEach((g) => assert.ok(Math.abs(g - gaps[0]) < 1e-9));
});

test("overlap uses the shrink factor so grazes are fair", () => {
  const player = { x: 0.5, y: 0.8, w: 0.08, h: 0.17 };
  const touching = { x: 0.5, y: 0.8, w: 0.09, h: 0.16 };
  const graze = { x: 0.5 + 0.075, y: 0.8, w: 0.09, h: 0.16 };
  const far = { x: 0.5, y: 0.3, w: 0.09, h: 0.16 };
  assert.equal(L.overlaps(player, touching, 0.72), true);
  assert.equal(L.overlaps(player, graze, 0.72), false);
  assert.equal(L.overlaps(player, far, 0.72), false);
});

test("near miss needs a close pass, counted once", () => {
  const player = { x: L.laneCenter(1), y: 0.8, w: 0.082, h: 0.17 };
  const close = { x: player.x + 0.10, y: 0.95, w: 0.085, h: 0.16, counted: false };
  const wide = { x: player.x + 0.20, y: 0.95, w: 0.085, h: 0.16, counted: false };
  const notYet = { x: player.x + 0.10, y: 0.70, w: 0.085, h: 0.16, counted: false };
  assert.equal(L.isNearMiss(player, close), true);
  assert.equal(L.isNearMiss(player, wide), false);
  assert.equal(L.isNearMiss(player, notYet), false);
  close.counted = true;
  assert.equal(L.isNearMiss(player, close), false);
});

test("spawn lane always leaves an escape lane open", () => {
  const rng = L.makeRng(7);
  const wall = [0, 1, 2].map((lane) => ({ lane, y: -0.2 }));
  assert.equal(L.chooseSpawnLane(rng, wall, -0.2), -1);
  const partial = [{ lane: 0, y: -0.2 }, { lane: 1, y: -0.25 }];
  for (let i = 0; i < 50; i++) {
    const lane = L.chooseSpawnLane(rng, partial, -0.2);
    assert.ok(lane === 2 || lane === 3);
  }
});

test("spawned vehicles are well formed across many seeds", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rng = L.makeRng(seed);
    const vehicles = [];
    for (let i = 0; i < 12; i++) {
      const v = L.spawnVehicle(rng, vehicles, i);
      if (!v) continue;
      assert.ok(v.lane >= 0 && v.lane < L.LANES);
      assert.equal(v.x, L.laneCenter(v.lane));
      assert.ok(v.w > 0 && v.h > 0 && v.speed > 0);
      assert.ok(["car", "rickshaw", "bus", "truck"].includes(v.kind));
      vehicles.push(v);
    }
  }
});

test("vehicle type weights favour cars over trucks", () => {
  const rng = L.makeRng(99);
  const counts = {};
  for (let i = 0; i < 4000; i++) {
    const t = L.pickVehicleType(rng);
    counts[t.kind] = (counts[t.kind] || 0) + 1;
  }
  assert.ok(counts.car > counts.truck);
  assert.ok(counts.car > counts.bus);
});

test("pickups cover coin, chai and shield with sane geometry", () => {
  const rng = L.makeRng(1234);
  const kinds = new Set();
  for (let i = 0; i < 600; i++) {
    const p = L.spawnPickup(rng, i);
    kinds.add(p.kind);
    assert.equal(p.x, L.laneCenter(p.lane));
  }
  assert.deepEqual([...kinds].sort(), ["chai", "coin", "shield"]);
});

test("difficulty ramps up then caps", () => {
  const start = L.difficulty(0), mid = L.difficulty(3), late = L.difficulty(50);
  assert.ok(mid.spawnInterval < start.spawnInterval);
  assert.ok(mid.cruiseSpeed > start.cruiseSpeed);
  assert.equal(late.spawnInterval, 0.42);
  assert.equal(late.cruiseSpeed, 1.05);
});

test("scoring scales with combo and combo caps at x8", () => {
  assert.equal(L.eventScore("coin", 1), 10);
  assert.equal(L.eventScore("chai", 3), 75);
  assert.equal(L.eventScore("nearMiss", 8), 320);
  assert.equal(L.eventScore("unknown", 5), 0);
  assert.equal(L.nextCombo(1, "nearMiss"), 2);
  assert.equal(L.nextCombo(8, "chai"), 8);
  assert.equal(L.nextCombo(4, "coin"), 4);
});

test("speed readout is monotonic", () => {
  assert.ok(L.kmh(1.2) > L.kmh(0.55));
  assert.ok(L.kmh(0) >= 20);
});

test("clamp bounds values", () => {
  assert.equal(L.clamp(5, 0, 1), 1);
  assert.equal(L.clamp(-5, 0, 1), 0);
  assert.equal(L.clamp(0.5, 0, 1), 0.5);
});
