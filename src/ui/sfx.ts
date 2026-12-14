/**
 * One-shot sound effects from public/sfx. Files are loaded once and replayed
 * from a fresh copy, so two quick storms can overlap.
 */
const FILES = {
  'storm-gong': 'storm-gong.mp3',
} as const;

export type Sfx = keyof typeof FILES;

const cache = new Map<Sfx, HTMLAudioElement>();

export function playSfx(name: Sfx, volume = 0.15, fadeAfter = 1.2, fadeOver = 2.8) {
  let base = cache.get(name);
  if (!base) {
    base = new Audio(`${import.meta.env.BASE_URL}sfx/${FILES[name]}`);
    base.preload = 'auto';
    cache.set(name, base);
  }
  const a = base.cloneNode(true) as HTMLAudioElement;
  a.volume = volume;
  // A subtle cue, not a blast: hold briefly, then fade out.
  const t0 = performance.now();
  const fade = () => {
    const t = (performance.now() - t0) / 1000;
    if (t > fadeAfter + fadeOver) { a.pause(); return; }
    a.volume = volume * Math.min(1, Math.max(0, 1 - (t - fadeAfter) / fadeOver));
    requestAnimationFrame(fade);
  };
  // Browsers block sound until the player has clicked once; ignore that.
  a.play().then(() => requestAnimationFrame(fade)).catch(() => {});
}
