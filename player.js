import { focused, closeOverlay, window } from "herdr";
import { DAY_MS, WORLD_W, FLOOR, POND, platforms } from "./world.js";

const controls = new Set(["left", "right", "up", "down", "a", "d", "w", "s", "space", "e", "enter", "x", "shift", "t", "i", "f", "z", "j", "1", "2", "3", "4", "5", "6", "7", "8", "9"]);

export const player = {
  direction() {
    return [Number(this.keys.has("right") || this.keys.has("d")) - Number(this.keys.has("left") || this.keys.has("a")),
      Number(this.keys.has("down") || this.keys.has("s")) - Number(this.keys.has("up") || this.keys.has("w"))];
  },

  modifiersChanged(e, cx) {
    const shift = e.modifiers.shift;
    if (shift && !this.shiftHeld) this.key({ key: "shift", modifiers: e.modifiers }, cx);
    if (!shift) this.keys.delete("shift");
    this.shiftHeld = shift;
  },

  key(e, cx) {
    if (e.keystroke === "ctrl-e" && !e.is_held) {
      cx.stop_propagation();
      if (this.stashUI) {
        this.closeStashUI();
        cx.notify();
        return;
      }
      this.bindIdentity(focused(), true);
      if (this.isLayout) { this.focusAttempts = 0; this.openPickerDialog(); }
      else this.choosingAgent = !this.choosingAgent;
      this.agentIndex = 0;
      this.keys.clear();
      cx.notify();
      return;
    }
    if (e.modifiers?.control || e.modifiers?.alt || e.modifiers?.platform) return;
    this.bindIdentity(focused(), true);
    if (e.key === "escape" && this.terminalDialog && (this.isLayout || focused()?.pane === this.pane)) {
      cx.stop_propagation();
      closeOverlay(this.terminalDialog.id);
      this.terminalDialog = null;
      this.focusAttempts = 3;
      this.handle.focus();
      cx.notify();
      return;
    }
    if (this.choosingSpace) { this.spacePickerKey(e, cx); return; }
    if (this.choosingAgent) { this.pickerKey(e, cx); return; }
    if (this.stashUI) { this.stashKeyInput(e, cx); return; }
    if (!controls.has(e.key)) return;
    cx.stop_propagation();
    this.inputPane = focused()?.pane;
    this.message = "";
    if (/^[1-9]$/.test(e.key)) {
      if (!e.is_held) {
        if (!this.stash) this.loadStash();
        this.saveStash({ ...this.stash, activeHotbar: Number(e.key) - 1 });
        cx.notify();
      }
      return;
    }
    if (e.key === "i") {
      if (!e.is_held) { this.openStashUI(null); cx.notify(); }
      return;
    }
    if (e.key === "t") {
      if (!e.is_held) { this.dayStart -= DAY_MS / 8; this.saveWorldState?.(Date.now()); cx.notify(); }
      return;
    }
    if (e.key === "e" || e.key === "enter") {
      if (!e.is_held) {
        const target = this.near();
        if (target) this.activate(target, cx);
      }
      return;
    }
    if (["f", "z", "j"].includes(e.key)) {
      if (!e.is_held) {
        if (e.key === "f") {
          if (this.fishing && this.fishingUse(cx)) return;
          if (this.sittingChair) { this.sittingChair = null; this.saveWorldState?.(Date.now()); cx.notify(); return; }
          const target = this.near(true);
          if (target) { this.activate(target, cx); return; }
          if (this.fishingUse?.(cx)) return;
        }
        this.trySwing(cx);
      }
      return;
    }
    if (this.sittingChair && ["left", "right", "a", "d", "up", "w", "space", "down", "s", "x", "shift"].includes(e.key)) {
      this.sittingChair = null;
    }
    this.keys.add(e.key);
    if (!e.is_held && ["x", "shift"].includes(e.key) && this.dashes > 0 && !this.dashTicks) {
      let [dx,dy] = this.direction();
      if (!dx && !dy) dx = this.facing;
      const length = Math.hypot(dx,dy);
      this.dashX = dx / length * 9; this.dashY = dy / length * 9;
      this.dashTicks = 7; this.dashes--; this.ground = false;
      if (dx) this.facing = Math.sign(dx);
    }
    if (!e.is_held && ["up", "w", "space"].includes(e.key) && this.jumps > 0) {
      this.jumps--; this.dashTicks = 0;
      this.vy = -8.6; this.ground = false;
    }
    if (!e.is_held && ["down", "s"].includes(e.key) && this.ground && this.y < FLOOR && !this.dashTicks) {
      this.y += 1; this.ground = false;
    }
    if (!this.running) { this.running = true; this.tick(cx); }
  },

  trySwing(cx) {
    if (this.swingTicks > 0) return;
    if (!this.stash) this.loadStash?.();
    const active = this.stash?.hotbar?.[this.stash.activeHotbar]?.itemId;
    const eq = this.stash?.equipment;
    const kind = active === "gear.hutao-spear" ? "spear"
      : active === "gear.summit-blade" ? "swing"
      : active === "gear.mason-pick" ? "pick"
      : eq?.weapon?.itemId === "gear.hutao-spear" ? "spear"
      : eq?.weapon?.itemId === "gear.summit-blade" ? "swing"
      : eq?.tool?.itemId === "gear.mason-pick" ? "pick" : null;
    if (!kind) return;
    const now = Date.now();
    if (kind === "spear") {
      this.spearCombo = now - (this.lastSpearAt ?? -Infinity) <= 900 ? (this.spearCombo ?? 0) % 3 + 1 : 1;
      this.lastSpearAt = now;
      this.swingKind = this.spearCombo === 1 ? "spear" : `spear-${this.spearCombo}`;
    } else {
      this.lastSpearAt = undefined;
      this.swingKind = kind;
    }
    this.swingTicks = 8;
    this.swingDir = this.facing;
    this.hitCreatures?.(this.swingDir, this.x, this.y, now);
    this.hitBirds?.(this.swingDir, this.x, this.y, now);
    if (!this.running) { this.running = true; this.tick(cx); }
  },

  tick(cx) {
    if (this.terminalDialog || this.changesDialog) { this.keys.clear(); this.running = false; return; }
    if ((!this.isLayout && focused()?.pane !== this.inputPane) || !this.handle.is_focused() || window()?.visible === false) this.keys.clear();
    const [dx, dy] = this.direction();
    const dashing = this.dashTicks > 0;
    const inPondX = Boolean(POND && this.x >= POND.x && this.x <= POND.x2);
    const inWater = Boolean(inPondX && this.y > POND.y + 1);
    if (dashing) {
      this.trail.unshift({ x: this.x, y: this.y });
      this.trail.length = Math.min(4, this.trail.length);
      this.dashTicks--;
      this.vy = this.dashY;
    } else if (inWater) {
      this.trail.pop();
      this.vy = Math.min(1.6, this.vy + 0.14);
      if (dy < 0) this.vy = Math.max(-3.2, this.vy - 0.55);
      if (dx) this.facing = Math.sign(dx);
      this.jumps = 2; this.dashes = 2;
    } else {
      this.trail.pop();
      this.vy += 0.62;
      if (dx) this.facing = Math.sign(dx);
    }
    const moveSpeed = inWater ? 1.6 : 2.7;
    let nextX = Math.max(8, Math.min(WORLD_W - 8, this.x + (dashing ? this.dashX : dx * moveSpeed)));
    if (POND && this.y > POND.y + 1) {
      const minBankX = this.y > POND.shallowBottom + 1 ? POND.stepX + 4 : POND.x + 4;
      nextX = Math.max(minBankX, Math.min(POND.x2 - 4, nextX));
    }
    this.x = nextX;
    const oldY = this.y;
    this.y = Math.max(24, this.y + this.vy);
    if (this.y === 24 && this.vy < 0) { this.vy = 0; this.dashTicks = 0; }
    this.ground = false;
    if (this.vy >= 0) {
      const surface = platforms.filter(([a,b,y]) => this.x >= a && this.x <= b && oldY <= y && this.y >= y)
        .sort((a,b) => a[2] - b[2])[0];
      if (surface) {
        this.y = surface[2]; this.vy = 0; this.ground = true;
        if (this.dashY > 0) this.dashTicks = 0;
        if (!this.dashTicks) { this.jumps = 2; this.dashes = 2; }
      }
    }
    const pondBottom = POND?.bottomAt(this.x);
    if (POND && this.x >= POND.x && this.x <= POND.x2 && this.y >= pondBottom) {
      this.y = pondBottom; this.vy = 0; this.ground = true;
      if (this.dashY > 0) this.dashTicks = 0;
      if (!this.dashTicks) { this.jumps = 2; this.dashes = 2; }
    }
    if (dashing && !this.dashTicks && !this.ground) this.vy = 0;
    if (this.swingTicks > 0) this.swingTicks--;
    const pose = dashing ? "dash" : !this.ground ? (this.vy < 0 ? "jump" : "fall") : dx ? "run" : "idle";
    this.frame = pose === this.pose ? this.frame + 1 : 0;
    this.pose = pose;
    const movingCamera = this.updateCamera(cx);
    const movingDoors = this.updateDoors();
    const now = Date.now();
    const nowInWater = Boolean(POND && this.x >= POND.x && this.x <= POND.x2 && this.y > POND.y + 1);
    if (nowInWater !== Boolean(this.wasInWater)) this.spawnWaterSplash?.(this.x, POND.y, now);
    this.wasInWater = nowInWater;
    if (nowInWater && now >= (this.nextBubbleAt ?? 0)) {
      this.spawnWaterBubble?.(this.x, this.y, now);
      this.nextBubbleAt = now + (dx || dy ? 180 : 420);
    }
    this.updateWaterParticles?.(now);
    this.updateCreatures?.(now);
    this.updateAgentNpcs?.(now);
    this.updateFishing?.(now);
    this.saveWorldState?.(now);
    cx.notify();
    if (this.ground && !dx && !this.dashTicks && !this.trail.length && this.pose === "idle" && !movingCamera && !movingDoors && !(this.swingTicks > 0) && !(this.creaturePuffs?.length > 0) && !(this.waterParticles?.length > 0)) this.running = false;
    else cx.timer.after(30, cx => this.tick(cx));
  }
};
