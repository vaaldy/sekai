import { div, image } from "gpui-kit";
import { focused, layout, openOverlay, run, setShared, settings, spaces } from "herdr";

import { sekaiAssetCatalog, sekaiAssetPath, sekaiFrames, sekaiWorldDefinition, validateSekaiWorld, WEST_EXTENSION } from "./world-data.js";
import { npcLabelFor } from "./npcs.js";

const definition = validateSekaiWorld(sekaiWorldDefinition);
export const W = definition.viewport[0];
export const H = definition.viewport[1];
export const WORLD_W = definition.size[0];
export const WORLD_H = definition.size[1];
export const FLOOR = definition.floor;
export const DAY_MS = 180000;
const terrain = definition.objects.filter(o=>o.kind==="platform");
const pondObj = terrain.find(o => o.id === "pond");
const pondScale = (pondObj?.w ?? 130) / 130;
const POND_BANDS = [
  [1, 10, 110, "#416f83", 0.30],
  [5, 11, 109, "#416f83", 0.30],
  [8, 14, 105, "#416f83", 0.32],
  [10, 16, 102, "#355d72", 0.34],
  [12, 56, 61, "#2b5166", 0.36],
  [15, 59, 57, "#2b5166", 0.38],
  [18, 61, 54, "#224154", 0.40],
  [21, 64, 48, "#224154", 0.42],
];
export const POND = pondObj ? {
  x: pondObj.x + 10*pondScale,
  x2: pondObj.x + pondObj.w - 10*pondScale,
  y: pondObj.y + 1,
  w: pondObj.w - 20*pondScale,
  stepX: pondObj.x + 56*pondScale,
  shallowBottom: pondObj.y + 11,
  deepBottom: pondObj.y + 23,
  bottomAt: x => {
    const lx = (x - pondObj.x) / pondScale;
    if (lx < 18) return pondObj.y + Math.round(3 + 8 * Math.sin(((lx - 9) / 9) * Math.PI / 2));
    if (lx < 54) return pondObj.y + 11;
    if (lx < 66) return pondObj.y + Math.round(11 + 12 * (0.5 - 0.5 * Math.cos(((lx - 53) / 13) * Math.PI)));
    if (lx < 112) return pondObj.y + 23;
    return pondObj.y + Math.round(3 + 17 * Math.sin(((120 - lx) / 8) * Math.PI / 2));
  },
} : null;
const decorations = definition.objects.filter(o=>o.kind==="decoration");
const doors = decorations.filter(o=>o.frames);
export const platforms = terrain.flatMap(o => o.id === "pond"
  ? [[o.x, o.x + 10*pondScale, o.y], [o.x + o.w - 10*pondScale, o.x + o.w, o.y]]
  : [[o.x, o.x + o.w, o.y]]);
const gates = definition.objects.filter(o=>o.kind==="portal").map(o=>({...o,x:o.x+o.w/2,y:o.y+o.h}));
const skyline = [[-35,210],[20,170],[66,156],[95,130],[111,137],[158,160],[187,145],[224,111],[253,101],[290,49],[326,18],[339,40],[353,50],[381,90],[399,96],[422,141],[468,157],[490,126],[516,104],[526,119],[546,131],[569,155],[610,171],[670,216]];
function skyHeight(x) {
  const i = skyline.findIndex(([right]) => right >= x);
  const [a,ay] = skyline[i-1], [b,by] = skyline[i];
  return 34 + (ay + (by-ay)*(x-a)/(b-a))*174/208;
}
const twinkles = Array.from({length: 116}, (_,i) => {
  const x = (19 + i*137) % 640, size = i%4===0 ? 5 : i%3===0 ? 3 : 2;
  const ceiling = Math.min(...Array.from({length:size+1},(_,j)=>skyHeight(x+j)));
  const y = 8 + (i*53)%Math.max(1,Math.floor(ceiling-size-11));
  return { x, y, period: 1250 + (i*719)%3100, size, color: "#e5eaff" };
}).concat([90,250,410,570].map((x,i) => ({ x, y: 211+i%2*10, period: 2100+i*530, size: 3, color: "#ffe4a9" })));

function skyState(phase) {
  const p = ((phase % 1) + 1) % 1;
  const sunAlt = -Math.cos(p * 2 * Math.PI);
  const daylight = Math.max(0, Math.min(1, (sunAlt + 0.25) / 0.5));
  const twilight = Math.max(0, 1 - Math.abs(sunAlt) / 0.35);
  const label = p < 0.2 || p >= 0.85 ? "NIGHT" : p < 0.35 ? "DAWN" : p < 0.7 ? "DAY" : "DUSK";
  const dayT = Math.max(0, Math.min(1, (p - 0.22) / 0.56));
  const sunX = 80 + dayT * 480;
  const sunY = 92 - Math.sin(dayT * Math.PI) * 68;
  return { daylight, twilight, night: 1 - daylight, label, sunX, sunY, sunVisible: p > 0.21 && p < 0.79 };
}

const flocks = {
  DAWN:  { kind: "dawn",  dir:  1, speed: 14, flapMs: 260, bob: 3,   birds: [[110, 56, 0], [134, 66, 1.3], [360, 48, 2.7]] },
  DAY:   { kind: "day",   dir:  1, speed: 19, flapMs: 220, bob: 5,   birds: [[80, 44, 0], [270, 62, 1.8], [460, 40, 3.4]] },
  DUSK:  { kind: "dusk",  dir: -1, speed: 12, flapMs: 360, bob: 2,   birds: [[220, 52, 0], [238, 45, 0.5], [240, 60, 1.0]] },
  NIGHT: { kind: "night", dir: -1, speed:  9, flapMs: 440, bob: 2.5, birds: [[390, 46, 0]] },
};
const BIRD_RESPAWN_MS = 25000;

function computeSkyBirds(sky, now, bgWidth, killedBirds) {
  const flock = flocks[sky.label];
  const span = bgWidth + 40;
  return flock.birds.map(([x0, y0, ph], i) => {
    const id = `${flock.kind}-${i}`;
    if (killedBirds?.[id] > now) return null;
    const x = (((x0 + flock.dir * (now / 1000) * flock.speed) % span) + span) % span - 20;
    const y = y0 + Math.sin(now / 700 + ph) * flock.bob;
    const frame = Math.floor(now / flock.flapMs + ph) % 2;
    return { id, x, y, asset: `wildlife.bird.${flock.kind}.${frame}` };
  }).filter(Boolean);
}

function find(node, id) {
  if (!node || typeof node !== "object") return undefined;
  if (node.id === id) return node;
  for (const child of Object.values(node)) {
    const match = find(child, id);
    if (match) return match;
  }
}

export const world = {
  near(secondary = false) {
    const portal = gates.find(g => (g.action === "fireplace") === secondary && Math.abs(g.x - this.x) <= 14 && Math.abs(g.y - this.y) <= 5) ?? null;
    const other = secondary ? this.nearChair?.() : this.nearAgentNpc?.();
    const candidates = [portal, other].filter(Boolean);
    if (!candidates.length) return null;
    return candidates.sort((a, b) => Math.abs((a.seatX ?? a.x) - this.x) - Math.abs((b.seatX ?? b.x) - this.x))[0];
  },

  activate(gate, cx) {
    this.keys.clear();
    if (gate?.kind === "chair") {
      this.sittingChair = gate.id;
      this.x = gate.seatX;
      this.y = gate.seatY;
      this.vy = 0;
      this.facing = gate.facing;
      this.pose = "idle";
      this.ground = true;
      this.dashTicks = 0;
      this.saveWorldState?.(Date.now(), true);
      cx.notify();
      return;
    }
    if (gate?.agent) {
      this.showAgent(gate.agent, cx);
      return;
    }
    if (gate.action === "spaces") {
      this.choosingSpace = true;
      this.spaceIndex = Math.max(0, spaces().findIndex(s => s.active));
    } else if (gate.action === "tabs") {
      this.choosingAgent = !this.choosingAgent; this.agentIndex = 0;
    } else if (gate.action === "chest") {
      if (this.stashUI?.chestId === gate.id) this.closeStashUI();
      else this.openStashUI(gate.id, gate.title);
    } else if (gate.action === "fireplace") {
      this.fireplaceOn = this.fireplaceOn === false;
      this.saveWorldState?.(Date.now(), true);
    } else if (gate.action === "command") {
      this.openCommandCenter(cx);
    } else if (gate.action === "changes" && !this.isLayout && this.lastAgentTerminal) {
      this.bindIdentity(focused(), true);
      if (!this.pane || focused()?.pane !== this.pane) return;
      this.openChanges();
    } else {
      const root = layout(), panel = find(root, "panel"), body = find(root, "panel-body");
      if (panel && body && find(body, gate.action)) {
        if (!panel.hidden && body.active === gate.action) run("layout.hide", { id: "panel" });
        else {
          run("layout.select", { stack: "panel-body", child: gate.action });
          run("layout.show", { id: "panel" });
        }
      } else run("mod.open", { name: gate.action });
    }
    cx.notify();
  },

  spacePickerKey(e, cx) {
    if (e.modifiers?.control || e.modifiers?.alt || e.modifiers?.platform) return;
    const list = spaces();
    if (["escape", "q", "e", "enter", "up", "down", "w", "s", "n"].includes(e.key) || /^[1-9]$/.test(e.key)) {
      cx.stop_propagation();
      if (e.key === "escape" || e.key === "q") this.choosingSpace = false;
      else if (e.key === "n" && !e.is_held) this.selectWorkspace(cx);
      else if (/^[1-9]$/.test(e.key) && !e.is_held) {
        const s = list[Number(e.key) - 1];
        if (s) this.selectWorkspace(cx, s);
      } else if (["e", "enter"].includes(e.key) && !e.is_held && list.length) {
        const s = list[Math.min(this.spaceIndex ?? 0, list.length - 1)];
        if (s) this.selectWorkspace(cx, s);
      } else if (["up", "w", "down", "s"].includes(e.key) && list.length) {
        this.spaceIndex = ((this.spaceIndex ?? 0) + list.length + (["up", "w"].includes(e.key) ? -1 : 1)) % list.length;
      }
      cx.notify();
    }
  },

  openChanges() {
    const origin = { instanceId: this.instanceId, pane: this.pane, tab: this.tabId, worldId: this.worldId, session: `${this.instanceId}-${Date.now()}-${Math.random()}`, terminal: this.lastAgentTerminal };
    const id = openOverlay({ mod: "sekai-changes", kind: "dialog", width: 0.78, height: 0.8, props: { terminal: this.lastAgentTerminal, origin } });
    this.changesDialog = { ...origin, id };
    setShared("sekai.changesOverlay", this.changesDialog);
  },

  hitBirds(swingDir, px, py, now = Date.now()) {
    const [bgWidth, bgHeight] = sekaiAssetCatalog[definition.background.asset].size;
    const [parallaxX, parallaxY] = definition.background.parallax;
    const z = this.camera?.zoom ?? 1;
    const cameraX = this.camera?.x ?? Math.max(0, Math.min(WORLD_W - W, px - W / 2));
    const cameraY = this.camera?.y ?? Math.max(0, Math.min(WORLD_H - H, py - H * 0.73));
    const bgX = Math.max(0, Math.min(bgWidth - W / z, cameraX * parallaxX));
    const bgY = Math.max(0, Math.min(bgHeight - H / z, cameraY * parallaxY));
    const sky = skyState(((now - (this.dayStart ?? now)) % DAY_MS) / DAY_MS);
    const dir = swingDir < 0 ? -1 : 1;
    let killed = 0;
    this.killedBirds ??= {};
    for (const b of computeSkyBirds(sky, now, bgWidth, this.killedBirds)) {
      const worldX = b.x - bgX + cameraX + 7;
      const worldY = b.y - bgY + cameraY + 5;
      const dx = (worldX - px) * dir;
      const dy = Math.abs(worldY - (py - 12));
      if (dx >= -8 && dx <= 28 && dy <= 20) {
        this.killedBirds[b.id] = now + BIRD_RESPAWN_MS;
        this.creaturePuffs ??= [];
        this.creaturePuffs.push({ x: worldX, y: worldY, startedAt: now, duration: 420 });
        killed++;
      }
    }
    return killed;
  },

  spawnWaterSplash(x, y, now = Date.now()) {
    this.waterParticles ??= [];
    for (let i = 0; i < 7; i++) {
      const spread = (i - 3) * 0.45 + (Math.random() - 0.5) * 0.4;
      this.waterParticles.push({
        kind: "splash",
        x: x + spread * 2,
        y: y - 1,
        vx: spread,
        vy: -1.6 - Math.random() * 1.6,
        size: i % 2 === 0 ? 2 : 1.5,
        color: i % 3 === 0 ? "#ffffff" : i % 2 === 0 ? "#b8f4ff" : "#6fd0f0",
        startedAt: now,
        duration: 360 + Math.random() * 160,
      });
    }
  },

  spawnWaterBubble(x, y, now = Date.now()) {
    this.waterParticles ??= [];
    this.waterParticles.push({
      kind: "bubble",
      x: x + (Math.random() - 0.5) * 6,
      y: y - 14 - Math.random() * 4,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.65 - Math.random() * 0.45,
      size: Math.random() < 0.45 ? 2.5 : 1.8,
      color: Math.random() < 0.5 ? "#e8fbff" : "#9ce8ff",
      startedAt: now,
      duration: 650 + Math.random() * 350,
    });
  },

  updateWaterParticles(now = Date.now()) {
    if (!this.waterParticles?.length) return;
    const dtMs = Math.max(0, Math.min(200, now - (this.lastWaterTick ?? now)));
    this.lastWaterTick = now;
    const step = dtMs / 30;
    const active = [];
    for (const p of this.waterParticles) {
      if (now - p.startedAt >= p.duration) continue;
      if (p.kind === "splash") p.vy += 0.22 * step;
      else p.x += Math.sin(now / 140 + p.startedAt) * 0.12 * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      if (p.kind === "bubble" && POND && p.y <= POND.y) continue;
      active.push(p);
    }
    this.waterParticles = active;
  },

  updateDoors() {
    this.doorState ??= {};
    let moving = false;
    for (const d of doors) {
      const open = Math.abs(d.x + d.w / 2 - this.x) <= 22 && this.y >= d.y && this.y <= d.y + d.h + 6;
      const target = open ? 0 : d.frames.length - 1;
      const cur = this.doorState[d.id] ?? d.frames.length - 1;
      if (cur !== target) {
        this.doorState[d.id] = cur < target ? Math.min(target, cur + 0.5) : Math.max(target, cur - 0.5);
        moving = true;
      }
    }
    return moving;
  },

  viewportSize() {
    const scale = Math.max(this.size.width / WORLD_W, this.size.height / WORLD_H, Math.min(this.size.width / W, this.size.height / H));
    return { scale, viewW: this.size.width / scale, viewH: this.size.height / scale };
  },

  // Call once per movement tick, including idle ticks during the transition.
  // Initialize camera to null; this method never schedules timers or activates gates.
  updateCamera(cx) {
    const { viewW, viewH } = this.viewportSize();
    const v = definition.vista;
    const margin = this.vistaActive ? 5 : 0;
    const reveal = this.x >= v.x-margin && this.x <= v.x+v.w+margin && Math.abs(this.y-v.y) <= v.tolerance+margin && (this.vistaActive || this.ground);
    const zoom = reveal ? v.zoom : 1;
    const targetX = Math.max(0, Math.min(WORLD_W-viewW/zoom, (reveal ? v.target[0] : this.x)-viewW/(2*zoom)));
    const targetY = Math.max(0, Math.min(WORLD_H-viewH/zoom, (reveal ? v.target[1] : this.y)-viewH*0.73/zoom));
    const target = { x:targetX, y:targetY, zoom };
    if (this.camera && reveal !== Boolean(this.vistaActive)) this.cameraTransitioning = true;
    this.vistaActive = reveal;
    if (!this.camera || !this.cameraTransitioning) { this.camera = target; return false; }
    for (const key of ["x","y","zoom"]) {
      const delta = target[key]-this.camera[key];
      const tolerance = key === "zoom" ? .0005 : .05;
      this.camera[key] = Math.abs(delta) <= tolerance ? target[key] : this.camera[key]+delta*.12;
    }
    this.cameraTransitioning = ["x","y","zoom"].some(key=>this.camera[key]!==target[key]);
    return this.cameraTransitioning;
  },

  renderWorld() {
    const { scale, viewW, viewH } = this.viewportSize();
    const uiZoom = settings().zoom;
    const snap = n => Math.round(n*uiZoom)/uiZoom;
    const place = (x,y,w,h) => {
      const left=snap(x*scale), top=snap(y*scale);
      return div().absolute().left(left).top(top).w(snap((x+w)*scale)-left).h(snap((y+h)*scale)-top);
    };
    const cameraX = this.camera?.x ?? Math.max(0, Math.min(WORLD_W-viewW, this.x-viewW/2));
    const cameraY = this.camera?.y ?? Math.max(0, Math.min(WORLD_H-viewH, this.y-viewH*0.73));
    const z = this.camera?.zoom ?? 1;
    const worldPlace = (x,y,w,h) => place(x*z,y*z,w*z,h*z);
    const [bgWidth,bgHeight] = sekaiAssetCatalog[definition.background.asset].size;
    const [parallaxX,parallaxY] = definition.background.parallax;
    const bgScale = Math.max(1, (viewH / z) / bgHeight);
    const bgDrawW = bgWidth * bgScale, bgDrawH = bgHeight * bgScale;
    const bgX = Math.max(0,Math.min(bgDrawW-viewW/z,cameraX*parallaxX));
    const bgY = Math.max(0,Math.min(bgDrawH-viewH/z,cameraY*parallaxY));
    const unit = scale*z;
    const scene = (x,y,w,h) => worldPlace(x-cameraX,y-cameraY,w,h);
    const plaque = (content, s = scale, teal = false) => div().relative().overflow_hidden().bg(teal ? "#182e33" : "#2c1d1e").border(0.5*s).border_color(teal ? "#11262b" : "#201417")
      .child(div().absolute().inset_0().opacity(0.55).child(image(sekaiAssetPath("terrain.dirt-ground")).size_full()))
      .child(div().absolute().inset_0().bg(teal ? "#153b40" : "#221518").opacity(0.58))
      .child(div().relative().flex().items_center().gap(s).px(2*s).py(0.5*s).border(0.5*s).border_color(teal ? "#62b9b4" : "#9c7154")
        .child(content));
    // Clip out GPUI's 0.5px SDF quad border & linear atlas bleed using 1-logical-px padded sprites.
    const clippedSprite = (assetId, pxX, pxY, w, h) => {
      const left = snap(pxX*unit), top = snap(pxY*unit);
      const boxW = snap((pxX+w)*unit)-left, boxH = snap((pxY+h)*unit)-top;
      return div().absolute().left(left).top(top).w(boxW).h(boxH).overflow_hidden()
        .child(div().absolute().left(-unit).top(-unit).w(boxW+2*unit).h(boxH+2*unit)
          .child(image(sekaiAssetPath(assetId)).size_full()));
    };
    const sprite = (assetId, x, y, w, h) => clippedSprite(assetId, x-cameraX, y-cameraY, w, h);
    const near = this.near();
    const nearSecondary = this.near(true);
    const now = Date.now();
    const sky = skyState(((now - (this.dayStart ?? now)) % DAY_MS) / DAY_MS);
    const skyBirds = computeSkyBirds(sky, now, bgWidth, this.killedBirds)
      .filter(b => b.x >= bgX - 16 && b.x <= bgX + viewW / z + 16 && b.y >= bgY - 12 && b.y <= bgY + viewH / z + 12);
    const cmdWorking = this.findCommandAgent()?.status === "working";
    const current = spaces().find(s => s.active);
    const list = this.choosingAgent ? this.localAgents() : [];
    const pickerWidth = Math.min(viewW * scale, 400);
    const pickerHeight = Math.min(viewH * scale, 1.25 * (96 + Math.min(Math.max(list.length, 1) * 36, 144)));
    const hudLeft = this.isLayout ? 46 : 4;
    return div().id("sekai").size_full().flex().items_center().justify_center().bg("#131a32")
      .font_family("PxPlus IBM VGA 8x16")
      .track_focus(this.handle)
      .on_mouse_down("left", (_e, cx) => { this.handle.focus(); cx.stop_propagation(); cx.notify(); })
      .on_click((_e, cx) => { this.handle.focus(); cx.notify(); })
      .on_key_down((e,cx) => this.key(e,cx))
      .on_key_up((e) => this.keys.delete(e.key))
      .on_modifiers_changed((e, cx) => this.modifiersChanged(e, cx))
      .on_size_change((size,cx) => {
        const zoom = settings().zoom;
        const width=size.width/zoom, height=size.height/zoom;
        if (Math.abs(this.size.width-width)>.01 || Math.abs(this.size.height-height)>.01) { this.size={width,height}; cx.notify(); }
      })
      .child(div().relative().w(viewW*scale).h(viewH*scale).overflow_hidden()
        .child(worldPlace(-bgX-2,-bgY-2,bgDrawW+4,bgDrawH+4).child(image(sekaiAssetPath(definition.background.asset)).size_full()))
        .when(Boolean(definition.background.dayAsset) && sky.daylight > 0.01, el =>
          el.child(worldPlace(-bgX-2,-bgY-2,bgDrawW+4,bgDrawH+4).opacity(sky.daylight).child(image(sekaiAssetPath(definition.background.dayAsset)).size_full())))
        .when(sky.sunVisible && sky.daylight > 0.05 && sky.sunX >= bgX-20 && sky.sunX <= bgX+viewW/z+20, el =>
          el.child(worldPlace(sky.sunX-9-bgX,sky.sunY-9-bgY,18,18).opacity(Math.min(1, sky.daylight*1.2))
            .child(div().absolute().left(2*unit).top(0).w(14*unit).h(18*unit).bg("#fff1a8"))
            .child(div().absolute().left(0).top(2*unit).w(18*unit).h(14*unit).bg("#fff1a8"))
            .child(div().absolute().left(3*unit).top(3*unit).w(12*unit).h(12*unit).bg("#fffbe0"))))
        .when(sky.twilight > 0.02, el => el.child(place(0,0,viewW,viewH).bg("#e87d52").opacity(sky.twilight * 0.26)))
        .when(sky.night > 0.02, el => el.child(div().absolute().inset_0().opacity(sky.night)
          .children(twinkles.filter(s => s.x >= bgX-3 && s.x <= bgX+viewW/z+3 && s.y >= bgY-3 && s.y <= bgY+viewH/z && (s.color !== "#ffe4a9" || (s.x >= bgX+(viewW/z-viewW)/2 && s.x < bgX+(viewW/z+viewW)/2))).map(s =>
            worldPlace(s.x-bgX,s.y-bgY,s.size,s.size).id(`sky-star-${s.x}-${s.y}`)
              .when(s.size>2, el => el.child(div().absolute().left((s.size-1)*unit/2).w(unit).h(s.size*unit).bg(s.color)).child(div().absolute().top((s.size-1)*unit/2).w(s.size*unit).h(unit).bg(s.color)))
              .when(s.size===2, el => el.bg(s.color))
              .loop("opacity", {from:.12,to:1,period:s.period})))))
        .children(skyBirds.map(b => clippedSprite(b.asset, b.x-bgX, b.y-bgY, 14, 10).id(b.id)))
        .child(worldPlace(-bgX,172-bgY,640,78).id("forest-atmosphere").opacity(.55).overflow_hidden()
          .child(div().absolute().w(660*scale*z).h(78*scale*z).loop("left",{from:-20*scale*z,to:0,period:16000})
            .child(image(sekaiAssetPath(definition.atmosphere.mist)).size_full())).loop("opacity",{from:.42,to:.8,period:11000}))
        .children(decorations.map(o=>sprite(o.frames ? o.frames[Math.round(this.doorState?.[o.id] ?? o.frames.length - 1)] : o.asset, o.x, o.y, o.w, o.h)))
        .when(this.fireplaceOn !== false, el => el.children(Array.from({ length: 3 }, (_, i) => {
          const t = ((now / 3600 + i / 3) % 1);
          const size = 3 + t * 3;
          return scene(566 + WEST_EXTENSION + t * 9 + Math.sin(t * 6 + i) * 2 - size / 2, 169 - t * 23, size, size)
            .bg("#c9c5c6").opacity(Math.sin(t * Math.PI) * 0.25);
        })))
        .children(terrain.filter(o=>o.x+o.w >= cameraX && o.x <= cameraX+viewW/z && o.y+o.h >= cameraY && o.y <= cameraY+viewH/z).map(o => {
          if (o.asset === "terrain.dirt-ground" || o.asset === "terrain.dirt-deep" || o.asset === "terrain.pond") {
            const [tileWidth] = sekaiAssetCatalog[o.asset].size;
            const first = Math.max(0, Math.floor((cameraX - o.x) / tileWidth));
            const last = Math.min(Math.ceil(o.w / tileWidth), Math.ceil((cameraX + W / z - o.x) / tileWidth));
            const left = snap((o.x - cameraX) * unit), top = snap((o.y - cameraY) * unit);
            const height = snap((o.y + o.h - cameraY) * unit) - top;
            return scene(o.x, o.y, o.w, o.h).bg("#4c322e").overflow_hidden().children(Array.from({ length: Math.max(0, last - first) }, (_, i) => {
              const a = snap((o.x + (first + i) * tileWidth - cameraX) * unit), b = snap((o.x + (first + i + 1) * tileWidth - cameraX) * unit);
              return div().absolute().left(a - left).top(0).w(b - a).h(height).child(image(sekaiAssetPath(o.asset)).size_full());
            }));
          }
          if (o.asset === "terrain.interior") return scene(o.x,o.y,o.w,o.h).bg("#47323a");
          const timber = o.asset === "terrain.timber";
          if (timber) {
            return scene(o.x,o.y,o.w,o.h).bg("#785044").overflow_hidden()
              .child(div().absolute().left(0).right(0).top(0).h(unit).bg("#d7ac7d"))
              .child(div().absolute().left(0).right(0).top(unit).h(unit).bg("#b88c68"))
              .child(div().absolute().left(0).right(0).bottom(0).h(unit).bg("#44383e"))
              .children(Array.from({ length: Math.ceil(o.w / 16) }, (_, i) =>
                div().absolute().left((i * 16 + 3) * unit).top(2 * unit).w((i % 2 ? 7 : 10) * unit).h(unit).bg(i % 2 ? "#986c55" : "#a5795d")))
              .child(div().absolute().left(0).top(unit).w(unit).h(3 * unit).bg("#604037"))
              .child(div().absolute().left(unit).top(3 * unit).w(unit).h(unit).bg("#604037"))
              .child(div().absolute().right(0).top(unit).w(unit).h(3 * unit).bg("#503632"))
              .child(div().absolute().right(unit).top(3 * unit).w(unit).h(unit).bg("#503632"));
          }
          const row = (y, c) => div().w_full().h(unit).bg(c);
          return scene(o.x,o.y,o.w,o.h).bg("#474760").overflow_hidden().flex().flex_col()
            .child(row(0, "#d0e0eb"))
            .child(row(1, "#8eb9d2"))
            .child(row(2, "#686483"))
            .child(row(3, "#565570"))
            .child(div().w_full().flex_1().bg("#37384f"));
        }))
        .children(decorations.filter(o => o.asset === "terrain.lantern").map(o =>
          sprite("atmosphere.warm-glow", o.x + o.w/2 - 18, o.y + 13 - 18, 36, 36).opacity(0.2 + sky.night * 0.65)))
        .children(gates.filter(g => g.action === "fireplace" && this.fireplaceOn !== false).map(g =>
          sprite("atmosphere.warm-glow", g.x - 24, g.y - 32, 48, 48).opacity((0.3 + sky.night * 0.55) * (0.92 + 0.08*Math.sin(now/180)))))
        .children(gates.filter(g => g.x >= cameraX-30 && g.x <= cameraX+viewW/z+30 && g.y >= cameraY && g.y <= cameraY+viewH/z+25).map(g => g.action === "fireplace"
          ? sprite(this.fireplaceOn === false ? "furniture.fireplace-off" : Math.floor(now / 240) % 2 ? "furniture.fireplace-alt" : g.asset, g.x-g.w/2, g.y-g.h, g.w, g.h)
          : scene(g.x-30,g.y-30,60,30).flex().flex_col().items_center().justify_end()
          .child(plaque(div().text_size(3.8*unit).font_bold().text_color(near===g ? "#fff2a9" : "#dceaff").child(g.title), unit))
          .child(div().relative().w(g.w*unit).h(g.h*unit).overflow_hidden()
            .child(div().absolute().left(-unit).top(-unit).w((g.w+2)*unit).h((g.h+2)*unit).child(image(sekaiAssetPath(g.asset)).size_full()))
            .when(g.action === "command" && cmdWorking, el => el
              .child(div().id("cmd-pulse-a").absolute().left(7*unit).top(6*unit).w(2*unit).h(2*unit).bg("#f5d27a").loop("opacity", { from: 0.1, to: 1, period: 520 }))
              .child(div().id("cmd-pulse-b").absolute().left(11*unit).top(6*unit).w(2*unit).h(2*unit).bg("#e6838d").loop("opacity", { from: 0.1, to: 1, period: 710 }))
              .child(div().id("cmd-pulse-c").absolute().left(9*unit).top(8*unit).w(2*unit).h(2*unit).bg("#b894ff").loop("opacity", { from: 0.1, to: 1, period: 610 }))
              .child(div().id("cmd-pulse-d").absolute().left(7*unit).top(10*unit).w(2*unit).h(2*unit).bg("#67e0d4").loop("opacity", { from: 0.1, to: 1, period: 830 }))
              .child(div().id("cmd-pulse-e").absolute().left(11*unit).top(10*unit).w(2*unit).h(2*unit).bg("#9cf5e8").loop("opacity", { from: 0.1, to: 1, period: 460 }))))))
        .children((this.agentNpcs ?? []).filter(n => n.x >= cameraX - 24 && n.x <= cameraX + viewW/z + 24 && n.y >= cameraY - 24 && n.y <= cameraY + viewH/z + 32).map(n => {
          const label = npcLabelFor(n.agent);
          const statusColor = n.agent?.status === "working" ? "#f5d27a" : n.agent?.status === "idle" ? "#67e0d4" : "#8cabc9";
          return scene(n.x - 30, n.y - 34, 60, 34).flex().flex_col().items_center().justify_end()
            .child(plaque(div().flex().items_center().gap(unit)
              .child(div().w(1.5 * unit).h(1.5 * unit).bg(statusColor))
              .child(div().text_size(3.8 * unit).font_bold().text_color(near === n ? "#fff2a9" : "#dceaff").child(label)), unit, true))
            .child(div().relative().w(16 * unit).h(24 * unit).overflow_hidden()
              .child(div().absolute().left(-unit).top(-unit).w(18 * unit).h(26 * unit)
                .child(image(sekaiAssetPath(`npc.${n.variant}.${n.facing < 0 ? "left" : "right"}.${n.sittingChair ? "sit" : n.frame}`)).size_full())));
        }))
        .children((this.creatures ?? []).filter(c => c.x >= cameraX - 16 && c.x <= cameraX + viewW/z + 16 && c.y >= cameraY - 16 && c.y <= cameraY + viewH/z + 16).map(c =>
          sprite(`wildlife.${c.kind}.${c.facing < 0 ? "left" : "right"}.${c.frame}`, c.x - 6, c.y - 12, 12, 12)))
        .children((this.creaturePuffs ?? []).flatMap(p => {
          const t = Math.max(0, Math.min(1, (now - p.startedAt) / p.duration));
          const fade = Math.max(0, 1 - t);
          return [[-1, -1], [1, -1], [-1.3, 0.2], [1.3, 0.2], [0, -1.5]].map(([ox, oy]) =>
            scene(p.x + ox * (2 + t * 8) - 1.5, p.y + oy * (2 + t * 8) - t * 5 - 1.5, 3, 3).bg("#fff6e8").opacity(fade));
        }))
        .child(sprite("atmosphere.warm-glow", this.x-20, this.y-34, 40, 40).opacity(0.25))
        .children(Array.from({ length: 7 }, (_, i) => {
          const t = (now / 1400 + i / 7) % 1;
          const x = this.x + Math.sin(i * 2.4 + t * 4) * (8 + t * 5);
          const y = this.y - 3 - t * 27;
          const size = i % 3 === 0 ? 2 : 1;
          return scene(x,y,size,size).bg(i % 3 === 0 ? "#d9653d" : "#ffd18a").opacity(Math.sin(t * Math.PI) * 0.65);
        }))
        .children(this.trail.map((p,i) => sprite(`character.hutao.dash.${this.facing < 0 ? "left" : "right"}.0`, p.x-9, p.y-27, 18, 27).opacity(0.45-i*0.1)))
        .child(sprite(`character.hutao.${this.pose}.${this.facing < 0 ? "left" : "right"}.${Math.floor(this.pose === "idle" ? now / 300 : this.frame / 3) % sekaiFrames[this.pose]}`, this.x-9, this.y-27+(this.sittingChair ? 2 : 0), 18, 27))
        .when(this.swingTicks > 0, el => {
          const swingSide = (this.swingDir ?? this.facing) < 0 ? "left" : "right";
          const swingFrame = Math.min(3, Math.floor((8 - this.swingTicks) / 2));
          return el.child(sprite(`fx.${this.swingKind ?? "swing"}.${swingSide}.${swingFrame}`, this.x + (swingSide === "right" ? -4 : -20), this.y - 24, 24, 24));
        })
        .when(Boolean(POND), el => {
          const shimmerX = POND.x + 4 + ((Math.floor(now / 260) * 11) % Math.max(1, POND.w - 18));
          return el
            .children(POND_BANDS.map(([oy, ox, w, color, opacity], i) => {
              const nextY = POND_BANDS[i + 1]?.[0] ?? 24;
              return scene(pondObj.x + ox*pondScale, pondObj.y + oy, w*pondScale, nextY - oy).bg(color).opacity(opacity);
            }))
            .child(scene(POND.x, POND.y, POND.w, 1).bg("#9cc9c4").opacity(0.48))
            .child(scene(shimmerX, POND.y, 12, 1).bg("#e8fbff").opacity(0.65));
        })
        .children((this.waterParticles ?? []).map(p => {
          const t = Math.max(0, Math.min(1, (now - p.startedAt) / p.duration));
          return scene(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size).bg(p.color).opacity(Math.max(0, 1 - t * 0.85));
        }))
        .children(this.renderFishingWorld?.(scene, now) ?? [])
        .when(sky.night > 0.02, el => el.child(place(0,0,viewW,viewH).bg("#0f1838").opacity(sky.night * 0.16)))
        .when(sky.twilight > 0.02, el => el.child(place(0,0,viewW,viewH).bg("#ff8b4a").opacity(sky.twilight * 0.09)))
        .child(place(hudLeft,3,viewW - hudLeft - 4,12).flex().items_center().justify_between().text_size(3.8*scale)
          .child(plaque(div().text_color("#f4ead8").child(current?.name ?? "Mountain")).id("workspace-menu").cursor_pointer()
            .on_click((_e, cx) => { this.activate({ action: "spaces" }, cx); }))
          .child(plaque(div().text_color("#dfd2be").child("← → move  ↑ jump  X dash  E interact  F use  I bag  T time"))))
        .child(this.renderHotbarHUD(place, scale))
        .when(Boolean(near || nearSecondary || this.sittingChair || this.message), el => el.child(place(0,Math.round(viewH*0.78),viewW,14).flex().justify_center().items_center().text_size(3.8*scale)
          .child(plaque(div().font_bold().text_color("#fff0c2")
            .child([near ? (near.agent ? `E · ${npcLabelFor(near.agent)} (${near.agent.status ?? "agent"})` : `E · ${near.title}`) : "", this.sittingChair ? "F / MOVE · STAND UP" : nearSecondary ? `F · ${nearSecondary.title}` : ""].filter(Boolean).join("    ") || this.message)))))
        .children(this.renderFishingReward?.(sprite, now, scene, unit) ?? [])
        .when(Boolean(this.fishing), el => el.child(this.renderFishingHUD(scene, unit, now)))
        .when(Boolean(this.stashUI), el => el.child(this.renderStashModal(viewW*scale, viewH*scale)))
        .when(Boolean(this.choosingSpace), el => {
          const allSpaces = spaces();
          const sw = Math.min(viewW * scale, 380);
          const sh = Math.min(viewH * scale, 1.25 * (96 + Math.min(Math.max(allSpaces.length, 1) * 36, 144)));
          return el.child(div().absolute().left((viewW*scale-sw)/2).top((viewH*scale-sh)/2).w(sw).h(sh)
            .bg("#26191b").border(2).border_color("#9c7154").p(12).flex().flex_col().gap(6).text_size(13).text_color("#f4ead8")
            .font_family("PxPlus IBM VGA 8x16")
            .child(div().font_bold().text_color("#f5d27a").child("WORKSPACES"))
            .child("↑ ↓ SELECT   E / ENTER OPEN   1–9 QUICK OPEN")
            .child(div().flex_1().min_h(0).overflow_y_scrollbar().children(allSpaces.map((s, i) =>
              div().id(`space-${s.id}`).px(8).py(6)
                .bg(i === Math.min(this.spaceIndex ?? 0, allSpaces.length - 1) ? "#644637" : "#352627").border_1().border_color(i === this.spaceIndex ? "#f5d27a" : "#5e4238").cursor_pointer()
                .on_click((_e, cx) => { this.selectWorkspace(cx, s); cx.notify(); })
                .child(`${i < 9 ? `${i+1}  ` : ""}${s.name || s.id}${s.active ? " (active)" : ""}`))))
            .child(div().flex().justify_between()
              .child(div().id("new-space").cursor_pointer().on_click((_e, cx) => { this.selectWorkspace(cx); cx.notify(); }).child("N · NEW SPACE"))
              .child(div().id("close-spaces").cursor_pointer().on_click((_e, cx) => { this.choosingSpace = false; cx.notify(); }).child("ESC · BACK"))));
        })
        .when(this.choosingAgent, el => el.child(this.renderPicker(div().absolute().left((viewW*scale-pickerWidth)/2).top((viewH*scale-pickerHeight)/2).w(pickerWidth).h(pickerHeight), list))));
  }
};
