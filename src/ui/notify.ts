import { GL } from './icons';

/**
 * Two ways the game talks to the player:
 *
 *  - The message feed (right edge, under the clock): cards for things that
 *    happened or need doing. Each has a coloured icon, a small source label, a
 *    headline and one line of detail, and a thin timer line. Hovering pauses
 *    it; a click dismisses it. The same message twice bumps a counter instead
 *    of stacking a copy. At most three show at once, each for about as long
 *    as it takes to read (2.5 s plus a quarter second a word).
 *  - The quick line (just above the build menu): short replies to the
 *    player's own action ("Not enough credits"), gone in a moment.
 */

export type NoteKind = 'bad' | 'good' | 'info';

const KICKER: Record<NoteKind, string> = { bad: 'Attention', good: 'Progress', info: 'Advisor' };
const GLYPH: Record<NoteKind, string> = { bad: GL.warn, good: GL.check, info: GL.flag };
const MAX = 3;

interface Card { key: string; el: HTMLElement; timer: number; left: number; count: number; last: number }

let feed: HTMLElement | null = null;
let quick: HTMLElement | null = null;
let quickTimer = 0;
const cards: Card[] = [];

function host() {
  if (!feed) {
    feed = document.createElement('div');
    feed.className = 'feed';
    feed.setAttribute('role', 'log');
    feed.setAttribute('aria-live', 'polite');
    document.body.appendChild(feed);
    quick = document.createElement('div');
    quick.className = 'quick-line';
    quick.setAttribute('role', 'status');
    document.body.appendChild(quick);
  }
  return feed;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Splits a message into a headline and detail the reader can scan. */
function shape(text: string): { title: string; body: string; meter?: number } {
  // "Kelp Tea is short (0%): build a Tea Dryer."
  const short = text.match(/^(.+?) is short \((\d+)%\): (.+?)\.?$/);
  if (short) {
    const fix = short[3].charAt(0).toUpperCase() + short[3].slice(1);
    return { title: `${short[1]} is running out`, body: `${fix}.`, meter: Number(short[2]) / 100 };
  }
  // First sentence, or the part before a colon, becomes the headline.
  const colon = text.indexOf(': ');
  if (colon > 6 && colon < 60) return { title: text.slice(0, colon), body: text.slice(colon + 2) };
  const dot = text.search(/[.!] /);
  if (dot > 6 && dot < 70) return { title: text.slice(0, dot + 1), body: text.slice(dot + 2) };
  return { title: text, body: '' };
}

export function notify(text: string, kind: NoteKind = 'info', ms = 7000, source?: string) {
  const root = host();
  const key = `${kind}|${text}`;
  const same = cards.find((c) => c.key === key);
  if (same) {
    same.count++;
    same.left = Math.max(same.left, ms);
    same.el.querySelector('.feed-count')!.textContent = `×${same.count}`;
    same.el.classList.remove('bump');
    void same.el.offsetWidth;
    same.el.classList.add('bump');
    return;
  }
  const { title, body, meter } = shape(text);
  const words = `${title} ${body}`.split(/\s+/).length;
  ms = Math.min(ms, 2500 + words * 260);
  const el = document.createElement('div');
  el.className = `feed-card k-${kind}`;
  el.innerHTML = `
    <span class="feed-icon">${GLYPH[kind]}</span>
    <div class="feed-text">
      <div class="feed-kicker">${esc(source ?? KICKER[kind])}<span class="feed-count"></span></div>
      <div class="feed-title">${esc(title)}</div>
      ${body ? `<div class="feed-body">${esc(body)}</div>` : ''}
      ${meter != null ? `<div class="feed-meter"><b><i style="width:${Math.max(3, Math.round(meter * 100))}%"></i></b><span>${Math.round(meter * 100)}% supplied</span></div>` : ''}
    </div>
    <span class="feed-time"><i></i></span>`;
  root.prepend(el);
  requestAnimationFrame(() => el.classList.add('in'));
  const card: Card = { key, el, timer: 0, left: ms, count: 1, last: performance.now() };
  cards.unshift(card);
  const bar = el.querySelector('.feed-time i') as HTMLElement;
  let paused = false;
  el.addEventListener('mouseenter', () => { paused = true; });
  el.addEventListener('mouseleave', () => { paused = false; card.last = performance.now(); });
  el.addEventListener('click', () => dismiss(card));
  const total = ms;
  const tick = () => {
    if (!el.isConnected) return;
    const now = performance.now();
    if (!paused) card.left -= now - card.last;
    card.last = now;
    bar.style.transform = `scaleX(${Math.max(0, card.left / total)})`;
    if (card.left <= 0) { dismiss(card); return; }
    card.timer = requestAnimationFrame(tick);
  };
  card.timer = requestAnimationFrame(tick);
  while (cards.length > MAX) dismiss(cards[cards.length - 1]);
}

function dismiss(card: Card) {
  const i = cards.indexOf(card);
  if (i < 0) return;
  cards.splice(i, 1);
  cancelAnimationFrame(card.timer);
  card.el.classList.remove('in');
  card.el.classList.add('out');
  setTimeout(() => card.el.remove(), 320);
}

/** A short reply to the player's own action, shown above the build menu. */
export function quickLine(text: string, kind: NoteKind = 'bad', ms = 2200) {
  host();
  quick!.innerHTML = `<span class="ql-icon">${GLYPH[kind]}</span>${esc(text)}`;
  quick!.className = `quick-line show k-${kind}`;
  clearTimeout(quickTimer);
  quickTimer = window.setTimeout(() => quick!.classList.remove('show'), ms);
}
