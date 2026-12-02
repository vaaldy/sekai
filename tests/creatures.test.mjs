import assert from "node:assert/strict";
import {
  CREATURE_KINDS,
  INITIAL_CREATURES,
  MAX_CREATURES,
  MIN_CREATURES,
  PUFF_DURATION_MS,
  REPLENISH_MIN_MS,
  SPAWN_MIN_MS,
  creatureMethods,
} from "../creatures.js";

function makeWorld(now = 1000) {
  const w = Object.create(creatureMethods);
  w.initCreatures(now, () => 0.5);
  return w;
}

// 1. Initial population (3-5 range) & non-frequent spawn rate
const w = makeWorld(1000);
assert.equal(w.creatures.length, INITIAL_CREATURES);
assert.ok(w.creatures.length >= MIN_CREATURES && w.creatures.length <= MAX_CREATURES);
assert.ok(w.creatures.every(c => CREATURE_KINDS.includes(c.kind)));
w.updateCreatures(15000, () => 0.5);
assert.equal(w.creatures.length, INITIAL_CREATURES, "should not spawn before nextCreatureSpawn");

// Advance past first spawn (at rng=0.5, nextCreatureSpawn is 1000 + 24000 = 25000)
w.updateCreatures(25000, () => 0.5);
assert.equal(w.creatures.length, INITIAL_CREATURES + 1);
assert.ok(w.nextCreatureSpawn >= 25000 + SPAWN_MIN_MS, "spawn interval at >= MIN_CREATURES must be >= SPAWN_MIN_MS");

// 2. Population cap
let t = 25000;
for (let i = 0; i < 6; i++) {
  t += 40000;
  w.updateCreatures(t, () => (i * 0.37) % 1);
}
assert.equal(w.creatures.length, MAX_CREATURES, "creature count must not exceed MAX_CREATURES");

// 3. Patrol bounds & ground clamping
const target = w.creatures[0];
target.x = target.maxX + 10;
target.y = target.floorY + 10;
w.updateCreatures(t + 30, () => 0.5);
assert.ok(target.x >= target.minX && target.x <= target.maxX, "creature x must stay within span bounds");
assert.equal(target.y, target.floorY, "creature y must clamp to floorY");

// 4. Negative control: swing facing away or out of reach does not kill
const victim = w.creatures[0];
const countBefore = w.creatures.length;
assert.equal(w.hitCreatures(-1, victim.x - 15, victim.y, t + 60), 0, "swinging away must not kill");
assert.equal(w.hitCreatures(1, victim.x - 40, victim.y, t + 60), 0, "swinging out of reach must not kill");
assert.equal(w.creatures.length, countBefore);

// 5. Positive check: swing in range kills creature and creates expiring puff
const killed = w.hitCreatures(1, victim.x - 12, victim.y, t + 90);
assert.equal(killed, 1);
assert.equal(w.creatures.length, countBefore - 1);
assert.equal(w.creaturePuffs.length, 1);

w.updateCreatures(t + 90 + PUFF_DURATION_MS + 10, () => 0.5);
assert.equal(w.creaturePuffs.length, 0, "death puff must expire after PUFF_DURATION_MS");

// 6. Replenish interval when below MIN_CREATURES
while (w.creatures.length >= MIN_CREATURES) {
  const c = w.creatures[0];
  w.hitCreatures(1, c.x - 10, c.y, t + 100);
}
w.updateCreatures(t + 60000, () => 0.5);
assert.ok(w.nextCreatureSpawn >= t + 60000 + REPLENISH_MIN_MS, "replenish interval must be >= REPLENISH_MIN_MS");

console.log("creatures spawn rate, cap, patrol bounds, hit detection, and puff expiry passed");
