import { BUILDINGS } from '../data/buildings';
import { PRODUCERS } from '../data/economy';
import type { Economy } from '../sim/economy';
import type { World } from '../world/world';

/**
 * Dev-only auto-player for balancing, on `window.bot` (dev builds only).
 * It plays one Shallows island the way a steady player would: follows the
 * economy's advice, keeps chains in ratio, adds services, hubs and houses,
 * and upgrades whenever it safely can. Use a separate save slot:
 *
 *   localhost:5173/?slot=bot
 *   bot.play(60)   // play 60 game minutes; returns a report every 5
 *   bot.miles      // the minute each tier first appeared
 */

interface Pt {
  build(type: string, n?: number, cx?: number, cz?: number): number;
  run(minutes: number, every?: number): string;
  status(): Record<string, number>;
}
interface Dip {
  standings(): { id: string; buildings: number; tier: string; pop: number }[];
}

export function installBot(world: World, economy: Economy, pt: Pt, dip: Dip, island = 'halcyon') {
  const byName = Object.fromEntries(BUILDINGS.map((b) => [b.name.toLowerCase(), b.id]));
  const all = () => [...world.buildings.values()].filter((b) => world.platformOf(b) === island);
  const count = (t: string) => all().filter((b) => b.type === t).length;
  let t = 0;
  const bot = {
    log: [] as string[],
    report: [] as string[],
    miles: {} as Record<string, number>,

    /** Producers for any input that downstream buildings use faster than it is made. */
    balanceChains(log: string[]) {
      const prod: Record<string, number> = {}, cons: Record<string, number> = {};
      for (const b of all()) {
        const d = PRODUCERS[b.type];
        if (!d) continue;
        prod[d.output] = (prod[d.output] ?? 0) + 60 / d.cycle;
        for (const [g, n] of Object.entries(d.inputs)) cons[g] = (cons[g] ?? 0) + (n as number) * 60 / d.cycle;
      }
      let built = 0;
      for (const [g, c] of Object.entries(cons)) {
        if ((prod[g] ?? 0) >= c * 0.95 || built >= 3) continue;
        const type = Object.keys(PRODUCERS).find((k) => PRODUCERS[k].output === g);
        if (type && pt.build(type, 1)) { built++; log.push(`chain:${type}`); }
      }
    },

    step() {
      const isl = economy.islands.get(island)!;
      const log: string[] = [];
      const tryB = (type: string, n = 1, cx?: number, cz?: number) => {
        const k = pt.build(type, n, cx, cz);
        if (k) log.push(`${type}x${k}`);
        return k;
      };
      const has = (era: Parameters<Economy['unlocked']>[0]) => economy.unlocked(era);
      economy.upgradeAll(island);
      const houses = all().filter((b) => /^housing/.test(b.type)).length;
      if (houses < 6) tryB('housing', 6 - houses);
      if (!count('desal')) tryB('desal');
      if (!count('press')) { tryB('kelp', 2); tryB('press'); }
      bot.balanceChains(log);
      for (const a of economy.advice(island).slice(0, 4)) {
        const m = a.text.match(/[Bb]uild (?:a|an|another) ([^.]+)\./);
        const id = m && byName[m[1].toLowerCase()];
        if (id) tryB(id);
      }
      if (houses >= 6 && count('commons') < Math.ceil(houses / 22)) tryB('commons');
      if (has('operators') && count('medBay') < Math.ceil(houses / 20)) tryB('medBay');
      if (has('specialists') && count('solar') < Math.ceil(houses / 9)) tryB('solar');
      if (has('visionaries') && count('transitHub') < Math.ceil(houses / 22)) tryB('transitHub');
      if (houses >= 8 && (isl.storage.scrap ?? 0) < 12 && count('dredge') < 1 + houses / 12) tryB('dredge');
      if (has('operators') && (isl.storage.alloy ?? 0) < 12 && count('recycler') < 1 + houses / 14) tryB('recycler');
      // A new hub beside buildings whose output waits for drones, as a player would.
      const waiting = economy.alerts().map((a) => world.buildings.get(a.uid)!).filter((b) => economy.inspect(b.uid)?.status?.includes('waiting for a drone'));
      if (waiting.length >= 4 || all().length > count('hub') * 45) tryB('hub', 1, waiting[0]?.x, waiting[0]?.z);
      for (const [tier, v] of Object.entries(isl.workforce)) if (v.req > v.avail && (tier === 'settlers' || tier === 'operators')) tryB('housing', 3);
      const net = economy.incomePerMin - economy.upkeepPerMin;
      if (world.credits > 2500 && net > -40 && !economy.advice(island).length) tryB('housing', Math.min(8, Math.floor(world.credits / 1500)));

      pt.run(1, 1);
      t++;
      const pop = economy.population();
      for (const k of ['operators', 'specialists', 'visionaries'] as const) if (pop[k] > 0 && !bot.miles[k]) bot.miles[k] = t;
      bot.log.push(`${t}: ${log.join(' ')}`);
      if (t % 5 === 0) {
        const rivals = dip.standings().filter((r) => r.id !== 'player').map((r) => `${r.id.slice(0, 4)}:${r.buildings}b ${r.tier.slice(0, 4)} ${r.pop}`);
        bot.report.push(`t${t} cr=${Math.round(world.credits)} net=${Math.round(net)} bld=${all().length} pop=${pop.settlers}/${pop.operators}/${pop.specialists}/${pop.visionaries} | ${rivals.join(' ')}`);
      }
    },

    play(minutes: number) {
      const from = bot.report.length;
      for (let i = 0; i < minutes; i++) bot.step();
      return bot.report.slice(from).join('\n');
    },
  };
  (window as unknown as { bot: typeof bot }).bot = bot;
}
