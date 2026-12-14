import * as THREE from 'three';
import './render/shadowTone';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import './style.css';
import { CELL } from './config';
import mapFile from './data/maps/shallows-sector7.json';
import { Builder } from './input/builder';
import { StrategyCamera } from './render/camera';
import { DroneRenderer } from './models/drones';
import { Environment, type TimeOfDay } from './render/environment';
import { animate, animatedParts } from './render/models';
import { ShipRenderer } from './render/ships';
import { CityBaker } from './render/cityBaker';
import { Ocean } from './render/ocean';
import { buildPlatforms } from './render/platforms';
import { TerrainRenderer } from './render/terrainMesh';
import { Vegetation } from './render/vegetation';
import { SHARED_UNIFORMS, patchMaterial } from './render/shading';
import { MAT } from './render/materials';
import { getTerrain } from './world/terrain';
import { IslandLabels, Minimap } from './ui/worldMap';
import { FleetBar } from './ui/fleetBar';
import { StatusIcons } from './render/statusIcons';
import { EcoOverlay } from './render/ecoOverlay';
import { Economy, type EconomySave } from './sim/economy';
import { goalState } from './sim/goals';
import { Shipping, type ShippingSave } from './sim/shipping';
import { OceanSystem, type OceanSave } from './sim/ocean';
import { Diplomacy, type DiplomacySave } from './sim/diplomacy';
import { RivalRenderer } from './render/rivals';
import { FACTIONS, START_MANDATE } from './data/diplomacy';
import type { DiploAction } from './ui/diplomacyPanel';
import { WeatherRenderer } from './render/weather';
import { BUILDING_BY_ID, ERAS, REGION_NAMES, type Era, type Region } from './data/buildings';
import { BLOOM_HEALTH, OCEAN_GOOD, OCEAN_UNREST, POWER_RADIUS, PRODUCERS, SERVICE_RADIUS, SHIP_COST, TIERS, TIER_BY_HOUSE, marineYield } from './data/economy';
import { showEraBanner } from './ui/eraBanner';
import { Hud, type Quality, type RouteAction, type RoutesView } from './ui/hud';
import { GameMap, type MapFile } from './world/map';
import { World, type SaveData } from './world/world';
import { loadLeaderAssets } from './ui/leaders';
import { playSfx } from './ui/sfx';
import { bootDone, bootStep } from './front/boot';
import { Tutorial } from './ui/tutorial';
import { Clearance, planFootprints } from './render/clearance';
void loadLeaderAssets();

// Simulation clock (declared early: HUD refreshes can run before the loop starts).
let simAcc = 0, gameTime = 0;
/** Shortage advisor state: when each good went short, and when we last said so. */
const shortSince = new Map<string, number>();
const advisedAt = new Map<string, number>();
const condSince = new Map<string, number>();
let fullCheckedAt = -1e9, islandFull = false;

/** `?slot=name` plays a separate save, leaving the main city untouched. */
const SLOT = new URLSearchParams(location.search).get('slot');
const SAVE_KEY = SLOT ? `pelagora.save.${SLOT}` : 'pelagora.m7.layout';
const TIME_KEY = 'pelagora.m1.time';
const QUALITY_KEY = 'pelagora.quality';
/** Simulation step in game seconds. The sim always advances in these fixed steps. */
const SIM_STEP = 0.1;

interface SaveFileV2 {
  version: 2;
  world: SaveData;
  economy: EconomySave;
  shipping?: ShippingSave;
  ocean?: OceanSave;
  diplomacy?: DiplomacySave;
}

// --- Renderer -------------------------------------------------------------
const canvas = document.getElementById('scene') as HTMLCanvasElement;
// Native MSAA on the canvas is much cheaper than an MSAA render target, so daylight frames
// render straight to the screen; post-processing only runs when bloom matters.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();

// --- World ----------------------------------------------------------------
await bootStep(0.12, 'Charting Sector 7');
const map = new GameMap(mapFile as unknown as MapFile);
// Natural islands: one heightfield for land, coasts, sea floor and the scenic islands beyond.
const terrain = getTerrain(map);
await bootStep(0.45, 'Raising the seabed and the islands');
const land = new TerrainRenderer(terrain, map);
scene.add(land.group);
await bootStep(0.54, 'Growing forests and kelp beds');
const vegetation = new Vegetation(terrain, map);
scene.add(vegetation.group);
// Buildings get the same drifting cloud shadows as the land.
for (const m of Object.values(MAT)) patchMaterial(m);
const platforms = buildPlatforms(map);
scene.add(platforms.group);
await bootStep(0.62, 'Laying the platforms');

const world = new World(map);
scene.add(world.root);
const cityBaker = new CityBaker(world);

const economy = new Economy(world);
world.stores = economy;
const shipping = new Shipping(world, economy);
const sea = new OceanSystem(world, economy);
const diplomacy = new Diplomacy(world, economy, sea);
world.claim = (p) => diplomacy.claimReason(p);
economy.policy = { upkeepMul: (t) => diplomacy.upkeepMul(t), prodMul: (t) => diplomacy.prodMul(t), taxMul: () => diplomacy.taxMul() };
sea.policyBonus = () => diplomacy.oceanBonus();
shipping.speedMul = (s) => (sea.inStorm(s.region, s.x, s.z) ? 0.35 : 1) * diplomacy.shipSpeedMul();
diplomacy.attachShipping(shipping);
diplomacy.fleet!.speedMul = (s) => (sea.inStorm(s.region, s.x, s.z) ? 0.35 : 1);
await bootStep(0.68, 'Calling the rival councils');
const rivals = new RivalRenderer();
scene.add(rivals.group);
const weather = new WeatherRenderer();
scene.add(weather.group);
const ships = new ShipRenderer();
scene.add(ships.group);
const rivalShips = new ShipRenderer();
scene.add(rivalShips.group);
/** Steam puffs over the vents, and other animated map props. */
const propAnims = animatedParts(platforms.group);
const drones = new DroneRenderer();
scene.add(drones.group);
const icons = new StatusIcons(world);
scene.add(icons.group);
const ecoMap = new EcoOverlay(world, (uid) => economy.isConnected(uid) && !economy.isPaused(uid));
scene.add(ecoMap.group);
function toggleEcoMap(on?: boolean) {
  ecoMap.toggle(on);
  hud.setEcoMap(ecoMap.visible);
  if (ecoMap.visible) hud.toast('Pollution map: red discs pollute the sea, green ones clean it, grey ones are idle. O to close.', 'info', 2600);
}
window.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyO') toggleEcoMap();
});

const ocean = new Ocean(terrain, SHARED_UNIFORMS.uTime, SHARED_UNIFORMS.uCloudAmt);
SHARED_UNIFORMS.uPondTex.value = ocean.depthTex;
SHARED_UNIFORMS.uPondRect.value.copy(ocean.uniforms.uDepthRect.value);
scene.add(ocean.mesh, ocean.far);
ocean.uniforms.uSplitX.value = ((map.region('shallows').bounds.maxX + map.region('ember').bounds.minX) / 2);

/** Let the camera roam a little past the playable bounds, so the coasts and the sea beyond can be seen. */
const OUTER_PAD = 50;
function cameraBounds(r: Region) {
  const b = map.region(r).bounds;
  const pad = (v: number, edge: number, dir: number) => (Math.abs(v - edge) < 1 ? v + dir * OUTER_PAD : v);
  const all = map.regions.map((x) => x.bounds);
  const minX = Math.min(...all.map((x) => x.minX)), maxX = Math.max(...all.map((x) => x.maxX));
  const minZ = Math.min(...all.map((x) => x.minZ)), maxZ = Math.max(...all.map((x) => x.maxZ));
  return { minX: pad(b.minX, minX, -1), maxX: pad(b.maxX, maxX, 1), minZ: pad(b.minZ, minZ, -1), maxZ: pad(b.maxZ, maxZ, 1) };
}
const cam = new StrategyCamera(canvas, cameraBounds('shallows'));
cam.lookAt(...map.start);
const clearance = new Clearance((x, z) => terrain.heightAt(x, z), world, () => planFootprints(diplomacy.towns()));
cam.setClearance((x, z) => clearance.groundAt(x, z), (x, z) => clearance.topAt(x, z));
void CELL;

// --- Post-processing: bloom for lit windows at dawn, dusk and night ---------
// FXAA replaces MSAA here: an MSAA half-float target costs ~16 ms a frame on integrated GPUs.
const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, cam.camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.45, 2.2);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(new FXAAPass());

const env = new Environment(renderer, scene, ocean, bloom);

// --- Graphics quality ----------------------------------------------------------
const QUALITY: Record<Quality, { pixelRatio: number; shadow: number; bloom: boolean }> = {
  high: { pixelRatio: Math.min(window.devicePixelRatio, 1.5), shadow: 2048, bloom: true },
  balanced: { pixelRatio: Math.min(window.devicePixelRatio, 1.1), shadow: 2048, bloom: true },
  low: { pixelRatio: Math.min(window.devicePixelRatio, 1) * 0.75, shadow: 1024, bloom: false },
};
/** Dynamic resolution: drops when frames run long, recovers when there is headroom. */
let renderScale = 1;
let slowFor = 0, fastFor = 0;
function governResolution(dt: number) {
  if (dt > 1 / 40) { slowFor += dt; fastFor = 0; } else if (dt < 1 / 58) { fastFor += dt; slowFor = 0; } else { slowFor = 0; fastFor = 0; }
  const max = 1, min = quality === 'low' ? 0.75 : 0.6;
  let next = renderScale;
  if (slowFor > 1.5 && renderScale > min) next = Math.max(min, renderScale - 0.1);
  else if (fastFor > 4 && renderScale < max) next = Math.min(max, renderScale + 0.1);
  if (next === renderScale) return;
  renderScale = next;
  slowFor = fastFor = 0;
  renderer.setPixelRatio(QUALITY[quality].pixelRatio * renderScale);
  resize();
}
let quality: Quality = (localStorage.getItem(QUALITY_KEY) as Quality) || 'balanced';
function setQuality(q: Quality) {
  quality = q;
  const cfg = QUALITY[q];
  renderer.setPixelRatio(cfg.pixelRatio * renderScale);
  if (env.sun.shadow.mapSize.x !== cfg.shadow) {
    env.sun.shadow.mapSize.set(cfg.shadow, cfg.shadow);
    env.sun.shadow.map?.dispose();
    env.sun.shadow.map = null;
  }
  land.setQuality(q);
  vegetation.setQuality(q);
  ships.setQuality(q);
  rivalShips.setQuality(q);
  // High adds surface detail to water, ground, sand and trees; at 0 the shaders draw exactly what Balanced always did.
  SHARED_UNIFORMS.uHQ.value = q === 'high' ? 1 : 0;
  ocean.uniforms.uHQ.value = SHARED_UNIFORMS.uHQ.value;
  hud.setQuality(q);
  localStorage.setItem(QUALITY_KEY, q);
  resize();
}
/** Bloom only earns its cost when lights are glowing. */
const usePost = () => QUALITY[quality].bloom && env.current !== 'day';

// --- Game speed --------------------------------------------------------------
let speed = 1;
let lastSpeed = 1;
function setSpeed(s: number) {
  if (s > 0) lastSpeed = s;
  speed = s;
  hud.setSpeed(s);
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    e.preventDefault();
    setSpeed(speed === 0 ? lastSpeed : 0);
  }
});

// --- HUD and input ---------------------------------------------------------
const hud = new Hud(document.getElementById('hud')!, map.name, {
  setMode: (m) => builder.setMode(m),
  setTime: (t) => setTime(t),
  setSpeed,
  setQuality: (q) => setQuality(q),
  resetLayout: () => {
    resetting = true;
    localStorage.removeItem(SAVE_KEY);
    location.reload();
  },
  closeInspector: () => builder.select(null),
  upgradeSelected: () => {
    const uid = builder.selectedUid;
    if (uid === null) return;
    if (world.levelCheck(uid)) {
      // A building stage, not a house tier.
      const lc = world.levelCheck(uid)!;
      if (world.levelUp(uid)) {
        economy.markDirty();
        hud.toast(`${BUILDING_BY_ID[world.buildings.get(uid)!.type].name} upgraded: ${lc.effect}`, 'good');
        clearTimeout(saveTimer);
        saveTimer = window.setTimeout(save, 400);
      } else hud.toast(lc.reason);
      return refreshHud();
    }
    const chk = economy.upgradeCheck(uid);
    const to = upgradeTarget(uid);
    if (economy.upgrade(uid)) {
      economy.step(0); // refresh workforce counts
      const wf = economy.islands.get(currentIsland())!.workforce;
      const short = Object.entries(wf).find(([, v]) => v.req > v.avail);
      hud.toast(short ? `House upgraded to ${to}. ${TIERS[short[0] as keyof typeof TIERS].name} are now short of workers.` : `House upgraded to ${to}`, short ? 'bad' : 'good');
    }
    else hud.toast(chk.reason);
    refreshHud();
  },
  upgradeAll: () => {
    const n = economy.upgradeAll(currentIsland());
    if (n) hud.toast(`${n} house${n > 1 ? 's' : ''} upgraded`, 'good');
    refreshHud();
  },
  ecoMap: () => toggleEcoMap(),
  holdTier: (tier) => {
    economy.toggleHold(currentIsland(), tier as keyof typeof TIERS);
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(save, 400);
    refreshHud();
  },
  togglePause: () => {
    if (builder.selectedUid === null) return;
    economy.togglePause(builder.selectedUid);
    clearTimeout(saveTimer);
    saveTimer = window.setTimeout(save, 400);
    refreshHud();
  },
  setTab: (era) => {
    builder.tab = era;
    hud.setTab(era);
  },
  setRegion: (r) => setRegion(r),
  route: (a) => routeAction(a),
  diplo: (a) => diploAction(a),
});

// --- Finding islands: name plates and the minimap ----------------------------------------
const ownerOf = (p: string) => diplomacy.owner(p);
/** Fly the camera to a world point, switching region if it lies in the other one. */
function flyTo(x: number, z: number, jump = false) {
  const r: Region = map.regions.length > 1 && x > terrain.splitX ? 'ember' : 'shallows';
  if (r !== region) {
    if (r === 'ember' && !economy.unlocked('reefborn')) {
      hud.toast(`${REGION_NAMES.ember} opens with your first Specialists`, 'info');
      return;
    }
    setRegion(r, false);
    jump = true;
  }
  if (jump) cam.lookAt(x, z);
  else cam.panTo(x, z);
}
const hudRoot = document.getElementById('hud')!;
const labels = new IslandLabels(hudRoot, map, (id) => {
  const p = map.platform(id)!;
  flyTo(p.center[0], p.center[1]);
});
const minimap = new Minimap(hudRoot, terrain, map, (x, z) => flyTo(x, z));
minimap.ships = () => [
  ...shipping.ships.map((s) => ({ x: s.x, z: s.z, color: '#F2D592', mine: true })),
  ...(diplomacy.fleet?.ships ?? []).map((s) => ({ x: s.x, z: s.z, color: s.color, mine: false })),
];
const fleetBar = new FleetBar(minimap.panel, (x, z) => flyTo(x, z), () => hud.openRoutes());

// --- Diplomacy -------------------------------------------------------------------------
diplomacy.onComment = (f, text, kind, clip) => hud.comment(f, text, kind, clip);
diplomacy.onNotice = (text, kind) => hud.toast(text, kind, 8000, 'Ocean Council');
/** Clear trees from built-on cells and from rival-held platforms. */
function clearVegetation() {
  const rivalCells = rivals.occupied();
  vegetation.refresh((x, z) => !!world.occupantAt(x, z) || rivalCells.has(`${x},${z}`));
}
diplomacy.onTowns = () => {
  clearance.markDirty();
  rivals.sync(diplomacy.towns());
  clearVegetation();
};
diplomacy.onOwners = () => {
  clearance.markDirty();
  rivals.sync(diplomacy.towns());
  clearVegetation();
  economy.markDirty();
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(save, 400);
};
function diploAction(a: DiploAction) {
  let res: { ok: boolean; reason?: string; text?: string } = { ok: true };
  switch (a.kind) {
    case 'claim': res = diplomacy.claim(a.platform); break;
    case 'bid': res = diplomacy.bid(); break;
    case 'accept': res = diplomacy.accept(a.id); break;
    case 'decline': diplomacy.decline(a.id); break;
    case 'embargo': res = diplomacy.toggleEmbargo(a.faction); break;
    case 'lobby': res = diplomacy.lobby(a.faction); break;
    case 'stance': diplomacy.setStance(a.stance); break;
    case 'buyVote': res = diplomacy.buyVote(); break;
    case 'buyShare': res = diplomacy.buyShare(a.platform); break;
    case 'sellShare': res = diplomacy.sellShare(a.platform); break;
    case 'gift': res = diplomacy.gift(a.faction); break;
    case 'hail': diplomacy.hail(a.faction); break;
    case 'treaty': res = diplomacy.signTreaty(a.faction, a.treaty); break;
    case 'fulfil': res = diplomacy.fulfil(a.faction); break;
    case 'refuse': diplomacy.refuse(a.faction); break;
    case 'project': {
      if (a.project === 'ship' && !shipping.islandsWithPier().length) { res = { ok: false, reason: 'Build a Pier connected to a Logistics Hub first' }; break; }
      res = diplomacy.fundProject(a.project, region);
      if (res.ok && a.project === 'ship') {
        world.credits += SHIP_COST;
        if (!shipping.buyShip().ok) world.credits -= SHIP_COST;
      }
      break;
    }
    case 'goto': {
      const p = map.platform(a.platform);
      if (p) {
        if (p.region !== region) setRegion(p.region, false);
        cam.lookAt(p.center[0], p.center[1]);
      }
      break;
    }
  }
  if (!res.ok && res.reason) hud.toast(res.reason, 'bad', 3500);
  else if (res.text) hud.toast(res.text, 'good', 4000);
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(save, 400);
  refreshHud();
}

// --- Regions -------------------------------------------------------------------
let region: Region = 'shallows';
/** Where the camera was in each region, so switching back returns there. */
const regionFocus: Partial<Record<Region, [number, number]>> = {};
function setRegion(r: Region, jump = true) {
  if (r !== region) regionFocus[region] = [cam.focus.x, cam.focus.z];
  region = r;
  const info = map.region(r);
  cam.setBounds(cameraBounds(r));
  if (jump) cam.lookAt(...(regionFocus[r] ?? info.start));
  builder.region = r;
  builder.select(null);
  hud.setRegion(r);
  const first = ERAS.find((e) => e.region === r && economy.unlocked(e.id)) ?? ERAS.find((e) => e.region === r)!;
  if (ERAS.find((e) => e.id === builder.tab)!.region !== r) setTab(first.id);
  refreshHud();
}
function setTab(era: Era) {
  builder.tab = era;
  hud.setTab(era);
}

// --- Trade routes ------------------------------------------------------------------
function routeAction(a: RouteAction) {
  switch (a.kind) {
    case 'buyShip': {
      const res = shipping.buyShip();
      hud.toast(res.ok ? 'Freighter bought. Assign it a route.' : res.reason, res.ok ? 'good' : 'bad');
      break;
    }
    case 'sellShip': shipping.sellShip(a.ship); break;
    case 'addRoute': shipping.addRoute(); break;
    case 'removeRoute': shipping.removeRoute(a.route); break;
    case 'addStop': shipping.addStop(a.route, a.island); break;
    case 'removeStop': shipping.removeStop(a.route, a.stop); break;
    case 'toggleGood': shipping.toggleGood(a.route, a.stop, a.mode, a.good); break;
    case 'assign': shipping.assign(a.ship, a.route); break;
  }
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(save, 400);
  refreshHud();
}

function routesView(): RoutesView {
  const islands = shipping.islandsWithPier();
  const ok = new Set(islands.map((i) => i.id));
  const unlinked = shipping.unlinkedPiers();
  return {
    key: `${shipping.version}|${islands.map((i) => i.id).join(',')}|${unlinked.map((i) => i.id).join(',')}`,
    unlinked,
    shipCost: SHIP_COST,
    islands,
    routes: shipping.routes.map((r) => ({
      id: r.id, name: r.name,
      stops: r.stops.map((st) => ({ ...st, name: map.platform(st.island)?.name ?? st.island, ok: ok.has(st.island) })),
    })),
    ships: shipping.ships.map((s) => ({ id: s.id, name: s.name, route: s.route, status: shipping.status(s), cargo: shipping.cargoText(s) })),
  };
}

function upgradeTarget(uid: number) {
  const b = world.buildings.get(uid);
  const up = b && TIER_BY_HOUSE[b.type] ? TIERS[TIER_BY_HOUSE[b.type]].upgrade : undefined;
  return up ? TIERS[up.to].name : '';
}

sea.onEvent = (text, kind) => hud.toast(text, kind, 8000, 'The Sea');
sea.onStorm = () => playSfx('storm-gong');
shipping.onEmpty = (text) => hud.toast(text, 'bad', 9000, 'Harbour master');

economy.onFoundations = () => {
  hud.toast('New Settlers buildings: Commons Hall, Tea Dryer, Salvage Dredge, Pier and Kelp Forest', 'good', 8000, 'New buildings');
  hud.setUnlocks((e) => economy.unlocked(e), (id) => economy.lockedReason(id));
};

economy.onUnlock = (tier) => {
  const era = ERAS.find((e) => e.id === tier);
  if (!era) return;
  showEraBanner(tier, () => playSfx('storm-gong', 0.12, 1.6, 3));
  if (tier === 'specialists') hud.toast(`${REGION_NAMES.ember} is open! Send a ship east to settle it.`, 'good', 9000, 'New region');
  hud.setUnlocks((e) => economy.unlocked(e), (id) => economy.lockedReason(id));
};

const builder = new Builder(world, cam.camera, canvas, scene, {
  modeChanged: (m) => {
    hud.setMode(m);
    platforms.setGridEmphasis(m.kind !== 'select');
  },
  hint: (t, bad) => hud.hint(t, bad),
  toast: (t) => hud.toast(t),
  selected: () => refreshHud(),
  tabChanged: (era) => hud.setTab(era),
});
builder.tabUnlocked = (era) => economy.unlocked(era);
/** Does a building of this type need power (producers that require it, and houses whose tier does)? */
const needsPower = (type: string) => !!PRODUCERS[type]?.needsPower || !!(TIER_BY_HOUSE[type] && TIERS[TIER_BY_HOUSE[type]].needs.some((n) => n.kind === 'power'));
/** Which coverage to show while placing a building of this type. */
builder.coverage = (type) => {
  const inRegion = (c: { x: number; z: number }) => {
    const t = map.tile(Math.floor(c.x), Math.floor(c.z));
    return !t || map.regionOf(t.platform) === region;
  };
  const house = TIER_BY_HOUSE[type];
  const services = new Set(house ? TIERS[house].needs.flatMap((n) => (n.kind === 'service' ? [n.building] : [])) : []);
  const wantPower = needsPower(type) || !!POWER_RADIUS[type] || (PRODUCERS[type] && !house);
  return economy.ranges((t) => (wantPower && !!POWER_RADIUS[t]) || services.has(t) || (!!SERVICE_RADIUS[type] && t === type))
    .filter(inRegion)
    .map((c) => ({ x: c.x, z: c.z, r: c.r, color: c.power ? 0xffd84a : 0x5ff6ff }));
};
builder.powerAt = (type, cx, cz) => {
  if (!needsPower(type)) return null;
  return economy.ranges((t) => !!POWER_RADIUS[t]).some((c) => Math.hypot(c.x - cx, c.z - cz) <= c.r);
};
cam.onRightClick = () => builder.cancel();

/** Skip to a time of day; the day/night cycle carries on from there. */
function setTime(t: TimeOfDay) {
  env.set(t);
  hud.setTime(t);
}
{
  const saved = Number(localStorage.getItem(TIME_KEY));
  if (Number.isFinite(saved) && saved > 0 && saved < 1) {
    env.phase = saved;
    env.advance(0);
  } else env.set('day');
}
setInterval(() => localStorage.setItem(TIME_KEY, env.phase.toFixed(4)), 5000);
let shownTime = env.current;
hud.setTime(shownTime);

// --- Save / load -----------------------------------------------------------
let resetting = false;
function save() {
  if (resetting) return;
  const data: SaveFileV2 = { version: 2, world: world.serialize(), economy: economy.serialize(), shipping: shipping.serialize(), ocean: sea.serialize(), diplomacy: diplomacy.serialize() };
  localStorage.setItem(SAVE_KEY, JSON.stringify(data));
}

let saveTimer = 0;
/** Buildings reaching a hub, so we can warn when a demolition cuts some off. */
let connected = new Set<number>();
function trackConnections(warn: boolean) {
  const now = new Set<number>();
  let lost = 0;
  for (const b of world.buildings.values()) {
    if (b.type === 'hub') continue;
    if (economy.isConnected(b.uid)) now.add(b.uid);
    else if (connected.has(b.uid)) lost++;
  }
  connected = now;
  if (warn && lost) hud.toast(`${lost} building${lost > 1 ? 's' : ''} lost the walkway to a Logistics Hub: reconnect them so drones can reach them.`, 'bad', 8000, 'City');
}
world.onChange = () => {
  clearance.markDirty();
  economy.markDirty();
  clearVegetation();
  trackConnections(true);
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(save, 400);
};

await bootStep(0.78, 'Restoring your city');
const saved = localStorage.getItem(SAVE_KEY);
let loaded = false;
if (saved) {
  try {
    const data = JSON.parse(saved) as SaveData | SaveFileV2;
    if (data.version === 2) {
      world.load(data.world);
      economy.load(data.economy);
      shipping.load(data.shipping);
      sea.load(data.ocean);
      diplomacy.load(data.diplomacy);
    } else {
      // A layout from the first prototype: keep it and start its economy fresh.
      world.load(data);
      economy.seedStart();
      diplomacy.load(undefined);
    }
    loaded = true;
  } catch (err) {
    console.warn('Could not load saved game, starting fresh.', err);
  }
}
if (!loaded) {
  // New sandbox: one Logistics Hub on Halcyon Bank, like Anno's first warehouse.
  world.place('hub', 80, 63, 0, true);
  economy.seedStart();
  diplomacy.load(undefined);
  diplomacy.mandate = START_MANDATE;
}
setInterval(save, 10_000);
window.addEventListener('beforeunload', save);

let alerts: ReturnType<Economy['alerts']> = [];
builder.setMode({ kind: 'select' });
setRegion('shallows');
setSpeed(1);
trackConnections(false);
clearVegetation();
setQuality(quality);

// --- HUD refresh -------------------------------------------------------------
/** The island of the selected building, or the platform nearest the camera. */
function currentIsland() {
  const sel = builder.selectedUid !== null ? economy.islandIdOf(builder.selectedUid) : null;
  if (sel) return sel;
  let best = map.platforms[0].id;
  let bestD = Infinity;
  for (const p of map.platforms) {
    if (p.region !== region) continue;
    // Your own platforms win over a rival's unless the camera is right over it.
    const d = Math.hypot(p.center[0] - cam.focus.x, p.center[1] - cam.focus.z) * (diplomacy.owner(p.id) === 'player' ? 0.6 : 1);
    if (d < bestD) { bestD = d; best = p.id; }
  }
  return best;
}

function oceanView() {
  const r = region;
  const h = sea.health[r];
  let effect: string;
  if (sea.blooming(r)) effect = 'Bloom! Marine farms +50%, taxes +10%';
  else if (h >= BLOOM_HEALTH) effect = 'Thriving: Bloom events can happen';
  else if (h >= OCEAN_GOOD) effect = 'Healthy: marine farms at full yield';
  else if (h >= OCEAN_UNREST) effect = `Strained: marine farms at ${Math.round(marineYield(h) * 100)}%`;
  else effect = `Polluted: marine farms at ${Math.round(marineYield(h) * 100)}%, residents pay less tax`;
  return {
    region: REGION_NAMES[r], health: h, target: sea.target[r], blooming: sea.blooming(r), effect,
    impacts: sea.impacts(r).map((i) => ({ name: BUILDING_BY_ID[i.type].name, count: i.count, total: i.total })),
  };
}

function refreshHud() {
  hud.setUnlocks((e) => economy.unlocked(e), (id) => economy.lockedReason(id));
  hud.setEconomy(world.credits, economy.incomePerMin, economy.upkeepPerMin, economy.population());
  const isle = currentIsland();
  const owner = diplomacy.owner(isle);
  hud.setIsland({
    ...economy.islandView(isle),
    claim: owner === 'player' ? undefined : owner ? `${FACTIONS[owner].name}` : `Unclaimed · claim it for ${diplomacy.claimCost()} Mandate (P)`,
  });
  hud.setDiplomacy(diplomacy.view());
  const uid = builder.selectedUid;
  const view = uid !== null ? economy.inspect(uid) : null;
  if (uid !== null && !view) builder.select(null);
  hud.setInspect(view);
  hud.setGoals(goalState(world, economy, shipping, sea, diplomacy));
  hud.setForecast(sea.forecast());
  hud.setOcean(oceanView());
  if (hud.routesVisible) hud.setRoutes(routesView());
  document.body.classList.toggle('routes-open', hud.routesVisible);
  alerts = economy.alerts();
  ecoMap.update();
  adviseShortages();
}

/** Advice that holds for `hold` seconds is given, then not again for `quiet` seconds. */
function adviseWhen(key: string, active: boolean, text: string, hold = 40, quiet = 240) {
  if (!active) { condSince.delete(key); return false; }
  if (!condSince.has(key)) condSince.set(key, gameTime);
  if (gameTime - condSince.get(key)! < hold || gameTime - (advisedAt.get(key) ?? -1e9) < quiet) return false;
  advisedAt.set(key, gameTime);
  hud.toast(text, 'info', 9000, 'Advisor');
  return true;
}

/** Tell the player, now and then, which good is short and what to build. */
function adviseShortages() {
  const isle = currentIsland();
  const now = gameTime;
  if (diplomacy.owner(isle) === 'player') {
    const name = map.platform(isle)?.name ?? isle;
    const logi = economy.islandLogistics(isle);
    if (adviseWhen(`${isle}:drones`, logi.worst.load > 1.05, `Drones on ${name} can't keep up (busiest hub at ${Math.round(logi.worst.load * 100)}%): goods wait for pickup. Build another Logistics Hub among the busy producers.`)) return;
    // A full island: tell the player to grow onto their other islands and ship goods home.
    const plat = map.platform(isle);
    if (plat && gameTime - fullCheckedAt > 20) {
      fullCheckedAt = gameTime;
      const free = plat.tiles.filter((t) => !world.occupantAt(t.x, t.z)).length;
      islandFull = free / plat.tiles.length < 0.1;
    }
    const others = diplomacy.ownedByPlayer().filter((id) => id !== isle && map.regionOf(id) === region);
    const otherName = others.length ? map.platform(others[0])?.name : null;
    if (adviseWhen(`${isle}:full`, islandFull, otherName
      ? `${name} is almost full. Grow on ${otherName}: build a Logistics Hub, a Pier and production there, then ship the goods home with a freighter (T).`
      : `${name} is almost full. Claim or bid for another island in Diplomacy (P) and build production there.`, 10, 420)) return;
    const svc = economy.serviceAdvice(isle).find((x) => x.houses >= 3);
    if (svc && adviseWhen(`${isle}:svc:${svc.building}`, true, `${svc.houses} ${svc.tier} houses on ${name} are out of reach of a ${BUILDING_BY_ID[svc.building].name}: they can't grow or upgrade. Build one among them (its range shows while placing).`, 25, 200)) return;
    const wf = economy.islands.get(isle)?.workforce;
    const short = wf && (Object.entries(wf) as [keyof typeof TIERS, { avail: number; req: number }][]).find(([, v]) => v.req - v.avail > 15);
    if (short && adviseWhen(`${isle}:workers:${short[0]}`, true, `${name} is ${Math.round(short[1].req - short[1].avail)} ${TIERS[short[0]].name} short: their workplaces slow down. Build more ${TIERS[short[0]].name} houses, or hold that tier back from upgrading (island card).`, 30)) return;
    if (!short) for (const k of [...condSince.keys()]) if (k.startsWith(`${isle}:workers:`)) condSince.delete(k);
  }
  if (adviseWhen('mandate', diplomacy.mandate > 1500 && !diplomacy.auction, `You hold ${Math.round(diplomacy.mandate)} Mandate. Spend it in Diplomacy (P): claim or bid for islands, buy shares, fund a Sea Restoration, or commission a freighter.`, 60, 600)) return;
  const tips = economy.advice(isle);
  const live = new Set(tips.map((t) => `${isle}:${t.good}`));
  for (const k of [...shortSince.keys()]) if (!live.has(k)) shortSince.delete(k);
  for (const t of tips) {
    const k = `${isle}:${t.good}`;
    if (!shortSince.has(k)) shortSince.set(k, now);
    // Short for 40 s, and not advised in the last 3 minutes.
    if (now - shortSince.get(k)! < 40 || now - (advisedAt.get(k) ?? -1e9) < 180) continue;
    advisedAt.set(k, now);
    hud.toast(t.text, 'info', 9000, 'Advisor');
    break;
  }
}

// --- Resize ----------------------------------------------------------------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  cam.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

// Compile every shader now, behind the loading screen, so the first frames don't hitch.
await bootStep(0.88, 'Lighting the sea');
try {
  await renderer.compileAsync(scene, cam.camera);
} catch {
  /* compiled lazily on the first frame instead */
}
await bootStep(0.96, 'Waking the drones');

// --- Main loop ---------------------------------------------------------------
const clock = new THREE.Clock();
let frames = 0, fpsTime = 0, hudTime = 0;
renderer.info.autoReset = false;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  if (!document.hidden) governResolution(dt);
  const gameDt = dt * speed;
  gameTime += gameDt;

  simAcc += gameDt;
  let steps = 0;
  while (simAcc >= SIM_STEP && steps < 80) {
    economy.step(SIM_STEP);
    shipping.step(SIM_STEP);
    sea.step(SIM_STEP);
    diplomacy.step(SIM_STEP);
    simAcc -= SIM_STEP;
    steps++;
  }

  cam.update(dt);
  cam.camera.updateMatrixWorld();
  SHARED_UNIFORMS.uTime.value = t;
  ocean.update(t, cam.focus);
  env.advance(gameDt);
  if (env.current !== shownTime) hud.setTime((shownTime = env.current));
  env.follow(cam.focus, cam.distance);
  // Only what the camera can see is drawn, at a detail that suits its distance.
  land.update(cam.camera);
  vegetation.update(cam.camera);
  cityBaker.update(t, cam.focus.x, cam.focus.z);
  for (const b of world.buildings.values()) if (!cityBaker.isFrozen(b.uid)) animate(b.anims, gameTime, gameDt);
  animate(propAnims, t, dt);
  ships.update(shipping.ships, t, dt);
  rivalShips.update(diplomacy.fleet!.ships, t, dt);
  rivals.update(gameTime, gameDt);
  weather.update(sea, t, dt, ocean.uniforms.uStorm.value, cam.camera.position.y);
  env.setWeather(weather.stormAt(sea, cam.focus.x, cam.focus.z), weather.flash);
  // Water colour follows each region's Ocean Health; blooms fade in and out.
  const murk = (h: number) => Math.min(1, Math.max(0, (70 - h) / 50));
  ocean.uniforms.uMurk.value.set(murk(sea.health.shallows), murk(sea.health.ember));
  const bl = ocean.uniforms.uBloom.value;
  bl.x += ((sea.blooming('shallows') ? 1 : 0) - bl.x) * Math.min(1, dt);
  bl.y += ((sea.blooming('ember') ? 1 : 0) - bl.y) * Math.min(1, dt);
  drones.update(economy.drones, cam.zoom01);
  labels.update(cam.camera, cam.zoom01, ownerOf, window.innerWidth, window.innerHeight);
  if ((frames & 1) === 0) minimap.draw(cam.camera, ownerOf);
  if (frames % 15 === 0) fleetBar.update(shipping.ships, diplomacy.fleet?.ships ?? []);
  icons.update(alerts, t, cam.zoom01);

  hudTime += dt;
  if (hudTime > 0.25) {
    hudTime = 0;
    refreshHud();
  }

  renderer.info.reset();
  if (usePost()) composer.render(dt);
  else renderer.render(scene, cam.camera);

  frames++;
  fpsTime += dt;
  if (fpsTime > 0.5) {
    hud.setFps(frames / fpsTime, renderer.info.render.calls);
    frames = 0;
    fpsTime = 0;
  }
});

// Two frames on screen, then the loading screen fades away.
requestAnimationFrame(() => requestAnimationFrame(() => void bootDone()));

// The first-game tour: offered on every new city, and resumed if the page closed mid-tour.
{
  const key = `pelagora.tutorial.${SLOT ?? 'main'}`;
  const at = loaded ? Tutorial.resumeStep(key) : 0;
  if (at !== null) {
    const tour = new Tutorial({ world, economy, cam, builder, key });
    window.setTimeout(() => tour.start(at), 1700);
  }
}

// Handy for debugging from the browser console.
Object.assign(window, { pelagora: { terrain, land, vegetation, world, economy, shipping, sea, diplomacy, setRegion, cam, env, scene, renderer, bloom, composer, builder, setSpeed, setQuality, THREE } });
// Balancing helpers on window.pt, in dev builds only.
if (import.meta.env.DEV) {
  const w = window as unknown as { dip: typeof diplomacy; pt: Parameters<typeof import('./dev/bot').installBot>[2] };
  w.dip = diplomacy;
  void import('./dev/playtest')
    .then((m) => m.installPlaytest(world, economy, shipping, sea))
    .then(() => import('./dev/bot'))
    .then((m) => m.installBot(world, economy, w.pt, diplomacy))
    .then(() => import('./dev/hardbot'))
    .then((m) => m.installHardBot(world, economy, shipping, sea, w.pt as never, diplomacy));
}
