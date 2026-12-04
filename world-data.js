// Versioned creative inventory and world data. Coordinates and asset sizes are logical pixels.
const terrain = "assets/terrain/";
export const FISH_SPECIES = [
  { id:"river-carp", name:"River Carp", rarity:"common", weight:18, waves:2, speed:0.8, band:0.30 },
  { id:"silver-perch", name:"Silver Perch", rarity:"common", weight:17, waves:2, speed:1.0, band:0.29 },
  { id:"mud-loach", name:"Mud Loach", rarity:"common", weight:14, waves:3, speed:0.9, band:0.28 },
  { id:"speckled-trout", name:"Speckled Trout", rarity:"uncommon", weight:12, waves:2, speed:1.3, band:0.25 },
  { id:"golden-koi", name:"Golden Koi", rarity:"uncommon", weight:10, waves:3, speed:1.1, band:0.25 },
  { id:"pond-catfish", name:"Pond Catfish", rarity:"uncommon", weight:9, waves:3, speed:1.4, band:0.24 },
  { id:"jade-dace", name:"Jade Dace", rarity:"uncommon", weight:7, waves:2, speed:1.6, band:0.23 },
  { id:"ember-koi", name:"Ember Koi", rarity:"rare", weight:5, waves:3, speed:1.7, band:0.22 },
  { id:"moonfin", name:"Moonfin", rarity:"rare", weight:4, waves:3, speed:1.8, band:0.21 },
  { id:"crystal-eel", name:"Crystal Eel", rarity:"rare", weight:3, waves:3, speed:2.0, band:0.20 },
  { id:"phantom-fish", name:"Phantom Fish", rarity:"epic", weight:1.5, waves:3, speed:2.2, band:0.19 },
  { id:"celestial-koi", name:"Celestial Koi", rarity:"epic", weight:0.8, waves:3, speed:2.4, band:0.18 },
];
export const sekaiAssetCatalog = {
  "background.mountain": { path: "assets/mountain-wide.png", size: [640,250], transparent: false },
  "background.mountain-day": { path: "assets/mountain-wide-day.png", size: [640,250], transparent: false },
  "background.mountain-original": { path: "assets/mountain.png", size: [320,180], transparent: false },
  "character.original": { path: "assets/character.png", size: [16,24], transparent: true },
  "atmosphere.mist": { path: "assets/forest-mist.png", size: [660,88], transparent: true },
  "terrain.snow-stone": { path: terrain+"snow-stone.png", size: [32,5], transparent: false, tile: true },
  "terrain.timber": { path: terrain+"timber.png", size: [32,5], transparent: false, tile: true },
  "terrain.interior": { path: terrain+"interior-floor.png", size: [32,1], transparent: false, tile: true },
  "terrain.dirt-ground": { path: terrain+"dirt-ground.png", size: [64,14], transparent: false, tile: true },
  "terrain.dirt-deep": { path: terrain+"dirt-deep.png", size: [320,34], transparent: false, tile: true },
  "terrain.pond": { path: terrain+"pond.png", size: [260,34], transparent: false, tile: true },
  "building.cottage": { path: terrain+"cottage.png", size: [244,186], transparent: true },
  "building.fishing-shelter": { path: terrain+"fishing-shelter.png", size: [76,44], transparent: true },
  "furniture.fishing-bench": { path: terrain+"fishing-bench.png", size: [28,16], transparent: true },
  "portal.fishing-barrel": { path: terrain+"fishing-barrel.png", size: [20,18], transparent: true },
  "nature.tree": { path: terrain+"tree-oak.png", size: [48,72], transparent: true },
  "nature.tree-large": { path: terrain+"tree-oak-large.png", size: [144,168], transparent: true },
  "furniture.workbench": { path: terrain+"workbench.png", size: [37,24], transparent: true },
  "furniture.bookshelf": { path: terrain+"bookshelf.png", size: [24,30], transparent: true },
  "furniture.plant": { path: terrain+"potted-plant.png", size: [12,18], transparent: true },
  "furniture.map": { path: terrain+"wall-map.png", size: [20,16], transparent: true },
  "furniture.table": { path: terrain+"table.png", size: [20,12], transparent: true },
  "furniture.chair.left": { path: terrain+"chair-left.png", size: [10,14], transparent: true },
  "furniture.chair.right": { path: terrain+"chair-right.png", size: [10,14], transparent: true },
  "furniture.fireplace": { path: terrain+"fireplace.png", size: [30,32], transparent: true },
  "furniture.fireplace-alt": { path: terrain+"fireplace-lit-alt.png", size: [30,32], transparent: true },
  "furniture.fireplace-off": { path: terrain+"fireplace-off.png", size: [30,32], transparent: true },
  "furniture.armor": { path: terrain+"armor-stand.png", size: [22,34], transparent: true },
  "furniture.anvil": { path: terrain+"anvil.png", size: [22,18], transparent: true },
  "furniture.armory-wall": { path: terrain+"armory-wall.png", size: [22,18], transparent: true },
  "building.railing": { path: terrain+"railing.png", size: [70,17], transparent: true },
  "terrain.fence": { path: terrain+"platform-fence.png", size: [22,10], transparent: true },
  "terrain.lantern": { path: terrain+"platform-lantern.png", size: [8,18], transparent: true },
  "atmosphere.warm-glow": { path: terrain+"warm-glow.png", size: [48,48], transparent: true },
  "portal.workspaces": { path: terrain+"spaces.png", size: [20,18], transparent: true },
  "portal.agents": { path: terrain+"tabs.png", size: [20,18], transparent: true },
  "portal.git": { path: terrain+"changes.png", size: [20,18], transparent: true },
  "portal.files": { path: terrain+"files.png", size: [20,18], transparent: true },
  "portal.command": { path: terrain+"command-block.png", size: [20,18], transparent: true },
  "portal.chest": { path: terrain+"storage-chest.png", size: [20,18], transparent: true },
  "item.blade": { path: terrain+"item-blade.png", size: [12,12], transparent: true },
  "item.spear": { path: terrain+"item-spear.png", size: [12,12], transparent: true },
  "item.fishing-rod": { path: terrain+"item-fishing-rod.png", size: [12,12], transparent: true },
  "item.lantern": { path: terrain+"item-lantern.png", size: [12,12], transparent: true },
  "item.feather": { path: terrain+"item-feather.png", size: [12,12], transparent: true },
  "item.cloak": { path: terrain+"item-cloak.png", size: [12,12], transparent: true },
  "item.pickaxe": { path: terrain+"item-pickaxe.png", size: [12,12], transparent: true },
  "item.timber": { path: terrain+"item-timber.png", size: [12,12], transparent: true },
  "item.stone": { path: terrain+"item-stone.png", size: [12,12], transparent: true },
  "item.berry": { path: terrain+"item-berry.png", size: [12,12], transparent: true },
  "item.chocolate-raisin": { path: terrain+"item-chocolate-raisin.png", size: [12,12], transparent: true },
};
for (const fish of FISH_SPECIES) sekaiAssetCatalog[`item.fish.${fish.id}`] = { path: `${terrain}fish-${fish.id}.png`, size:[12,12], transparent:true };
export const sekaiFrames = { idle: 4, run: 4, jump: 2, fall: 2, dash: 2 };
for (const [pose,count] of Object.entries(sekaiFrames)) for (const side of ["left","right"]) for (let frame=0;frame<count;frame++) {
  for (const skin of ["default","hutao"]) sekaiAssetCatalog[`character.${skin}.${pose}.${side}.${frame}`] = { path: `assets/characters/${skin}/${pose}/${side}-${skin === "default" && pose === "idle" ? 0 : frame}.png`, size:skin === "default" ? [16,24] : [18,27], transparent:true };
}

for (const side of ["left","right"]) for (let frame=0;frame<4;frame++) {
  sekaiAssetCatalog[`building.door.${side}.${frame}`] = { path: `${terrain}door-${side}-${frame}.png`, size:[9,25], transparent:true };
}
for (const period of ["dawn","day","dusk","night"]) for (let frame=0;frame<2;frame++) {
  sekaiAssetCatalog[`wildlife.bird.${period}.${frame}`] = { path: `${terrain}bird-${period}-${frame}.png`, size:[14,10], transparent:true };
}
for (const kind of ["bunny","frog","chicken"]) for (const side of ["left","right"]) for (let frame=0;frame<2;frame++) {
  sekaiAssetCatalog[`wildlife.${kind}.${side}.${frame}`] = { path: `${terrain}${kind}-${side}-${frame}.png`, size:[12,12], transparent:true };
}
for (let variant=0;variant<3;variant++) for (const side of ["left","right"]) for (const frame of [0,1,"sit"]) {
  sekaiAssetCatalog[`npc.${variant}.${side}.${frame}`] = { path: `${terrain}npc-${variant}-${side}-${frame}.png`, size:[16,24], transparent:true };
}
for (const kind of ["swing","pick","spear","spear-2","spear-3"]) for (const side of ["left","right"]) for (let frame=0;frame<4;frame++) {
  sekaiAssetCatalog[`fx.${kind}.${side}.${frame}`] = { path: `${terrain}${kind}-${side}-${frame}.png`, size:[24,24], transparent:true };
}

const ledge = (id,a,b,y,asset="terrain.timber",h=5) => ({id,kind:"platform",asset,x:a,y,w:b-a,h,collision:"one-way"});
const decoration = (id,asset,x,y,w,h) => ({id,kind:"decoration",asset,x,y,w,h,collision:"none"});
const door = (id,side,x,y) => ({id,kind:"decoration",asset:`building.door.${side}.0`,frames:[0,1,2,3].map(i=>`building.door.${side}.${i}`),x,y,w:9,h:25,collision:"none"});
const portal = (id,asset,title,action,x,y) => ({id,kind:"portal",asset,title,action,x:x-10,y:y-18,w:20,h:18,collision:"none"});
export const WEST_EXTENSION = 320;
export const sekaiWorldDefinition = {
  version: 1, id: "mountain-village", size: [960+WEST_EXTENSION,380], viewport: [320,180], spawn: [830+WEST_EXTENSION,346], floor: 346,
  background: { asset: "background.mountain", dayAsset: "background.mountain-day", parallax: [.5,.38] },
  atmosphere: { mist: "atmosphere.mist" },
  vista: { id:"cottage-balcony", x:755+WEST_EXTENSION, y:262, w:70, tolerance:5, zoom:.73, target:[650+WEST_EXTENSION,220] },
  objects: [
    ledge("ground",0,190,346,"terrain.dirt-deep",34), ledge("pond",190,320,346,"terrain.pond",34), ledge("ground-east",320,960,346,"terrain.dirt-deep",34), ledge("central-low",445,505,310), ledge("central-left",384,437,277), ledge("cottage-approach",498,524,290),
    ledge("central-west",332,397,244), ledge("central-high",459,494,242), ledge("central-west-high",371,432,202), ledge("cottage-roof-left",535,558,202),
    ledge("west-low",236,312,309), ledge("west-gap",168,219,274), ledge("west-mid",258,296,240), ledge("west-high",302,349,202), ledge("west-ridge",225,276,166),
    ledge("west-shelf",136,192,140), ledge("west-peak-low",75,112,105), ledge("west-peak",151,203,72),
    ledge("cottage-workshop",550,755,304,"terrain.interior",1), ledge("cottage-upper-floor",535,771,262,"terrain.interior",1), ledge("cottage-balcony",771,825,262,"terrain.timber"),
    ledge("east-low",830,886,282), ledge("east-mid",855,913,204), ledge("east-ridge",848,903,169), ledge("east-high",780,815,128), ledge("east-peak-low",700,754,93), ledge("east-peak",608,661,64), ledge("summit",510,564,37),
    ledge("summit-left",442,479,78), ledge("ridge-left",390,428,119), ledge("ridge-center",456,503,159), ledge("ridge-east",505,543,123),
    decoration("tree-west","nature.tree",30,274,48,72),
    decoration("tree-west-large","nature.tree-large",88,178,144,168),
    decoration("tree-central","nature.tree",332,274,48,72),
    decoration("tree-east","nature.tree",892,274,48,72),
    decoration("tree-balcony","nature.tree-large",756,178,144,168),
    decoration("cottage-shell","building.cottage",527,160,244,186),
    door("cottage-door-left","left",531,321),
    door("cottage-door-right","right",759,321),
    decoration("workshop-bench","furniture.workbench",584,238,37,24),
    decoration("upper-library-bookshelf","furniture.bookshelf",550,232,24,30),
    decoration("upper-room-plant","furniture.plant",655,244,12,18),
    decoration("workshop-map","furniture.map",675,269,20,16),
    decoration("l2-chair-left","furniture.chair.right",707,290,10,14),
    decoration("l2-table","furniture.table",719,292,20,12),
    decoration("l2-chair-right","furniture.chair.left",741,290,10,14),
    decoration("armory-wall-display","furniture.armory-wall",688,223,22,18),
    decoration("armory-anvil","furniture.anvil",688,244,22,18),
    decoration("armory-stand","furniture.armor",735,228,22,34),
    { id:"lounge-fireplace",kind:"portal",asset:"furniture.fireplace",title:"FIREPLACE",action:"fireplace",x:551,y:272,w:30,h:32,collision:"none" },
    decoration("ground-room-plant","furniture.plant",715,328,12,18),
    decoration("balcony-railing","building.railing",755,245,70,17),
    decoration("central-low-fence","terrain.fence",450,300,22,10),
    decoration("central-low-lantern","terrain.lantern",492,315,8,18),
    decoration("central-west-fence","terrain.fence",371,234,22,10),
    decoration("central-west-lantern","terrain.lantern",338,249,8,18),
    decoration("west-low-fence","terrain.fence",286,299,22,10),
    decoration("west-low-lantern","terrain.lantern",243,314,8,18),
    decoration("west-gap-fence","terrain.fence",172,264,22,10),
    decoration("west-gap-lantern","terrain.lantern",205,279,8,18),
    decoration("west-ridge-fence","terrain.fence",250,156,22,10),
    decoration("west-ridge-lantern","terrain.lantern",232,171,8,18),
    decoration("east-low-fence","terrain.fence",860,272,22,10),
    decoration("east-low-lantern","terrain.lantern",837,287,8,18),
    decoration("east-mid-fence","terrain.fence",859,194,22,10),
    decoration("east-mid-lantern","terrain.lantern",898,209,8,18),
    decoration("summit-fence","terrain.fence",514,27,22,10),
    decoration("summit-lantern","terrain.lantern",552,42,8,18),
    portal("workspace-portal","portal.workspaces","WORKSPACES","spaces",565,346),
    portal("file-library","portal.files","FILES","files",628,346),
    portal("agent-chest","portal.agents","TABS / AGENTS","tabs",690,346),
    portal("cottage-stash","portal.chest","STASH","chest",642,262),
    portal("git-workshop","portal.git","GIT","changes",722,262),
    portal("command-block","portal.command","COMMAND","command",800,346),
  ].map(o => o.id === "ground" ? { ...o, w: o.w+WEST_EXTENSION-130 }
    : o.id === "pond" ? { ...o, x: o.x+WEST_EXTENSION-130, w: o.w*2 }
    : o.id === "tree-west" || o.id === "tree-west-large" ? o : { ...o, x: o.x+WEST_EXTENSION }).concat([
    decoration("fishing-shelter","building.fishing-shelter",296,302,76,44),
    decoration("fishing-bench","furniture.fishing-bench",305,330,28,16),
    decoration("fishing-lantern","terrain.lantern",356,315,8,18),
    portal("fishing-barrel","portal.fishing-barrel","FISHING BARREL","chest",344,346),
  ])
};

export function validateSekaiWorld(definition, catalog = sekaiAssetCatalog) {
  const fail = message => { throw new Error(`Invalid Sekai world: ${message}`); };
  const pair = v => Array.isArray(v) && v.length===2 && v.every(Number.isFinite);
  if (definition.version !== 1 || !pair(definition.size) || !definition.size.every(n=>n>0)) fail("version or size");
  const [width,height] = definition.size;
  if (!pair(definition.viewport) || definition.viewport.some((n,i)=>n<=0 || n>definition.size[i])) fail("viewport");
  if (!pair(definition.spawn) || definition.spawn.some((n,i)=>n<0 || n>definition.size[i]) || !Number.isFinite(definition.floor) || definition.floor<0 || definition.floor>height) fail("spawn or floor");
  if (!Array.isArray(definition.objects)) fail("objects");
  const ids = new Set();
  for (const object of definition.objects) {
    if (!object.id || ids.has(object.id)) fail(`duplicate or missing object id: ${object.id}`);
    ids.add(object.id);
    const asset = catalog[object.asset];
    if (!asset || !asset.path || !Array.isArray(asset.size) || asset.size.length!==2 || !asset.size.every(n=>Number.isFinite(n)&&n>0) || typeof asset.transparent!=="boolean") fail(`asset: ${object.asset}`);
    if (![object.x,object.y,object.w,object.h].every(Number.isFinite) || object.x<0 || object.y<0 || object.w<=0 || object.h<=0 || object.x+object.w>width || object.y+object.h>height) fail(`bounds: ${object.id}`);
    if (object.kind === "platform") { if (object.collision!=="one-way" || !asset.tile) fail(`platform: ${object.id}`); }
    else if (object.kind === "portal") { if (object.collision!=="none" || !["spaces","tabs","changes","files","command","chest","fireplace"].includes(object.action) || !object.title) fail(`portal: ${object.id}`); }
    else if (object.kind !== "decoration" || object.collision !== "none") fail(`kind or collision: ${object.id}`);
    if (object.frames !== undefined && (!Array.isArray(object.frames) || !object.frames.length || object.frames.some(id=>!catalog[id]))) fail(`frames: ${object.id}`);
  }
  for (const object of definition.objects.filter(o=>o.kind==="portal")) {
    const x=object.x+object.w/2,y=object.y+object.h;
    if (!definition.objects.some(o=>o.kind==="platform" && o.y===y && o.x<=x && o.x+o.w>=x)) fail(`unsupported portal: ${object.id}`);
  }
  if (!catalog[definition.background?.asset] || (definition.background?.dayAsset && !catalog[definition.background.dayAsset]) || !pair(definition.background?.parallax) || definition.background.parallax.some(n=>n<0 || n>1) || !catalog[definition.atmosphere?.mist]) fail("environment asset or parallax");
  const v = definition.vista;
  if (!v || ![v.x,v.y,v.w,v.tolerance,v.zoom].every(Number.isFinite) || v.x<0 || v.y<0 || v.w<=0 || v.x+v.w>width || v.y>height || v.tolerance<0 || v.zoom<=0 || v.zoom>1 || !pair(v.target)) fail("vista");
  return definition;
}

export function sekaiAssetPath(id) { return `mods/sekai/${sekaiAssetCatalog[id].path}`; }
