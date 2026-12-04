import { WEST_EXTENSION } from "./world-data.js";

export const L2_MIN_X = 562 + WEST_EXTENSION;
export const L2_MAX_X = 742 + WEST_EXTENSION;
export const L2_FLOOR_Y = 304;
export const NPC_VARIANTS = 3;
export const L2_CHAIRS = [
  { id: "l2-chair-left", kind: "chair", title: "SIT", seatX: 712 + WEST_EXTENSION, seatY: 304, facing: 1 },
  { id: "l2-chair-right", kind: "chair", title: "SIT", seatX: 746 + WEST_EXTENSION, seatY: 304, facing: -1 },
];

const SPAWN_SLOTS = [605, 638, 668, 718, 738, 566].map(x => x + WEST_EXTENSION);
const NPC_SPEED = 0.35;
const randRange = (min, max, rng) => min + rng() * (max - min);

export function npcVariantFor(address = "") {
  let hash = 0;
  for (let i = 0; i < address.length; i++) hash = (hash * 31 + address.charCodeAt(i)) | 0;
  return Math.abs(hash) % NPC_VARIANTS;
}

export function npcLabelFor(agent) {
  const raw = agent?.tab_name || agent?.pane_name || agent?.title || agent?.app || agent?.address || "Agent";
  return raw.length > 14 ? `${raw.slice(0, 13)}…` : raw;
}

function pickSpawnX(existing, rng) {
  let bestX = SPAWN_SLOTS[0];
  let bestDist = -1;
  for (const slot of SPAWN_SLOTS) {
    const minDist = existing.length
      ? Math.min(...existing.map(n => Math.abs(n.x - slot)))
      : 999;
    if (minDist > bestDist) {
      bestDist = minDist;
      bestX = slot;
    }
  }
  return Math.max(L2_MIN_X, Math.min(L2_MAX_X, bestX + randRange(-6, 6, rng)));
}

export const npcMethods = {
  initAgentNpcs(now = Date.now()) {
    this.agentNpcs = [];
    this.lastNpcTick = now;
  },

  syncAgentNpcs(agents, now = Date.now(), rng = Math.random) {
    if (!this.agentNpcs) this.initAgentNpcs(now);
    const list = Array.isArray(agents) ? agents : [];
    const byAddress = new Map(this.agentNpcs.map(n => [n.address, n]));
    const next = [];
    for (const agent of list) {
      if (!agent?.address) continue;
      const existing = byAddress.get(agent.address);
      if (existing) {
        existing.agent = agent;
        next.push(existing);
      } else {
        next.push({
          kind: "agent-npc",
          address: agent.address,
          agent,
          variant: npcVariantFor(agent.address),
          x: pickSpawnX(next, rng),
          y: L2_FLOOR_Y,
          floorY: L2_FLOOR_Y,
          vx: 0,
          facing: rng() < 0.5 ? -1 : 1,
          state: "idle",
          sittingChair: null,
          stateUntil: now + randRange(2000, 4800, rng),
          frame: 0,
        });
      }
    }
    this.agentNpcs = next;
    return this.agentNpcs;
  },

  isChairOccupied(chairId, excludeNpc = null) {
    if (this.sittingChair === chairId) return true;
    return Boolean(this.agentNpcs?.some(n => n !== excludeNpc && n.sittingChair === chairId));
  },

  updateAgentNpcs(now = Date.now(), rng = Math.random) {
    if (!this.agentNpcs) this.initAgentNpcs(now);
    const agents = this.localAgents ? this.localAgents() : [];
    this.syncAgentNpcs(agents, now, rng);

    const dtMs = Math.max(0, Math.min(200, now - (this.lastNpcTick ?? now)));
    this.lastNpcTick = now;
    const step = dtMs / 30;

    for (const npc of this.agentNpcs) {
      if (npc.sittingChair) {
        const chair = L2_CHAIRS.find(c => c.id === npc.sittingChair);
        if (chair && now < npc.stateUntil) {
          npc.x = chair.seatX;
          npc.y = chair.seatY;
          npc.facing = chair.facing;
          npc.vx = 0;
          npc.frame = 0;
          npc.state = "sit";
          continue;
        }
        npc.sittingChair = null;
        npc.state = "idle";
        npc.stateUntil = now + randRange(2000, 4000, rng);
      }

      const playerNear = this.x !== undefined && this.y !== undefined
        && Math.abs(npc.x - this.x) <= 24 && Math.abs(npc.floorY - this.y) <= 12;

      if (playerNear) {
        npc.state = "idle";
        npc.vx = 0;
        npc.facing = this.x < npc.x ? -1 : 1;
        npc.frame = 0;
        continue;
      }

      if (now >= npc.stateUntil) {
        if (npc.state === "idle") {
          const freeChair = rng() < 0.35
            ? L2_CHAIRS.find(c => !this.isChairOccupied(c.id, npc) && Math.abs(c.seatX - npc.x) <= 45)
            : null;
          if (freeChair) {
            npc.sittingChair = freeChair.id;
            npc.x = freeChair.seatX;
            npc.y = freeChair.seatY;
            npc.facing = freeChair.facing;
            npc.vx = 0;
            npc.frame = 0;
            npc.state = "sit";
            npc.stateUntil = now + randRange(5000, 11000, rng);
            continue;
          }
          npc.state = "move";
          if (npc.x <= L2_MIN_X + 6) npc.facing = 1;
          else if (npc.x >= L2_MAX_X - 6) npc.facing = -1;
          else if (rng() < 0.5) npc.facing = -npc.facing;
          npc.vx = npc.facing * NPC_SPEED;
          npc.stateUntil = now + randRange(700, 1400, rng);
        } else {
          npc.state = "idle";
          npc.vx = 0;
          npc.stateUntil = now + randRange(2500, 5500, rng);
        }
      }

      npc.x += npc.vx * step;
      if (npc.x <= L2_MIN_X) {
        npc.x = L2_MIN_X;
        npc.facing = 1;
        npc.vx = npc.state === "move" ? NPC_SPEED : 0;
      } else if (npc.x >= L2_MAX_X) {
        npc.x = L2_MAX_X;
        npc.facing = -1;
        npc.vx = npc.state === "move" ? -NPC_SPEED : 0;
      }
      npc.frame = npc.state === "move" ? Math.floor(now / 220) % 2 : 0;
    }
  },

  nearChair() {
    if (this.sittingChair) return null;
    let best = null;
    let bestDist = Infinity;
    for (const chair of L2_CHAIRS) {
      if (this.isChairOccupied(chair.id)) continue;
      const dx = Math.abs(chair.seatX - this.x);
      const dy = Math.abs(chair.seatY - this.y);
      if (dx <= 12 && dy <= 8 && dx < bestDist) {
        best = chair;
        bestDist = dx;
      }
    }
    return best;
  },

  nearAgentNpc() {
    if (!this.agentNpcs?.length) return null;
    let best = null;
    let bestDist = Infinity;
    for (const npc of this.agentNpcs) {
      const dx = Math.abs(npc.x - this.x);
      const dy = Math.abs(npc.floorY - this.y);
      if (dx <= 16 && dy <= 8 && dx < bestDist) {
        best = npc;
        bestDist = dx;
      }
    }
    return best;
  },
};
