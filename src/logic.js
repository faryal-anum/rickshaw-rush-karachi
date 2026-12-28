/*
 * Rickshaw Rush - pure game logic.
 * No DOM, no canvas: everything here is unit tested with node --test
 * and shared verbatim with the browser build.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RickshawLogic = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var LANES = 4;
  var ROAD_LEFT = 0.16;   // fraction of canvas width
  var ROAD_RIGHT = 0.84;

  /** Deterministic RNG (mulberry32) so spawns are reproducible in tests. */
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Centre x (0..1 of width) of a lane. */
  function laneCenter(lane) {
    var w = (ROAD_RIGHT - ROAD_LEFT) / LANES;
    return ROAD_LEFT + w * (lane + 0.5);
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /** Axis aligned bounding box overlap with a shrink factor for fair hits. */
  function overlaps(a, b, shrink) {
    var s = shrink == null ? 0.78 : shrink;
    var aw = a.w * s, bw = b.w * s, ah = a.h * s, bh = b.h * s;
    return Math.abs(a.x - b.x) * 2 < aw + bw &&
           Math.abs(a.y - b.y) * 2 < ah + bh;
  }

  /** True when the player slips past a vehicle closely without touching it. */
  function isNearMiss(player, vehicle) {
    if (vehicle.counted) return false;
    var passed = vehicle.y > player.y + player.h * 0.5;
    var lateral = Math.abs(vehicle.x - player.x);
    var gap = lateral - (vehicle.w + player.w) / 2;
    return passed && gap >= 0 && gap < 0.045;
  }

  var VEHICLE_TYPES = [
    { kind: "car",    w: 0.085, h: 0.16, speed: 0.42, weight: 5 },
    { kind: "rickshaw", w: 0.075, h: 0.15, speed: 0.34, weight: 3 },
    { kind: "bus",    w: 0.105, h: 0.30, speed: 0.30, weight: 2 },
    { kind: "truck",  w: 0.11,  h: 0.34, speed: 0.27, weight: 2 }
  ];

  function pickVehicleType(rng) {
    var total = VEHICLE_TYPES.reduce(function (s, t) { return s + t.weight; }, 0);
    var r = rng() * total;
    for (var i = 0; i < VEHICLE_TYPES.length; i++) {
      r -= VEHICLE_TYPES[i].weight;
      if (r <= 0) return VEHICLE_TYPES[i];
    }
    return VEHICLE_TYPES[0];
  }

  /**
   * Choose a spawn lane that never walls off the whole road:
   * at least one lane near the spawn row stays free.
   */
  function chooseSpawnLane(rng, vehicles, spawnY) {
    var blocked = {};
    vehicles.forEach(function (v) {
      if (Math.abs(v.y - spawnY) < 0.34) blocked[v.lane] = true;
    });
    var free = [];
    for (var i = 0; i < LANES; i++) if (!blocked[i]) free.push(i);
    if (free.length <= 1) return -1; // keep an escape lane open
    return free[Math.floor(rng() * free.length)];
  }

  function spawnVehicle(rng, vehicles, id) {
    var lane = chooseSpawnLane(rng, vehicles, -0.2);
    if (lane < 0) return null;
    var type = pickVehicleType(rng);
    return {
      id: id, kind: type.kind, lane: lane,
      x: laneCenter(lane), y: -0.2,
      w: type.w, h: type.h,
      speed: type.speed * (0.9 + rng() * 0.25),
      hue: Math.floor(rng() * 360),
      counted: false
    };
  }

  function spawnPickup(rng, id) {
    var lane = Math.floor(rng() * LANES);
    var roll = rng();
    return {
      id: id,
      kind: roll < 0.62 ? "coin" : roll < 0.88 ? "chai" : "shield",
      lane: lane, x: laneCenter(lane), y: -0.08,
      w: 0.045, h: 0.07, spin: rng() * Math.PI * 2
    };
  }

  /** Difficulty curve: traffic density and player speed grow with distance. */
  function difficulty(distanceKm) {
    return {
      spawnInterval: clamp(1.15 - distanceKm * 0.09, 0.42, 1.15),
      cruiseSpeed: clamp(0.55 + distanceKm * 0.045, 0.55, 1.05),
      trafficSpeedBonus: clamp(distanceKm * 0.012, 0, 0.16)
    };
  }

  /** Score for an event, scaled by the current combo multiplier. */
  function eventScore(kind, combo) {
    var base = { coin: 10, chai: 25, nearMiss: 40, shield: 15 }[kind] || 0;
    return base * Math.max(1, combo);
  }

  function nextCombo(combo, kind) {
    if (kind === "nearMiss" || kind === "chai") return Math.min(combo + 1, 8);
    if (kind === "coin") return combo;
    return combo;
  }

  function kmh(speedFraction) { return Math.round(28 + speedFraction * 92); }

  return {
    LANES: LANES, ROAD_LEFT: ROAD_LEFT, ROAD_RIGHT: ROAD_RIGHT,
    VEHICLE_TYPES: VEHICLE_TYPES,
    makeRng: makeRng, laneCenter: laneCenter, clamp: clamp,
    overlaps: overlaps, isNearMiss: isNearMiss,
    pickVehicleType: pickVehicleType, chooseSpawnLane: chooseSpawnLane,
    spawnVehicle: spawnVehicle, spawnPickup: spawnPickup,
    difficulty: difficulty, eventScore: eventScore,
    nextCombo: nextCombo, kmh: kmh
  };
});
