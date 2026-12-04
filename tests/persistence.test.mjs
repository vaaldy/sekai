import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const sharedStore = new Map();
const files = new Map();
const ops = [];
let readDelayMs = 0;

function makeMock(name, exports, context) {
  return new vm.SyntheticModule(Object.keys(exports), function () {
    for (const [k, v] of Object.entries(exports)) this.setExport(k, v);
  }, { context, identifier: name });
}

const context = vm.createContext({ Math, Date, JSON, Number, Array, Object, String, Boolean, Promise, Map, encodeURIComponent, setTimeout });
const herdrMod = makeMock("herdr", {
  checking: () => false,
  home: () => "/tmp/mock-home",
  shared: k => sharedStore.get(k),
  setShared: (k, v) => { sharedStore.set(k, v); return null; },
}, context);
const fsMod = makeMock("fs/promises", {
  readFile: async p => {
    if (readDelayMs > 0) await new Promise(r => setTimeout(r, readDelayMs));
    if (!files.has(p)) {
      const err = new Error("ENOENT");
      err.code = "ENOENT";
      throw err;
    }
    return files.get(p);
  },
  writeFile: async (p, c) => {
    ops.push(["write", p]);
    files.set(p, c);
  },
}, context);
const creaturesMod = makeMock("./creatures.js", { CREATURE_KINDS: ["bunny", "frog", "chicken"] }, context);
const worldMod = makeMock("./world.js", { WORLD_W: 1280, WORLD_H: 380 }, context);

const src = fs.readFileSync(new URL("../persistence.js", import.meta.url), "utf8");
const mod = new vm.SourceTextModule(src, { context, identifier: "persistence.js" });
await mod.link(spec => spec === "herdr" ? herdrMod : spec === "fs/promises" ? fsMod : spec === "./creatures.js" ? creaturesMod : worldMod);
await mod.evaluate();

const { applyWorldStateSnapshot, buildWorldStateSnapshot, persistenceMethods } = mod.namespace;

// 1. Save and restore via shared store + atomic tmp+rename
const v1 = Object.create(persistenceMethods);
Object.assign(v1, {
  worldId: "space-1",
  x: 255, y: 365, vy: -1.2, facing: -1, ground: false, jumps: 1, dashes: 2,
  sittingChair: "l2-chair-left", wasInWater: true, dayStart: 123456,
  fireplaceOn: false, lastAgentTerminal: "t18",
  creatures: [
    { id: 1, kind: "bunny", x: 120, y: 346, minX: 28, maxX: 515, floorY: 346 },
    { id: 2, kind: "dragon", x: 100, y: 346, minX: 28, maxX: 515, floorY: 346 }, // invalid kind filtered
  ],
  nextCreatureId: 2, nextCreatureSpawn: 99999,
  killedBirds: { "day-0": 88888 },
  agentNpcs: [
    { address: "t18", x: 712, y: 304, sittingChair: "l2-chair-left" },
    { address: "", x: 700, y: 304 }, // invalid npc filtered
  ],
  stash: { version: 1, activeHotbar: 2 },
});
await v1.saveWorldState(5000, true);
assert.ok(ops.some(([op, p]) => op === "write" && p === v1.worldStateDiskPath()), "must serialize disk write to target path");

const v2 = Object.create(persistenceMethods);
v2.worldId = "space-1";
assert.equal(v2.loadWorldState(), true);
assert.equal(v2.x, 255);
assert.equal(v2.y, 365);
assert.equal(v2.creatures.length, 1, "malformed creature entry must be filtered");
assert.equal(v2.agentNpcs.length, 1, "malformed NPC entry must be filtered");

// 2. Negative controls: invalid version rejected, out-of-bounds clamped
assert.equal(applyWorldStateSnapshot(v2, { version: 99, x: 100 }), false);
assert.equal(applyWorldStateSnapshot(v2, { version: 1, x: 5000, y: -100 }), true);
assert.equal(v2.x, 1272);
assert.equal(v2.y, 24);

const legacy = { version: 1, x: 830, y: 346, creatures: [{ id: 1, kind: "bunny", x: 120, y: 346, minX: 28, maxX: 515, floorY: 346 }], agentNpcs: [{ address: "t18", x: 712, y: 304 }] };
const migrated = {};
assert.equal(applyWorldStateSnapshot(migrated, legacy), true);
assert.equal(migrated.x, 1150);
assert.equal(migrated.creatures[0].x, 440);
assert.equal(migrated.agentNpcs[0].x, 1032);
const reloaded = {};
assert.equal(applyWorldStateSnapshot(reloaded, buildWorldStateSnapshot(migrated)), true);
assert.equal(reloaded.x, 1150, "expanded positions must not migrate twice");
assert.equal(applyWorldStateSnapshot(reloaded, { version: 1, x: 255, y: 355 }), true);
assert.equal(reloaded.x, 510, "legacy pond position scales with its width");

// 3. Delayed disk read + save/close before read finishes must NOT destroy prior save
sharedStore.clear();
readDelayMs = 25;
const v3 = Object.create(persistenceMethods);
v3.worldId = "space-1";
v3.x = 830;
v3.y = 346;
let restoredStash = null;
v3.stashKey = () => "sekai.stash.space-1";
v3.saveStash = s => { restoredStash = s; };
assert.equal(v3.loadWorldState(), false);
// Simulate movement/close before readFile resolves
v3.saveWorldState(6000, true);
await v3._loadPromise;
assert.equal(v3.x, 255, "delayed load must restore saved x instead of being clobbered");
assert.equal(v3.y, 365);
assert.deepEqual(restoredStash, { version: 1, activeHotbar: 2 });
readDelayMs = 0;

// 4. Workspace transition resets lifecycle so second workspace loads its own disk save
const v4 = Object.create(persistenceMethods);
v4.worldId = "space-2";
v4.x = 400;
v4.y = 304;
await v4.saveWorldState(7000, true);
sharedStore.clear();
v3.worldId = "space-2";
v3.loadWorldState();
await v3._loadPromise;
assert.equal(v3.x, 400, "switching to space-2 must load space-2 state");

// 5. Corrupt JSON is backed up to .corrupt-* rather than silently overwritten
sharedStore.clear();
const corruptView = Object.create(persistenceMethods);
corruptView.worldId = "corrupt-space";
files.set(corruptView.worldStateDiskPath(), "{not valid json");
corruptView.loadWorldState();
await corruptView._loadPromise;
assert.ok(corruptView.persistenceError);
assert.ok([...files.keys()].some(k => k.startsWith(`${corruptView.worldStateDiskPath()}.corrupt-`)), "corrupt file must be backed up");

// 6. Collision-free disk filenames for distinct IDs
const a = Object.create(persistenceMethods); a.worldId = "a/b";
const b = Object.create(persistenceMethods); b.worldId = "a_b";
assert.notEqual(a.worldStateDiskPath(), b.worldStateDiskPath());

const snap = buildWorldStateSnapshot(v3);
assert.equal(snap.version, 1);

console.log("persistence: shared reload, delayed-read race guard, atomic rename, workspace switch, corrupt backup, and collision-free paths passed");
