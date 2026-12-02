import assert from "node:assert/strict";
import { L2_CHAIRS, L2_FLOOR_Y, L2_MAX_X, L2_MIN_X, npcLabelFor, npcMethods, npcVariantFor } from "../npcs.js";

function makeWorld(agents = [], now = 1000) {
  const w = Object.create(npcMethods);
  w.x = 830;
  w.y = 346;
  w.localAgents = () => agents;
  w.initAgentNpcs(now);
  return w;
}

const agents = [
  { address: "t18", tab_name: "dotfiles-macos", status: "idle" },
  { address: "t1d", tab_name: "big sekai", status: "working" },
  { address: "t1c", tab_name: "Sekai Command", status: "idle" },
];

// 1. Spawning on L2, variant determinism, and live metadata sync
const w = makeWorld(agents, 1000);
w.updateAgentNpcs(1000, () => 0.5);
assert.equal(w.agentNpcs.length, 3);
for (const npc of w.agentNpcs) {
  assert.equal(npc.y, L2_FLOOR_Y);
  assert.ok(npc.x >= L2_MIN_X && npc.x <= L2_MAX_X, "NPC x must stay within L2 bounds");
  assert.equal(npc.variant, npcVariantFor(npc.address));
}
assert.equal(npcLabelFor({ tab_name: "very-long-workspace-tab-name" }).length, 14);

// Update status & remove one agent
agents[0].status = "working";
agents.pop();
w.updateAgentNpcs(1200, () => 0.5);
assert.equal(w.agentNpcs.length, 2);
assert.equal(w.agentNpcs.find(n => n.address === "t18").agent.status, "working");

// 2. Negative control: out of range on L1 returns null
assert.equal(w.nearAgentNpc(), null);

// 3. Player approaches NPC on L2: NPC stops, faces player, and is selected by nearAgentNpc
const target = w.agentNpcs[0];
w.x = target.x - 10;
w.y = L2_FLOOR_Y;
target.state = "move";
target.vx = 0.35;
w.updateAgentNpcs(1400, () => 0.5);
assert.equal(target.state, "idle");
assert.equal(target.vx, 0);
assert.equal(target.facing, -1);
assert.equal(w.nearAgentNpc(), target);

// 4. Chair proximity & occupancy for player and NPCs
const chair = L2_CHAIRS[0];
w.x = chair.seatX + 3;
w.y = chair.seatY;
assert.equal(w.nearChair().id, chair.id);

// Player sitting occupies the chair; nearChair skips occupied chairs
w.sittingChair = chair.id;
assert.equal(w.nearChair(), null);
w.sittingChair = null;

// NPC near free chair sits when idle expires and rng < 0.35, then stands after stateUntil
const sitter = w.agentNpcs[1];
sitter.x = chair.seatX - 10;
sitter.y = chair.seatY;
sitter.state = "idle";
sitter.stateUntil = 1500;
w.x = 500; // move player away so NPC isn't locked facing player
w.updateAgentNpcs(1600, () => 0.1);
assert.equal(sitter.sittingChair, chair.id);
assert.equal(sitter.state, "sit");
assert.equal(sitter.x, chair.seatX);
assert.equal(sitter.facing, chair.facing);
assert.equal(w.isChairOccupied(chair.id), true);

w.x = chair.seatX + 2;
w.y = chair.seatY;
assert.equal(w.nearChair(), null, "occupied chair must not be selectable by player");

// Stand up after stateUntil expires
w.updateAgentNpcs(sitter.stateUntil + 10, () => 0.5);
assert.equal(sitter.sittingChair, null);
assert.equal(sitter.state, "idle");

console.log("agent NPCs L2 spawn, live sync, facing, bounds, chair sitting, and proximity passed");
