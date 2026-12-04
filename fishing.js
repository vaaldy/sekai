import { div } from "gpui-kit";
import { FISH_SPECIES } from "./world-data.js";
import { POND } from "./world.js";

export const FISHING_RANGE = 132;
const WAVE_MS = 675;
const BITE_MS = 850;
const REWARD_MS = 2400;
const clamp = n => Math.max(0, Math.min(1, n));

export function chooseFish(rng = Math.random) {
  let pick = rng() * FISH_SPECIES.reduce((sum, fish) => sum + fish.weight, 0);
  for (const fish of FISH_SPECIES) {
    pick -= fish.weight;
    if (pick <= 0) return fish;
  }
  return FISH_SPECIES.at(-1);
}

export function createCast(x, now, rng = Math.random) {
  const fish = chooseFish(rng);
  const firstWaveAt = now + 3750 + rng() * 41250;
  const fakeWaves = [];
  for (let at = now + 3750 + rng() * 2625; at + WAVE_MS + 1500 < firstWaveAt; at += 3750 + rng() * 6750) fakeWaves.push(at);
  const biteAt = firstWaveAt + fish.waves * WAVE_MS;
  return { x, fish, phase: "wait", firstWaveAt, fakeWaves, biteAt, biteUntil: biteAt + BITE_MS, tension: 0.5, progress: 0, strain: 0, lastTick: now };
}

export function tensionBand(cast, now) {
  const center = 0.5 + 0.19 * Math.sin((now - cast.hookedAt) / 1000 * cast.fish.speed);
  return { lower: center - cast.fish.band / 2, upper: center + cast.fish.band / 2 };
}

// The cast, fish choice and timing are transient. Only a completed catch is saved.
export function advanceCast(cast, now, distance, held) {
  if (distance > FISHING_RANGE) return "too-far";
  if (cast.phase !== "reel") {
    if (now > cast.biteUntil) return "escaped";
    if (now >= cast.biteAt) cast.phase = "bite";
    return null;
  }
  const dt = Math.max(0, Math.min(0.2, (now - cast.lastTick) / 1000));
  cast.lastTick = now;
  cast.tension = clamp(cast.tension + dt * (held ? 0.58 : -0.45));
  const { lower, upper } = tensionBand(cast, now);
  const inBand = cast.tension >= lower && cast.tension <= upper;
  cast.progress = clamp(cast.progress + dt * (inBand ? 0.30 : -0.10));
  cast.strain = clamp(cast.strain + dt * (cast.tension >= 0.96 ? 1 : -0.8));
  if (cast.strain >= 1) return "escaped";
  if (cast.progress >= 1) return "caught";
  return null;
}

export const fishingMethods = {
  fishingUse(cx) {
    if (this.fishing && this.fishing.worldId !== this.worldId) this.fishing = null;
    const now = Date.now();
    if (this.fishReward?.worldId === this.worldId && now - this.fishReward.startedAt < REWARD_MS) {
      this.message = `Caught ${FISH_SPECIES.find(f => f.id === this.fishReward.id)?.name ?? "fish"}!`;
      cx.notify();
      return true;
    }
    if (this.fishing) {
      this.updateFishing(now);
      const cast = this.fishing;
      if (!cast) { cx.notify(); return true; }
      if (cast.phase === "wait") {
        this.fishing = null;
        this.message = "Too early! The fish swam away.";
      } else if (cast.phase === "bite") {
        cast.phase = "reel";
        cast.hookedAt = cast.lastTick = now;
        this.keys.add("f");
      } else this.keys.add("f");
      cx.notify();
      return true;
    }
    if (!this.stash) this.loadStash();
    const rodSelected = this.stash.hotbar[this.stash.activeHotbar]?.itemId === "gear.fishing-rod";
    const rodEquipped = this.stash.equipment.tool?.itemId === "gear.fishing-rod";
    if (!rodSelected && !rodEquipped) return false;
    const x = POND ? Math.max(POND.x + 5, Math.min(POND.x2 - 5, this.x + this.facing * 48)) : null;
    if (x === null || this.y > POND.y + 1 || Math.hypot(this.x - x, this.y - POND.y) > 90) {
      if (!rodSelected) return false;
      this.message = "Cast near the pond from above the water.";
      cx.notify();
      return true;
    }
    this.fishing = { ...createCast(x, now), worldId: this.worldId };
    this.message = "";
    cx.notify();
    return true;
  },

  updateFishing(now) {
    if (this.fishReward && (this.fishReward.worldId !== this.worldId || now - this.fishReward.startedAt >= REWARD_MS)) this.fishReward = null;
    const cast = this.fishing;
    if (!cast) return;
    if (!POND || cast.worldId !== this.worldId) { this.fishing = null; return; }
    const result = advanceCast(cast, now, Math.hypot(this.x - cast.x, this.y - POND.y), this.keys.has("f") && this.handle.is_focused());
    if (!result) return;
    this.fishing = null;
    this.keys.delete("f");
    if (result === "caught") {
      if (this.receiveFish(cast.fish.id)) {
        this.fishReward = { id: cast.fish.id, startedAt: now, worldId: this.worldId };
        this.message = `Caught ${cast.fish.name}!`;
      } else this.message = "Pack full — the fish escaped.";
    } else this.message = result === "too-far" ? "Too far from the bobber." : "The fish escaped.";
  },

  renderFishingWorld(scene, now) {
    const cast = this.fishing;
    if (!cast || !POND) return [];
    const dip = cast.phase === "bite" ? 4 : cast.phase === "reel" ? 1 : Math.sin(now / 300) * 0.7;
    const bx = cast.x, by = POND.y + dip;
    const direction = bx >= this.x ? 1 : -1;
    const handX = this.x + direction * 5, handY = this.y - 11;
    const sx = handX + direction * 11, sy = handY - 9;
    const pieces = Array.from({ length: 12 }, (_, i) =>
      scene(handX + direction*i, handY - Math.round(i*9/11), 1, 1).bg(i < 3 ? "#765044" : "#c5a373"));
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - sx, by - sy) / 2));
    pieces.push(...Array.from({ length: steps }, (_, i) => {
      const t = i / steps;
      return scene(sx + (bx - sx) * t, sy + (by - sy) * t + Math.sin(t * Math.PI) * 5, 1, 1).bg("#ded8ae").opacity(0.85);
    }));
    pieces.push(scene(bx - 2, by - 3, 4, 3).bg("#fff2d0"), scene(bx - 2, by, 4, 3).bg("#e15b51"));
    const fakeAt = cast.fakeWaves?.find(at => now >= at && now < at + WAVE_MS);
    if (cast.phase === "wait" && (now >= cast.firstWaveAt || fakeAt !== undefined)) {
      const fake = now < cast.firstWaveAt;
      const fraction = clamp((now - (fake ? fakeAt : cast.firstWaveAt)) / (fake ? WAVE_MS : cast.biteAt - cast.firstWaveAt));
      const direction = bx < (POND.x + POND.x2) / 2 ? 1 : -1;
      const offset = (1 - fraction) * 28 + (fake ? 8 : 0);
      for (let i = 0; i < 4; i++) {
        const x = bx + direction * (offset + i*4), y = POND.y - 3 - (i % 2)*2;
        pieces.push(scene(x,y,3,3).bg("#568d9c"), scene(x+0.5,y,2,1).bg("#e9fff6"), scene(x-1,y+3,5,1).bg("#b7ebe4").opacity(0.9));
      }
    }
    if (cast.phase === "bite") pieces.push(scene(bx - 6, POND.y, 13, 2).bg("#e9fff6"), scene(bx - 9, POND.y + 3, 19, 1).bg("#a9ddd9"));
    return pieces;
  },

  renderFishingReward(sprite, now, scene, scale) {
    const reward = this.fishReward;
    if (!reward || reward.worldId !== this.worldId) return [];
    const age = now - reward.startedAt;
    if (age >= REWARD_MS) return [];
    const rise = clamp(age / 700);
    const fade = clamp((REWARD_MS - age) / 700);
    const x = this.x + 9 + rise * 3, y = this.y - 24 - rise * 21;
    const parts = [sprite(`item.fish.${reward.id}`, x, y, 12, 12).opacity(fade)];
    if (scene) parts.push(scene(x-12,y-7,36,7).bg("#26191b").border(scale*0.5).border_color("#9c7154").flex().items_center().justify_center().text_size(3.3*scale).text_color("#fff0c2").opacity(fade).child(FISH_SPECIES.find(f => f.id === reward.id)?.name ?? "Fish"));
    return parts;
  },

  renderFishingHUD(scene, scale, now) {
    const cast = this.fishing;
    if (!cast) return null;
    const reeling = cast.phase === "reel";
    const w = reeling ? 54 : 42, h = reeling ? 14 : 8;
    const p = scene(this.x - w/2, this.y - 30 - h, w, h).bg("#26191b").border(scale * 0.5).border_color("#9c7154").p(scale).flex().flex_col().gap(0.5*scale).text_size(3.3 * scale).text_color("#f4ead8");
    if (!reeling) return p.child(div().font_bold().text_color(cast.phase === "bite" ? "#f5d27a" : "#d7c4ad").child(cast.phase === "bite" ? "F · HOOK!" : "Watch bubbles"));
    const { lower, upper } = tensionBand(cast, now);
    const barW = 51 * scale;
    return p.child(div().child("Hold / release F"))
      .child(div().relative().w(barW).h(4 * scale).bg("#180e14")
        .child(div().absolute().left(lower * barW).w((upper - lower) * barW).h_full().bg("#508d76"))
        .child(div().absolute().left(cast.tension * (barW - scale)).w(scale).h_full().bg("#f5d27a")))
      .child(div().relative().w(barW).h(2 * scale).bg("#180e14").child(div().absolute().left(0).top(0).w(cast.progress * barW).h_full().bg("#62b9b4")));
  },
};
