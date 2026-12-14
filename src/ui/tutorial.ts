import * as THREE from 'three';
import { CELL } from '../config';
import type { World } from '../world/world';
import type { Economy } from '../sim/economy';
import type { StrategyCamera } from '../render/camera';
import type { Builder } from '../input/builder';
import './tutorial.css';

/**
 * The first-game tour: a handful of steps, each one short line, with a ring around
 * the thing to look at or press. Steps that ask for an action wait until the player
 * has done it in the real game, then move on by themselves.
 */

interface Deps {
  world: World;
  economy: Economy;
  cam: StrategyCamera;
  builder: Builder;
  /** Storage key for this save's tour progress. */
  key: string;
}

type Target = { x: number; y: number; r: number } | { rect: DOMRect } | null;

interface Step {
  title: string;
  text: string;
  /** Where to point. Null centres the card with nothing ringed. */
  target(): Target;
  /** Darken everything but the target (for "look at this" steps). */
  dim?: boolean;
  /** A button that moves on; steps without one wait for done(). */
  next?: string;
  done?(): boolean;
  progress?(): [number, number];
  /** Runs once when the step opens, e.g. to frame the camera. */
  enter?(): void;
  /** Shown instead of text while the player is in the middle of the action. */
  doing?(): string | null;
}

const HOUSES = 3;
const ICON_DRAG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>';
const ICON_WHEEL = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/></svg>';

export class Tutorial {
  private root = document.createElement('div');
  private spot = document.createElement('div');
  private card = document.createElement('div');
  private steps: Step[];
  private i = -1;
  private timer = 0;
  private camStart = { x: 0, z: 0, d: 0 };
  private advancing = false;

  constructor(private d: Deps) {
    this.root.className = 'tut';
    this.spot.className = 'tut-spot';
    this.card.className = 'tut-card';
    this.root.append(this.spot, this.card);
    this.card.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-tut]');
      if (!b) return;
      if (b.dataset.tut === 'next') this.go(this.i + 1);
      if (b.dataset.tut === 'skip') this.finish(false);
    });
    this.steps = this.makeSteps();
  }

  /** The saved step, if a tour was under way when the page closed. */
  static resumeStep(key: string): number | null {
    const v = localStorage.getItem(key);
    if (v === null || v === 'done') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  /** Offer the tour (step 0), or pick up where it was left. */
  start(at = 0) {
    document.body.append(this.root);
    this.go(at);
    this.timer = window.setInterval(() => this.tick(), 120);
    window.addEventListener('resize', this.place);
  }

  private makeSteps(): Step[] {
    const { world, economy, cam, builder } = this.d;
    const count = (type: string, connected = false) => {
      let n = 0;
      for (const b of world.buildings.values()) if (b.type === type && (!connected || economy.isConnected(b.uid))) n++;
      return n;
    };
    const hub = () => [...world.buildings.values()].find((b) => b.type === 'hub');
    const screen = (x: number, z: number) => {
      const p = new THREE.Vector3(x, 1, z).project(cam.camera);
      return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight, behind: p.z > 1 };
    };
    /** A ring around the hub, `cells` cells out from its centre, sized to the view. */
    const hubSpot = (cells: number): Target => {
      const h = hub();
      if (!h) return null;
      const cx = (h.x + h.w / 2) * CELL, cz = (h.z + h.d / 2) * CELL;
      const c = screen(cx, cz);
      if (c.behind) return null;
      let r = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const e = screen(cx + dx * cells * CELL, cz + dz * cells * CELL);
        r = Math.max(r, Math.hypot(e.x - c.x, e.y - c.y));
      }
      return { x: c.x, y: c.y, r: Math.min(r, Math.min(innerWidth, innerHeight) * 0.42) };
    };
    /** Bring the hub into a comfortable view for the step. */
    const frameHub = (dist: number) => {
      const h = hub();
      if (h) cam.glideTo((h.x + h.w / 2) * CELL, (h.z + h.d / 2) * CELL, dist);
    };
    const el = (sel: string): Target => {
      const e = document.querySelector<HTMLElement>(sel);
      if (!e || !e.offsetParent) return null;
      return { rect: e.getBoundingClientRect() };
    };
    const placing = (id: string) => builder.mode.kind === 'place' && builder.mode.def.id === id;
    const walking = () => builder.mode.kind === 'walkway';

    return [
      {
        title: 'Welcome to Pelagora',
        text: 'Want a quick tour?',
        target: () => null,
        dim: true,
      },
      {
        title: 'Look around',
        text: `<span class="tut-how">${ICON_DRAG}Right-drag or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move</span><span class="tut-how">${ICON_WHEEL}Scroll to zoom</span>`,
        target: () => null,
        done: () => {
          const moved = Math.hypot(cam.focus.x - this.camStart.x, cam.focus.z - this.camStart.z);
          return moved > 8 || Math.abs(cam.distance - this.camStart.d) > this.camStart.d * 0.15;
        },
      },
      {
        title: 'Your hub',
        text: 'Drones carry goods from here.',
        target: () => hubSpot(2.6),
        enter: () => frameHub(60),
        dim: true,
        next: 'Next',
      },
      {
        title: `Build ${HOUSES} houses`,
        text: 'Pick the house, then click the ground.',
        enter: () => frameHub(110),
        target: () => (placing('housing') ? hubSpot(9) : el('.tile[data-id="housing"]')),
        doing: () => (placing('housing') ? 'Click near the hub. <kbd>R</kbd> turns it.' : null),
        progress: () => [Math.min(HOUSES, count('housing')), HOUSES],
        done: () => count('housing') >= HOUSES,
      },
      {
        title: 'Connect them',
        text: 'Pick Walkway, then drag from the hub to each house.',
        target: () => (walking() ? hubSpot(9) : el('.tool[aria-label^="Walkway"]')),
        doing: () => (walking() ? 'Drag a path from the hub to the houses.' : null),
        progress: () => [Math.min(HOUSES, count('housing', true)), HOUSES],
        done: () => count('housing', true) >= Math.min(HOUSES, count('housing')),
      },
      {
        title: 'Add water',
        text: 'Build a Desalinator, then connect it too.',
        target: () => (placing('desal') || walking() ? hubSpot(9) : el('.tile[data-id="desal"]')),
        doing: () => (placing('desal') ? 'Click a free spot near your houses.' : walking() ? 'Drag a walkway to the Desalinator.' : null),
        progress: () => [Math.min(1, count('desal', true)), 1],
        done: () => count('desal', true) >= 1,
      },
      {
        title: 'People move in!',
        text: 'Give them what they need, and they grow.',
        target: () => el('.cell.pop'),
        dim: true,
        next: 'Next',
      },
      {
        title: 'Your next steps',
        text: 'Follow these goals.',
        target: () => el('.panel.goals'),
        dim: true,
        next: 'Play!',
      },
    ];
  }

  private go(n: number) {
    if (n >= this.steps.length) return this.finish(true);
    this.i = n;
    this.advancing = false;
    localStorage.setItem(this.d.key, String(n));
    this.camStart = { x: this.d.cam.focus.x, z: this.d.cam.focus.z, d: this.d.cam.distance };
    // Each step starts clean: put down whatever the last step had in hand.
    this.d.builder.setMode({ kind: 'select' });
    this.steps[n].enter?.();
    this.render();
    this.card.classList.remove('in');
    void this.card.offsetWidth;
    this.card.classList.add('in');
  }

  private render() {
    const s = this.steps[this.i];
    const total = this.steps.length - 1;
    const dots = this.i === 0 ? '' : `<div class="tut-dots">${Array.from({ length: total }, (_, k) => `<i class="${k < this.i ? 'on' : ''}"></i>`).join('')}</div>`;
    const buttons = this.i === 0
      ? `<div class="tut-btns"><button class="tut-btn" data-tut="next" type="button">Show me</button><button class="tut-btn ghost" data-tut="skip" type="button">No thanks</button></div>`
      : s.next ? `<div class="tut-btns"><button class="tut-btn" data-tut="next" type="button">${s.next}</button></div>` : '';
    const skip = this.i === 0 ? '' : `<button class="tut-x" data-tut="skip" type="button" aria-label="End the tour">Skip tour</button>`;
    this.card.innerHTML = `${skip}${dots}<div class="tut-title">${s.title}</div><div class="tut-text" data-text>${s.text}</div><div class="tut-prog" data-prog hidden></div>${buttons}`;
    this.card.dataset.wait = s.next || this.i === 0 ? '' : '1';
    this.tick();
  }

  private tick = () => {
    if (this.i < 0) return;
    const s = this.steps[this.i];
    const text = this.card.querySelector<HTMLElement>('[data-text]');
    const doing = s.doing?.() ?? null;
    const want = doing ?? s.text;
    if (text && text.innerHTML !== want) text.innerHTML = want;
    const prog = this.card.querySelector<HTMLElement>('[data-prog]');
    if (prog && s.progress) {
      const [a, b] = s.progress();
      prog.hidden = false;
      prog.innerHTML = Array.from({ length: b }, (_, k) => `<i class="${k < a ? 'on' : ''}"></i>`).join('');
    }
    this.place();
    if (!this.advancing && s.done?.()) {
      this.advancing = true;
      this.card.classList.add('done');
      window.setTimeout(() => { this.card.classList.remove('done'); this.go(this.i + 1); }, 900);
    }
  };

  /** Put the ring on the target and the card beside it. */
  private place = () => {
    if (this.i < 0) return;
    const s = this.steps[this.i];
    const t = s.target();
    this.root.classList.toggle('dim', !!s.dim);
    let cx = innerWidth / 2, cy = innerHeight / 2, hw = 0, hh = 0;
    if (t && 'rect' in t) {
      const pad = 8;
      cx = t.rect.left + t.rect.width / 2; cy = t.rect.top + t.rect.height / 2;
      hw = t.rect.width / 2 + pad; hh = t.rect.height / 2 + pad;
      Object.assign(this.spot.style, { left: `${cx - hw}px`, top: `${cy - hh}px`, width: `${hw * 2}px`, height: `${hh * 2}px`, borderRadius: '12px' });
    } else if (t) {
      cx = t.x; cy = t.y; hw = hh = t.r;
      Object.assign(this.spot.style, { left: `${cx - hw}px`, top: `${cy - hh}px`, width: `${hw * 2}px`, height: `${hh * 2}px`, borderRadius: '50%' });
    }
    this.spot.classList.toggle('off', !t);
    // The card sits above or below the target, whichever has room; centred with no target.
    const cw = this.card.offsetWidth, ch = this.card.offsetHeight, gap = 22;
    let x: number, y: number;
    if (!t) {
      x = innerWidth / 2 - cw / 2;
      y = s.dim ? innerHeight / 2 - ch / 2 : innerHeight - ch - 210;
    } else {
      x = cx - cw / 2;
      y = cy > innerHeight * 0.5 ? cy - hh - gap - ch : cy + hh + gap;
    }
    x = Math.max(12, Math.min(innerWidth - cw - 12, x));
    y = Math.max(70, Math.min(innerHeight - ch - 12, y));
    this.card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  };

  private finish(completed: boolean) {
    localStorage.setItem(this.d.key, 'done');
    clearInterval(this.timer);
    window.removeEventListener('resize', this.place);
    this.i = -1;
    if (completed) {
      this.card.innerHTML = `<div class="tut-title">You're ready</div><div class="tut-text">Grow your city.</div>`;
      this.root.classList.remove('dim');
      this.spot.classList.add('off');
      this.card.style.transform = `translate(${Math.round(innerWidth / 2 - this.card.offsetWidth / 2)}px, ${Math.round(innerHeight / 2 - 60)}px)`;
      this.card.classList.add('bye');
      window.setTimeout(() => this.root.remove(), 1800);
    } else this.root.remove();
  }
}
