import { readFile, writeFile } from "fs/promises";
import { checking, home, setShared, shared } from "herdr";
import { CREATURE_KINDS } from "./creatures.js";
import { WORLD_H, WORLD_W } from "./world.js";

const DISK_FLUSH_MS = 1500;
const clone = v => JSON.parse(JSON.stringify(v));
const diskWriteQueues = new Map();

function validCreature(c) {
  return Boolean(c && typeof c === "object"
    && CREATURE_KINDS.includes(c.kind)
    && Number.isFinite(c.x) && Number.isFinite(c.y)
    && Number.isFinite(c.minX) && Number.isFinite(c.maxX) && Number.isFinite(c.floorY));
}

function validNpc(n) {
  return Boolean(n && typeof n === "object"
    && typeof n.address === "string" && n.address.length > 0
    && Number.isFinite(n.x) && Number.isFinite(n.y));
}

function enqueueDiskWrite(worldId, path, payload) {
  const prev = diskWriteQueues.get(worldId) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(() => writeFile(path, payload));
  diskWriteQueues.set(worldId, next);
  return next;
}

export function buildWorldStateSnapshot(view) {
  return {
    version: 1,
    worldWidth: WORLD_W,
    x: Number.isFinite(view.x) ? view.x : undefined,
    y: Number.isFinite(view.y) ? view.y : undefined,
    vy: Number.isFinite(view.vy) ? view.vy : 0,
    facing: view.facing === -1 ? -1 : 1,
    ground: Boolean(view.ground),
    jumps: Number.isInteger(view.jumps) ? view.jumps : 2,
    dashes: Number.isInteger(view.dashes) ? view.dashes : 2,
    sittingChair: typeof view.sittingChair === "string" ? view.sittingChair : null,
    wasInWater: Boolean(view.wasInWater),
    dayStart: Number.isFinite(view.dayStart) ? view.dayStart : undefined,
    fireplaceOn: view.fireplaceOn !== false,
    lastAgentTerminal: view.lastAgentTerminal ?? null,
    creatures: Array.isArray(view.creatures) ? clone(view.creatures.filter(validCreature)) : undefined,
    nextCreatureId: Number.isInteger(view.nextCreatureId) ? view.nextCreatureId : undefined,
    nextCreatureSpawn: Number.isFinite(view.nextCreatureSpawn) ? view.nextCreatureSpawn : undefined,
    killedBirds: view.killedBirds && typeof view.killedBirds === "object" ? clone(view.killedBirds) : undefined,
    agentNpcs: Array.isArray(view.agentNpcs) ? clone(view.agentNpcs.filter(validNpc)) : undefined,
  };
}

export function applyWorldStateSnapshot(view, data) {
  if (!data || data.version !== 1) return false;
  const offset = WORLD_W === 1280 && (data.worldWidth === undefined || data.worldWidth === 960) ? 320 : 0;
  if (Number.isFinite(data.x)) {
    const x = offset && data.x >= 190 && data.x <= 320 ? 380 + (data.x - 190) * 2 : data.x + offset;
    view.x = Math.max(8, Math.min(WORLD_W - 8, x));
  }
  if (Number.isFinite(data.y)) view.y = Math.max(24, Math.min(WORLD_H, data.y));
  if (Number.isFinite(data.vy)) view.vy = data.vy;
  if (data.facing === -1 || data.facing === 1) view.facing = data.facing;
  if (typeof data.ground === "boolean") view.ground = data.ground;
  if (Number.isInteger(data.jumps)) view.jumps = Math.max(0, Math.min(2, data.jumps));
  if (Number.isInteger(data.dashes)) view.dashes = Math.max(0, Math.min(2, data.dashes));
  if (data.sittingChair === null || typeof data.sittingChair === "string") view.sittingChair = data.sittingChair;
  if (typeof data.wasInWater === "boolean") view.wasInWater = data.wasInWater;
  if (Number.isFinite(data.dayStart)) view.dayStart = data.dayStart;
  if (typeof data.fireplaceOn === "boolean") view.fireplaceOn = data.fireplaceOn;
  if (data.lastAgentTerminal !== undefined) view.lastAgentTerminal = data.lastAgentTerminal;
  if (Array.isArray(data.creatures)) view.creatures = clone(data.creatures.filter(validCreature)).map(c => ({ ...c, x: c.x + offset, minX: c.minX + offset, maxX: c.maxX + offset }));
  if (Number.isInteger(data.nextCreatureId)) view.nextCreatureId = data.nextCreatureId;
  if (Number.isFinite(data.nextCreatureSpawn)) view.nextCreatureSpawn = data.nextCreatureSpawn;
  if (data.killedBirds && typeof data.killedBirds === "object") view.killedBirds = clone(data.killedBirds);
  if (Array.isArray(data.agentNpcs)) view.agentNpcs = clone(data.agentNpcs.filter(validNpc)).map(n => ({ ...n, x: n.x + offset }));
  view.camera = null;
  return true;
}

export const persistenceMethods = {
  worldStateKey() {
    return `sekai.worldState.${this.worldId ?? "default"}`;
  },

  worldStateDiskPath() {
    const safeId = encodeURIComponent(String(this.worldId ?? "default"));
    return `${home()}/.config/herdr-app/sekai-state-${safeId}.json`;
  },

  loadWorldState() {
    if (!this.worldId || checking()) return false;
    const targetWorld = this.worldId;
    if (this._lifecycleWorldId !== targetWorld) {
      this._lifecycleWorldId = targetWorld;
      this._loadedWorldId = null;
      this._loadingWorldId = null;
      this._worldStateMutated = false;
      this._pendingSave = false;
      this._lastDiskSave = 0;
    }

    const raw = shared(this.worldStateKey());
    if (raw && applyWorldStateSnapshot(this, raw)) {
      this._loadedWorldId = targetWorld;
      this._loadingWorldId = null;
      return true;
    }

    if (this._loadingWorldId !== targetWorld && this._loadedWorldId !== targetWorld) {
      this._loadingWorldId = targetWorld;
      const diskPath = this.worldStateDiskPath();
      this._loadPromise = readFile(diskPath, "utf8").then(async text => {
        if (this.worldId !== targetWorld) return;
        let parsed;
        try {
          parsed = JSON.parse(text);
        } catch (err) {
          this.persistenceError = String(err?.message ?? err);
          this.message = "World save corrupted; backed up";
          await writeFile(`${diskPath}.corrupt-${Date.now()}`, text).catch(() => {});
          this._loadedWorldId = targetWorld;
          this._loadingWorldId = null;
          return;
        }
        if (!this._worldStateMutated && applyWorldStateSnapshot(this, parsed?.world)) {
          setShared(this.worldStateKey(), buildWorldStateSnapshot(this));
        }
        if (parsed?.stash && !shared(this.stashKey?.())) {
          try { this.saveStash?.(parsed.stash); } catch {}
        }
        this._loadedWorldId = targetWorld;
        this._loadingWorldId = null;
        if (this._pendingSave) {
          this._pendingSave = false;
          this.saveWorldState(Date.now(), true);
        }
      }).catch(err => {
        if (this.worldId !== targetWorld) return;
        // ENOENT on first run is expected; mark loaded so new state can save.
        this._loadedWorldId = targetWorld;
        this._loadingWorldId = null;
        if (err && err.code !== "ENOENT") this.persistenceError = String(err.message ?? err);
        if (this._pendingSave) {
          this._pendingSave = false;
          this.saveWorldState(Date.now(), true);
        }
      });
    }
    return false;
  },

  saveWorldState(now = Date.now(), forceDisk = false) {
    if (!this.worldId || checking()) return null;
    if (this._loadingWorldId === this.worldId && this._loadedWorldId !== this.worldId) {
      this._pendingSave = true;
      return null;
    }
    this._worldStateMutated = true;
    const snapshot = buildWorldStateSnapshot(this);
    setShared(this.worldStateKey(), snapshot);
    if (forceDisk || now - (this._lastDiskSave ?? 0) >= DISK_FLUSH_MS) {
      this._lastDiskSave = now;
      const payload = JSON.stringify({ world: snapshot, stash: this.stash ?? null });
      return enqueueDiskWrite(this.worldId, this.worldStateDiskPath(), payload).catch(err => {
        this.persistenceError = String(err?.message ?? err);
      });
    }
    return null;
  },
};
