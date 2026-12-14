import { BUILDING_BY_ID } from '../data/buildings';
import { GOOD_IDS } from '../data/goods';
import type { Economy } from '../sim/economy';
import type { Shipping } from '../sim/shipping';
import type { OceanSystem } from '../sim/ocean';
import type { World } from '../world/world';

/**
 * Dev-only balancing helpers, on `window.pt` (loaded only by `npm run dev`).
 * Use a separate save slot (`?slot=test`) so experiments never touch your city.
 *
 *   pt.build('housing', 6, 52, 41)  // place 6 near cell (52,41), walk them to a hub
 *   pt.run(10, 2)                    // simulate 10 game minutes, report every 2
 *   pt.status()                      // count buildings by problem
 */
export function installPlaytest(world: World, economy: Economy, shipping: Shipping, sea: OceanSystem) {
  let island = 'halcyon';
  const key = (x: number, z: number) => `${x},${z}`;
  const ring = (o: { x: number; z: number; w: number; d: number }) => {
    const c: [number, number][] = [];
    for (let i = o.x; i < o.x + o.w; i++) c.push([i, o.z - 1], [i, o.z + o.d]);
    for (let j = o.z; j < o.z + o.d; j++) c.push([o.x - 1, j], [o.x + o.w, j]);
    return c;
  };
  const near = ([x, z]: [number, number]): [number, number][] => [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]];

  /** Shortest free path from a building to the hub's walkway network. */
  function connect(b: { x: number; z: number; w: number; d: number }) {
    const hubs = [...world.buildings.values()].filter((h) => h.type === 'hub');
    const goal = new Set<string>();
    const q: [number, number][] = [];
    for (const h of hubs) for (const c of ring(h)) { goal.add(key(...c)); if (world.walkways.has(key(...c))) q.push(c); }
    for (let i = 0; i < q.length; i++) {
      for (const n of near(q[i])) if (world.walkways.has(key(...n)) && !goal.has(key(...n))) { goal.add(key(...n)); q.push(n); }
    }
    const prev = new Map<string, [number, number] | null>();
    const open: [number, number][] = [];
    for (const s of ring(b)) {
      const o = world.occupantAt(...s);
      if (world.map.tile(...s) && (!o || o.kind === 'walkway')) { prev.set(key(...s), null); open.push(s); }
    }
    let end: [number, number] | null = null;
    for (let i = 0; i < open.length && !end; i++) {
      if (goal.has(key(...open[i]))) { end = open[i]; break; }
      for (const n of near(open[i])) {
        const o = world.occupantAt(...n);
        if (prev.has(key(...n)) || !world.map.tile(...n) || (o && o.kind !== 'walkway')) continue;
        prev.set(key(...n), open[i]);
        open.push(n);
      }
    }
    if (!end) return -1;
    const path: [number, number][] = [];
    for (let c: [number, number] | null = end; c; c = prev.get(key(...c)) ?? null) path.push(c);
    return world.addWalkways(path);
  }

  let t = 0;
  const pt = {
    log: [] as string[],
    world,
    economy,
    shipping,
    sea,
    /** Switch which island build() and run() report on. */
    island(id: string) { island = id; },
    connect,
    build(type: string, n = 1, cx = 82, cz = 66) {
      const def = BUILDING_BY_ID[type];
      const tiles = [...world.map.tiles.values()].filter((tl) => tl.platform === island)
        .sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
      let placed = 0, reason = '';
      outer: for (const tl of tiles) {
        if (placed >= n) break;
        for (const rot of [0, 1]) {
          const r = world.check(def, tl.x, tl.z, rot);
          if (!r.ok) { reason = r.reason; if (/credits|storage|Unlocks/.test(r.reason)) break outer; continue; }
          const b = world.place(type, tl.x, tl.z, rot);
          if (b) { placed++; if (!economy.isConnected(b.uid)) connect(b); break; }
        }
      }
      pt.log.push(`${type} x${n} -> ${placed}${placed < n ? ` (${reason})` : ''}`);
      return placed;
    },
    run(minutes: number, every = 1) {
      const rows: string[] = [];
      for (let m = 0; m < minutes; m++) {
        const dip = (window as unknown as { dip?: { step(dt: number): void } }).dip;
        for (let i = 0; i < 600; i++) { economy.step(0.1); shipping.step(0.1); sea.step(0.1); dip?.step(0.1); }
        t++;
        if ((m + 1) % every) continue;
        const isl = economy.islands.get(island)!;
        const pop = economy.population();
        const sup = GOOD_IDS.filter((g) => isl.demandPerMin[g] > 0).map((g) => `${g.slice(0, 5)}:${Math.round(isl.supply[g] * 100)}`).join(' ');
        const st = GOOD_IDS.filter((g) => isl.storage[g] >= 1).map((g) => `${g.slice(0, 5)}:${Math.floor(isl.storage[g])}`).join(' ');
        const wf = Object.entries(isl.workforce).filter(([, v]) => v.req || v.avail).map(([k, v]) => `${k[0]}${v.avail}/${v.req}`).join(' ');
        const r = world.map.regionOf(island);
        rows.push(`t${t} sea=${Math.round(sea.health[r])}>${Math.round(sea.target[r])}${sea.blooming(r) ? '*' : ''} dmg=${sea.damaged.size} cr=${Math.round(world.credits)} net=${Math.round(economy.incomePerMin - economy.upkeepPerMin)} ` +
          `pop=${Object.values(pop).join('/')} wf[${wf}] sup[${sup}] st[${st}]`);
      }
      return rows.join('\n');
    },
    status() {
      const c: Record<string, number> = {};
      for (const a of economy.alerts()) {
        const k = `${world.buildings.get(a.uid)!.type}: ${economy.inspect(a.uid)!.status}`;
        c[k] = (c[k] ?? 0) + 1;
      }
      return c;
    },
  };
  (window as unknown as { pt: typeof pt }).pt = pt;
}
