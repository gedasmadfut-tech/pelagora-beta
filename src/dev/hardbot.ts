import { BUILDING_BY_ID, regionsOf } from '../data/buildings';
import { PRODUCERS } from '../data/economy';
import type { Good } from '../data/goods';
import type { Economy } from '../sim/economy';
import type { Shipping } from '../sim/shipping';
import type { OceanSystem } from '../sim/ocean';
import type { World } from '../world/world';

/**
 * Dev-only "try-hard" auto-player on `window.hard` (dev builds only). Unlike
 * `bot`, it plays the way a strong player would: production is sized to real
 * demand (houses plus downstream chains), houses only grow when needs are
 * met, services go where houses report them missing, Ember Reach is settled
 * for Rare Earths and Coffee and linked by freighters, and it uses diplomacy
 * (contracts, requests, treaties, gifts, Council votes, auctions, claims).
 *
 *   ?slot=hard, then hard.play(10)   // ten game minutes
 *   hard.miles                        // first minute of each milestone
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Pt {
  build(type: string, n?: number, cx?: number, cz?: number): number;
  run(minutes: number, every?: number): string;
  island(id: string): void;
  connect(b: unknown): number;
}

const SERVICE: Record<string, Record<string, string>> = {
  shallows: { 'Commons Hall': 'commons', 'Med Bay': 'medBay', 'Transit Hub': 'transitHub', Power: 'solar' },
  ember: { 'Prayer Spire': 'prayerSpire', 'Vent Clinic': 'clinic', Power: 'ventTap' },
};
const HOUSE: Record<string, string> = { shallows: 'housing', ember: 'reefHut' };
const HOME: Record<string, [string, number, number]> = { shallows: ['halcyon', 83, 66], ember: ['cinder', 265, 70] };
/** Where deposit- or fertility-bound buildings must go. */
const SITE: Record<string, [string, number, number][]> = {
  sifter: [['ashfall', 322, 33], ['kettle', 321, 105]],
  coffeeFarm: [['ashfall', 322, 33], ['kettle', 321, 105]],
};
/** Goods the Shallows import from Ember Reach. */
const IMPORTS: Good[] = ['rareEarths', 'heirloomCoffee'];

export function installHardBot(world: World, economy: Economy, shipping: Shipping, sea: OceanSystem, pt: Pt, dip: any) {
  let t = 0;
  const on = (island: string) => [...world.buildings.values()].filter((b) => world.platformOf(b) === island);
  const count = (island: string, type: string) => on(island).filter((b) => b.type === type).length;

  function place(region: string, type: string, n = 1, near?: { x: number; z: number }) {
    for (const [id, x, z] of SITE[type] ?? []) {
      if (dip.owner(id) !== 'player') continue;
      pt.island(id);
      if (!count(id, 'hub')) pt.build('hub', 1, x, z);
      const k = pt.build(type, n, x, z);
      if (k) { hard.log.push(`${t} ${id}:${type}x${k}`); return k; }
    }
    const [id, cx, cz] = HOME[region];
    pt.island(id);
    const k = pt.build(type, n, near?.x ?? cx, near?.z ?? cz);
    if (k) hard.log.push(`${t} ${id}:${type}x${k}`);
    return k;
  }

  /** A new hub on the free spot farthest from the island's other hubs, as a player spreads them. */
  function hubFar(island: string) {
    const hubs = on(island).filter((b) => b.type === 'hub');
    const def = BUILDING_BY_ID.hub;
    let best: { x: number; z: number; d: number } | null = null;
    for (const tl of world.map.tiles.values()) {
      if (tl.platform !== island || (tl.x + tl.z) % 2) continue;
      const d = Math.min(...hubs.map((h) => Math.hypot(h.x - tl.x, h.z - tl.z)), 99);
      if (d < 9 || d > 16 || (best && d <= best.d)) continue;
      if (!world.check(def, tl.x, tl.z, 0).ok) continue;
      best = { x: tl.x, z: tl.z, d };
    }
    if (!best) return 0;
    pt.island(island);
    const k = pt.build('hub', 1, best.x, best.z);
    if (k) hard.log.push(`${t} ${island}:hub far`);
    return k;
  }

  /** What each good needs per minute on an island, and what is made there. */
  function ledger(island: string) {
    const isl = economy.islands.get(island)!;
    const req: Partial<Record<Good, number>> = {}, prod: Partial<Record<Good, number>> = {};
    for (const [g, v] of Object.entries(isl.demandPerMin)) if (v > 0) req[g as Good] = v as number;
    for (const b of on(island)) {
      const d = PRODUCERS[b.type];
      if (!d) continue;
      prod[d.output] = (prod[d.output] ?? 0) + 60 / d.cycle;
      for (const [g, n] of Object.entries(d.inputs)) req[g as Good] = (req[g as Good] ?? 0) + (n as number) * 60 / d.cycle;
    }
    return { isl, req, prod };
  }

  function produce(region: string, island: string, extra: Partial<Record<Good, number>> = {}) {
    const { isl, req, prod } = ledger(island);
    for (const [g, v] of Object.entries(extra)) req[g as Good] = (req[g as Good] ?? 0) + (v as number);
    let built = 0;
    const short = Object.entries(req)
      .map(([g, r]) => [g as Good, (prod[g as Good] ?? 0) / Math.max(0.01, r as number)] as const)
      .filter(([, ratio]) => ratio < 1.12)
      .sort((a, b) => a[1] - b[1]);
    for (const [g] of short) {
      if (built >= 4) break;
      const type = Object.keys(PRODUCERS).find((k) => PRODUCERS[k].output === g && regionsOf(BUILDING_BY_ID[k]).includes(region as never));
      if (!type || economy.lockedReason(type)) continue;
      void isl;
      built += place(region, type, 1);
    }
  }

  const lastService = new Map<string, number>();
  function services(region: string, island: string) {
    const done = new Set<string>();
    for (const [k, at] of lastService) if (t - at < 2 && k.startsWith(island)) done.add(k.split(':')[1]);
    const mark = (type: string) => { done.add(type); lastService.set(`${island}:${type}`, t); };
    const needy = new Map<string, { x: number; z: number }[]>();
    for (const b of on(island)) {
      if (!/^housing|reefHut|ventHouse/.test(b.type)) continue;
      const st = economy.inspect(b.uid)?.status ?? '';
      if (st.includes('No walkway')) { pt.connect(b); continue; }
      for (const [name, type] of Object.entries(SERVICE[region])) {
        if (!st.includes(name)) continue;
        if (!needy.has(type)) needy.set(type, []);
        needy.get(type)!.push(b);
      }
    }
    // One per service per minute, at the middle of the houses that lack it.
    for (const [type, hs] of needy) {
      if (done.has(type) && type !== 'medBay' && type !== 'commons') continue;
      const c = { x: Math.round(hs.reduce((a, b) => a + b.x, 0) / hs.length), z: Math.round(hs.reduce((a, b) => a + b.z, 0) / hs.length) };
      mark(type);
      place(region, type, hs.length > 12 ? 2 : 1, c);
    }
    // Producers without power or drones.
    for (const a of economy.alerts()) {
      const b = world.buildings.get(a.uid);
      if (!b || world.platformOf(b) !== island) continue;
      const st = economy.inspect(a.uid)?.status ?? '';
      if (/power/i.test(st) && !done.has('power')) { mark('power'); place(region, region === 'ember' ? 'ventTap' : 'solar', 1, b); }
      if (/waiting for a drone/.test(st) && !done.has('hub')) { mark('hub'); place(region, 'hub', 1, b); }
      if (/No walkway/.test(st)) pt.connect(b);
    }
  }

  function grow(region: string, island: string, batch: number) {
    const { isl } = ledger(island);
    const basicOk = Object.entries(isl.demandPerMin).every(([g, v]) => !(v as number) || isl.supply[g as Good] >= 0.9 || IMPORTS.includes(g as Good) && region === 'shallows' && !shipping.routes.length);
    const base = region === 'ember' ? isl.workforce.reefborn : isl.workforce.settlers;
    const baseShort = base.req > base.avail * 0.95;
    const wfShort = Object.values(isl.workforce).some((v) => v.req > v.avail * 0.95);
    const net = economy.incomePerMin - economy.upkeepPerMin;
    if (baseShort && world.credits > 300) place(region, HOUSE[region], Math.max(batch, Math.ceil((base.req - base.avail) / 8)));
    else if ((basicOk || wfShort || world.credits > 4000) && world.credits > 1200 && net > -60) place(region, HOUSE[region], batch);
    if (on(island).length > count(island, 'hub') * 42) place(region, 'hub', 1);
  }

  function ocean(region: string) {
    const r = region as 'shallows' | 'ember';
    if (t % 6 || sea.health[r] >= 58) return;
    for (const type of ['filtration', 'kelpForest', 'reefRestorer']) if (!economy.lockedReason(type) && regionsOf(BUILDING_BY_ID[type]).includes(r)) { if (place(region, type, 1)) return; }
  }

  function trade() {
    const ember = economy.unlocked('reefborn');
    if (!ember) return;
    if (!count('halcyon', 'pier')) place('shallows', 'pier', 1);
    if (!count('cinder', 'hub')) place('ember', 'hub', 1);
    if (!count('cinder', 'pier')) place('ember', 'pier', 1);
    if (!shipping.routes.length && shipping.dockOf('halcyon') && shipping.dockOf('cinder')) {
      const id = shipping.addRoute();
      shipping.addStop(id, 'halcyon');
      shipping.addStop(id, 'cinder');
      for (const g of ['alloy', 'smartGlass'] as Good[]) { shipping.toggleGood(id, 0, 'load', g); shipping.toggleGood(id, 1, 'unload', g); }
      for (const g of IMPORTS) { shipping.toggleGood(id, 1, 'load', g); shipping.toggleGood(id, 0, 'unload', g); }
      hard.log.push(`${t} route set`);
    }
    const route = shipping.routes[0];
    for (const [id, x, z] of SITE.sifter) {
      if (dip.owner(id) !== 'player' || !route) continue;
      pt.island(id);
      if (!count(id, 'hub')) pt.build('hub', 1, x, z);
      if (!shipping.dockOf(id)) { pt.build('pier', 1, x, z); continue; }
      if (route.stops.some((st) => st.island === id)) continue;
      shipping.addStop(route.id, id);
      const i = route.stops.length - 1;
      shipping.toggleGood(route.id, i, 'load', 'rareEarths');
      shipping.toggleGood(route.id, i, 'load', 'coffeeCherries');
      if (!route.stops[1].unload.includes('coffeeCherries')) shipping.toggleGood(route.id, 1, 'unload', 'coffeeCherries');
      hard.log.push(`${t} route +${id}`);
    }
    if (route && shipping.ships.length < 2 + Math.floor(t / 40) && world.credits > 6000) {
      if (shipping.buyShip().ok) shipping.assign(shipping.ships[shipping.ships.length - 1].id, route.id);
    }
  }

  function diplomacy() {
    const isl = economy.islands.get('halcyon')!;
    for (const o of [...dip.offers]) {
      const useful = o.kind === 'import' ? isl.supply[o.good as Good] < 0.95 || (isl.storage[o.good as Good] ?? 0) < 10 : (economy.islands.get(o.island)?.storage[o.good as Good] ?? 0) > o.amount * 0.4;
      if (useful && dip.accept(o.id).ok) { hard.stats.contracts++; hard.log.push(`${t} contract ${o.kind} ${o.good}`); }
      else dip.decline(o.id);
    }
    for (const f of ['halvorsen', 'choir', 'harbors']) {
      const r = dip.rivals[f];
      if (r.request && dip.fulfil(f).ok) hard.stats.requests++;
      for (const kind of ['trade', 'alliance']) if (dip.signTreaty(f, kind).ok) { hard.stats.treaties++; hard.log.push(`${t} ${kind} with ${f}`); }
      if (r.attitude < 15 && world.credits > dip.giftCost(f) * 4 && !dip.giftWait(f) && dip.gift(f).ok) hard.stats.gifts++;
    }
    // Council: back what helps a growing city; buy a vote when it is cheap.
    if (dip.vote && !dip.vote.stance) {
      const want: Record<string, 'for' | 'against'> = { dredgingTax: 'against', openShipping: 'for', reefProtection: 'for', freePort: 'for', moratorium: 'against', housingBond: 'for' };
      dip.setStance(want[dip.vote.resolution] ?? 'for');
    }
    if (dip.vote?.stance && dip.voteCost() < dip.mandate * 0.15) { if (dip.buyVote().ok) hard.stats.votes++; }
    if (dip.auction && dip.auction.leader !== 'player' && dip.nextBid() < dip.mandate * 0.5) { if (dip.bid().ok) hard.stats.bids++; }
    // Claim free Shallows land near home once Mandate allows it.
    const order = [...world.map.platforms].sort((a, b) => Number(SITE.sifter.some(([id]) => id === b.id)) - Number(SITE.sifter.some(([id]) => id === a.id)));
    for (const p of order) {
      if (dip.owner(p.id) || dip.claimCost() > dip.available()) continue;
      if (dip.claim(p.id).ok) { hard.stats.claims++; hard.log.push(`${t} claimed ${p.id}`); }
    }
    // Rare Earths and Coffee only grow on Ashfall and Kettle: buy them out.
    if (economy.unlocked('reefborn')) for (const p of ['ashfall', 'kettle']) {
      const o = dip.owner(p);
      if (o && o !== 'player' && world.credits > dip.sharePrice(p) + 1500 && dip.buyShare(p).ok) { hard.stats.shares++; hard.log.push(`${t} share ${p}`); }
      if (dip.owner(p) === 'player' && !hard.miles[`own_${p}`]) hard.miles[`own_${p}`] = t;
    }
    // Share dividends with spare cash.
    if (world.credits > 40000) for (const p of world.map.platforms) {
      const o = dip.owner(p.id);
      if (o && o !== 'player' && dip.buyShare(p.id).ok) { hard.stats.shares++; break; }
    }
  }

  const hard = {
    log: [] as string[],
    report: [] as string[],
    miles: {} as Record<string, number>,
    stats: { contracts: 0, requests: 0, treaties: 0, gifts: 0, votes: 0, bids: 0, claims: 0, shares: 0 },
    step() {
      economy.upgradeAll('halcyon');
      if (economy.unlocked('reefborn')) economy.upgradeAll('cinder');
      // Shallows: the steady bot runs Halcyon (and advances the clock).
      const shallowsBot = (window as unknown as { bot: { step(): void } }).bot;
      const st = economy.islands.get('halcyon')!.storage;
      if (economy.unlocked('specialists') && (st.smartGlass ?? 0) < 15 && count('halcyon', 'glassworks') < 2 + count('halcyon', 'housing3') / 15) place('shallows', 'glassworks', 1);
      ocean('shallows');
      if (on('halcyon').length > count('halcyon', 'hub') * 35) hubFar('halcyon');
      // Like a player reading the advisor: missing services, and drones that can't keep up.
      if (t % 2 === 0) services('shallows', 'halcyon');
      const logi = economy.islandLogistics('halcyon');
      if (t % 3 === 0 && logi.worst.load > 1.05) {
        const busy = world.buildings.get(logi.worst.uid);
        if (busy) place('shallows', 'hub', 1, busy);
      }
      // Building materials are never "demanded" by houses: keep a stock (upgrades need Alloy too).
      const hs = economy.islands.get('halcyon')!.storage;
      if (economy.unlocked('operators') && (hs.alloy ?? 0) < 20 && count('halcyon', 'recycler') < 2 + count('halcyon', 'housing2') / 10) place('shallows', 'recycler', 1);
      if ((hs.scrap ?? 0) < 20 && count('halcyon', 'dredge') < 2 + count('halcyon', 'recycler')) place('shallows', 'dredge', 1);
      if (count('cinder', 'hub') && on('cinder').length > count('cinder', 'hub') * 28) hubFar('cinder');
      // Read the alerts like a player: reconnect anything cut off from its hub.
      for (const id of ['halcyon', ...SITE.sifter.map(([i]) => i), 'cinder']) for (const b of on(id)) if (!economy.isConnected(b.uid)) { pt.island(id); pt.connect(b); }
      const sw = economy.islands.get('halcyon')!.workforce.settlers;
      if (sw.req > sw.avail * 0.92 && world.credits > 400) place('shallows', 'housing', 2 + Math.ceil(Math.max(0, sw.req - sw.avail * 0.92) / 9));
      // Ember Reach, once open: residents for its workforce, and exports for the Shallows.
      if (economy.unlocked('reefborn')) {
        trade();
        if (count('cinder', 'hub')) {
          const eh = on('cinder').filter((b) => b.type === 'reefHut' || b.type === 'ventHouse').length;
          if (eh < 6) place('ember', 'reefHut', 6 - eh);
          const exp: Partial<Record<Good, number>> = {};
          const sh = economy.islands.get('halcyon')!;
          for (const g of IMPORTS) exp[g] = Math.max(0.6, (sh.demandPerMin[g] ?? 0) + (g === 'rareEarths' ? count('halcyon', 'waferPlant') * 1 : 0));
          if (economy.unlocked('visionaries') || economy.unlocked('specialists')) produce('ember', 'cinder', exp);
          services('ember', 'cinder');
          grow('ember', 'cinder', 3);
        }
      }
      // Rare Earths as soon as there is a seam to sift.
      if (economy.unlocked('reefborn') && SITE.sifter.some(([id]) => dip.owner(id) === 'player') && count('ashfall', 'sifter') + count('kettle', 'sifter') < 2 + count('halcyon', 'waferPlant')) place('ember', 'sifter', 1);
      if (economy.unlocked('visionaries') && count('halcyon', 'chipFab') < count('halcyon', 'waferPlant')) place('shallows', 'chipFab', 1);
      // Visionaries need Wafers and Chips even before any house asks for them.
      if (economy.unlocked('visionaries') && count('halcyon', 'waferPlant') < 1 + Math.floor(count('halcyon', 'housing4') / 12)) place('shallows', 'waferPlant', 1);
      if (t % 2 === 0) diplomacy();
      pt.island('halcyon');
      shallowsBot.step();
      t++;
      const pop = economy.population();
      for (const k of ['operators', 'specialists', 'visionaries', 'reefborn', 'ventkeepers'] as const) if (pop[k] > 0 && !hard.miles[k]) hard.miles[k] = t;
      if (dip.charter && !hard.miles.charter) hard.miles.charter = t;
      if (t % 10 === 0) {
        const s = dip.standings().map((r: any) => `${r.id.slice(0, 4)}:${r.tier.slice(0, 4)}/${r.pop}`).join(' ');
        hard.report.push(`m${t} cr=${Math.round(world.credits)} net=${Math.round(economy.incomePerMin - economy.upkeepPerMin)} mand=${Math.round(dip.mandate)} b=${on('halcyon').length}+${on('cinder').length} pop=${Object.values(pop).join('/')} sea=${Math.round(sea.health.shallows)} | ${s}`);
      }
    },
    play(minutes: number) {
      const from = hard.report.length;
      for (let i = 0; i < minutes && !(hard.miles.charter && i > 0 && false); i++) hard.step();
      return hard.report.slice(from).join('\n');
    },
  };
  (window as unknown as { hard: typeof hard }).hard = hard;
}
