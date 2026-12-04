import { WEST_EXTENSION } from "./world-data.js";

export const CREATURE_KINDS = ["bunny", "frog", "chicken"];
export const MIN_CREATURES = 3;
export const MAX_CREATURES = 5;
export const INITIAL_CREATURES = 4;
export const SPAWN_MIN_MS = 18000;
export const SPAWN_MAX_MS = 30000;
export const REPLENISH_MIN_MS = 10000;
export const REPLENISH_MAX_MS = 18000;
export const PUFF_DURATION_MS = 420;

// Outdoor ground meadows and low outdoor ledges.
export const CREATURE_SPANS = [
  { minX: 28, maxX: 515, floorY: 346, weight: 4 },
  { minX: 780, maxX: 932, floorY: 346, weight: 3 },
  { minX: 244, maxX: 304, floorY: 309, weight: 1 },
  { minX: 453, maxX: 497, floorY: 310, weight: 1 },
  { minX: 838, maxX: 878, floorY: 282, weight: 1 },
].map((span, i) => ({ ...span, minX: span.minX + (i === 0 ? 0 : WEST_EXTENSION), maxX: span.maxX + WEST_EXTENSION }));

const SPECIES = {
  bunny:   { speed: 0.95, hopVy: -2.6, hopChance: 0.85, idleMs: [1200, 2800], moveMs: [600, 1200] },
  frog:    { speed: 1.10, hopVy: -3.1, hopChance: 1.00, idleMs: [1800, 3800], moveMs: [450, 750] },
  chicken: { speed: 0.65, hopVy: -1.6, hopChance: 0.25, idleMs: [900, 2200],  moveMs: [1000, 2000] },
};

const randRange = (min, max, rng) => min + rng() * (max - min);

function pickSpan(rng = Math.random) {
  const total = CREATURE_SPANS.reduce((sum, s) => sum + s.weight, 0);
  let r = rng() * total;
  for (const span of CREATURE_SPANS) {
    r -= span.weight;
    if (r <= 0) return span;
  }
  return CREATURE_SPANS[0];
}

export function spawnCreature(id, now = Date.now(), rng = Math.random, forcedSpan = null) {
  const kind = CREATURE_KINDS[Math.floor(rng() * CREATURE_KINDS.length)];
  const span = forcedSpan ?? pickSpan(rng);
  const spec = SPECIES[kind];
  const facing = rng() < 0.5 ? -1 : 1;
  return {
    id,
    kind,
    x: randRange(span.minX, span.maxX, rng),
    y: span.floorY,
    vx: 0,
    vy: 0,
    facing,
    minX: span.minX,
    maxX: span.maxX,
    floorY: span.floorY,
    state: "idle",
    stateUntil: now + randRange(spec.idleMs[0], spec.idleMs[1], rng),
    frame: 0,
  };
}

export const creatureMethods = {
  initCreatures(now = Date.now(), rng = Math.random) {
    this.creatures = [];
    this.creaturePuffs = [];
    this.nextCreatureId = 1;
    this.lastCreatureTick = now;
    for (let i = 0; i < INITIAL_CREATURES; i++) {
      // Place the first creature in the east meadow near player spawn so wildlife is visible immediately.
      const span = i === 0 ? CREATURE_SPANS[1] : null;
      this.creatures.push(spawnCreature(this.nextCreatureId++, now, rng, span));
    }
    this.nextCreatureSpawn = now + randRange(SPAWN_MIN_MS, SPAWN_MAX_MS, rng);
  },

  updateCreatures(now = Date.now(), rng = Math.random) {
    if (!this.creatures) this.initCreatures(now, rng);
    const dtMs = Math.max(0, Math.min(200, now - (this.lastCreatureTick ?? now)));
    this.lastCreatureTick = now;
    const step = dtMs / 30;

    this.creaturePuffs = (this.creaturePuffs ?? []).filter(p => now - p.startedAt < p.duration);

    if (this.creatures.length < MAX_CREATURES && now >= this.nextCreatureSpawn) {
      const id = this.nextCreatureId++;
      this.creatures.push(spawnCreature(id, now, rng));
      const [minWait, maxWait] = this.creatures.length < MIN_CREATURES
        ? [REPLENISH_MIN_MS, REPLENISH_MAX_MS]
        : [SPAWN_MIN_MS, SPAWN_MAX_MS];
      this.nextCreatureSpawn = now + randRange(minWait, maxWait, rng);
    }

    for (const c of this.creatures) {
      const spec = SPECIES[c.kind];
      if (now >= c.stateUntil) {
        if (c.state === "idle") {
          c.state = "move";
          if (c.x <= c.minX + 4) c.facing = 1;
          else if (c.x >= c.maxX - 4) c.facing = -1;
          else if (rng() < 0.45) c.facing = -c.facing;
          c.vx = c.facing * spec.speed;
          if (c.y >= c.floorY && rng() < spec.hopChance) c.vy = spec.hopVy;
          c.stateUntil = now + randRange(spec.moveMs[0], spec.moveMs[1], rng);
        } else {
          c.state = "idle";
          c.vx = 0;
          c.stateUntil = now + randRange(spec.idleMs[0], spec.idleMs[1], rng);
        }
      }

      c.x += c.vx * step;
      if (c.x <= c.minX) {
        c.x = c.minX;
        c.facing = 1;
        c.vx = c.state === "move" ? spec.speed : 0;
      } else if (c.x >= c.maxX) {
        c.x = c.maxX;
        c.facing = -1;
        c.vx = c.state === "move" ? -spec.speed : 0;
      }

      c.vy += 0.35 * step;
      c.y += c.vy * step;
      if (c.y >= c.floorY) {
        c.y = c.floorY;
        c.vy = 0;
      }

      const airborne = c.y < c.floorY - 0.5;
      c.frame = airborne ? 1 : (c.state === "move" ? Math.floor(now / 180) % 2 : 0);
    }
  },

  hitCreatures(swingDir, px, py, now = Date.now()) {
    if (!this.creatures?.length) return 0;
    const dir = swingDir < 0 ? -1 : 1;
    const survivors = [];
    let killed = 0;
    for (const c of this.creatures) {
      const dx = (c.x - px) * dir;
      const dy = Math.abs(c.y - py);
      if (dx >= -6 && dx <= 26 && dy <= 18) {
        killed++;
        this.creaturePuffs ??= [];
        this.creaturePuffs.push({ x: c.x, y: c.y - 6, startedAt: now, duration: PUFF_DURATION_MS });
      } else {
        survivors.push(c);
      }
    }
    if (killed) this.creatures = survivors;
    return killed;
  },
};
