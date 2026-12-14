import * as THREE from 'three';

const MIN_DIST = 12;
const MAX_DIST = 360;
/** Pitch (radians above the horizon): low when close, steep when far, like Anno. */
const PITCH_NEAR = 0.38;
const PITCH_FAR = 1.02;
/** How far (world units) the eye keeps above land and roofs. */
const CLEAR = 3;
/** Radius (world units) around the eye that must also be clear; shrinks toward the focus. */
const RING = 11;
/** The same for roofs: just enough that the eye never brushes a wall. */
const ROOF_RING = 2.5;
/** Points along the line of sight (0 = focus, 1 = eye) that must stay clear. */
const SIGHT = [1, 0.85, 0.7, 0.55, 0.4];
/** Patch under the focus whose average land height the focus sits on. */
const FOOT: [number, number][] = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]];

/**
 * Strategy camera.
 * - WASD / arrows: pan    - Q / E: rotate    - wheel: zoom
 * - Middle drag: rotate   - Right drag: pan  - Right click (no drag): onRightClick
 */
export class StrategyCamera {
  readonly camera: THREE.PerspectiveCamera;
  readonly focus = new THREE.Vector3();
  private yaw = Math.PI * 0.2;
  private dist = 70;
  private goal = { x: 0, z: 0, yaw: this.yaw, dist: this.dist };
  private keys = new Set<string>();
  private drag: { button: number; x: number; y: number; moved: number } | null = null;
  onRightClick: () => void = () => {};
  /** Extra height added to the eye so it clears land and roofs (eased). */
  private lift = 0;
  /** Land height under the focus (never below the sea): the camera looks at the ground, not through it. */
  private groundAt: (x: number, z: number) => number = () => 0;
  /** Land or roof height at a point: the camera never goes below this. */
  private topAt: (x: number, z: number) => number = () => 0;

  /** Tell the camera what it must stay above. */
  setClearance(groundAt: (x: number, z: number) => number, topAt: (x: number, z: number) => number) {
    this.groundAt = groundAt;
    this.topAt = topAt;
  }

  constructor(
    dom: HTMLElement,
    private bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  ) {
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 4000);

    window.addEventListener('keydown', (e) => this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      const f = Math.exp(Math.sign(e.deltaY) * 0.14);
      this.goal.dist = THREE.MathUtils.clamp(this.goal.dist * f, MIN_DIST, MAX_DIST);
    }, { passive: false });

    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    dom.addEventListener('pointerdown', (e) => {
      if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        this.drag = { button: e.button, x: e.clientX, y: e.clientY, moved: 0 };
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      if (this.drag.button === 1) {
        this.goal.yaw -= dx * 0.006;
      } else if (this.drag.moved > 4) {
        document.body.classList.add('panning');
        const k = this.goal.dist * 0.0022;
        this.panGoal(-dx * k, -dy * k);
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (!this.drag || e.button !== this.drag.button) return;
      if (this.drag.button === 2 && this.drag.moved <= 4) this.onRightClick();
      this.drag = null;
      document.body.classList.remove('panning');
    });
  }

  /** Keep the camera inside new bounds (switching regions). */
  setBounds(b: { minX: number; maxX: number; minZ: number; maxZ: number }) {
    this.bounds = b;
  }

  /** Jump to a world position immediately. */
  lookAt(x: number, z: number) {
    this.goal.x = x;
    this.goal.z = z;
    this.focus.set(x, 0, z);
  }

  /** Glide to a world position (the camera keeps its height and angle). */
  panTo(x: number, z: number) {
    this.goal.x = x;
    this.goal.z = z;
  }

  /** Glide to a world position and zoom to a distance. */
  glideTo(x: number, z: number, dist: number) {
    this.goal.x = x;
    this.goal.z = z;
    this.goal.dist = THREE.MathUtils.clamp(dist, MIN_DIST, MAX_DIST);
  }

  /** Pan in screen-relative directions: right = +sx, down-screen = +sz. */
  private panGoal(sx: number, sz: number) {
    const sin = Math.sin(this.goal.yaw);
    const cos = Math.cos(this.goal.yaw);
    // Camera looks along (-sin, -cos); screen-right is (cos, -sin).
    this.goal.x += cos * sx + sin * sz;
    this.goal.z += -sin * sx + cos * sz;
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number) {
    const speed = this.goal.dist * 0.9 * dt;
    let sx = 0, sz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) sz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) sz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) sx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) sx += 1;
    if (sx || sz) this.panGoal(sx * speed, sz * speed);
    if (this.keys.has('KeyQ')) this.goal.yaw += 1.6 * dt;
    if (this.keys.has('KeyE')) this.goal.yaw -= 1.6 * dt;

    const b = this.bounds;
    this.goal.x = THREE.MathUtils.clamp(this.goal.x, b.minX, b.maxX);
    this.goal.z = THREE.MathUtils.clamp(this.goal.z, b.minZ, b.maxZ);

    const k = 1 - Math.exp(-dt * 10);
    this.focus.x += (this.goal.x - this.focus.x) * k;
    this.focus.z += (this.goal.z - this.focus.z) * k;
    this.yaw += (this.goal.yaw - this.yaw) * k;
    this.dist += (this.goal.dist - this.dist) * k;

    // The focus rides on the land, smoothed over a small patch so panning over hills doesn't bob.
    let g = 0;
    for (const [ox, oz] of FOOT) g += this.groundAt(this.focus.x + ox, this.focus.z + oz);
    g /= FOOT.length;
    this.focus.y += (g - this.focus.y) * (1 - Math.exp(-dt * 5));

    const t = (this.dist - MIN_DIST) / (MAX_DIST - MIN_DIST);
    const pitch = THREE.MathUtils.lerp(PITCH_NEAR, PITCH_FAR, Math.sqrt(t));
    const horiz = Math.cos(pitch) * this.dist;
    const ex = this.focus.x + Math.sin(this.yaw) * horiz;
    const ez = this.focus.z + Math.cos(this.yaw) * horiz;
    const ey = this.focus.y + Math.sin(pitch) * this.dist;

    // Like Anno: never inside a mountain or a building. Check the eye and the line of
    // sight back toward the focus; if anything pokes through, lift the eye over it.
    let need = 0;
    for (let i = 0; i < SIGHT.length; i++) {
      const f = SIGHT[i];
      const x = this.focus.x + (ex - this.focus.x) * f;
      const z = this.focus.z + (ez - this.focus.z) * f;
      // Check a ring around each point too, so slopes and towers beside the view don't fill the screen.
      let top = this.topAt(x, z);
      const r = RING * f;
      for (let k = 0; k < 8; k++) {
        const cx = Math.cos(k * 0.785), cz = Math.sin(k * 0.785);
        // Wide for hillsides, tight for roofs, so close-ups over a town keep their low angle.
        top = Math.max(top, this.groundAt(x + cx * r, z + cz * r), this.topAt(x + cx * ROOF_RING, z + cz * ROOF_RING));
      }
      top += CLEAR * (0.4 + 0.6 * f);
      // The sight line at fraction f is focus.y + f·(eye.y − focus.y): solve for the eye height.
      const eyeY = this.focus.y + (top - this.focus.y) / f;
      need = Math.max(need, eyeY - ey);
    }
    // Rise fast so nothing is ever clipped, settle back slowly so it doesn't wobble.
    const rate = need > this.lift ? 14 : 2.5;
    this.lift += (Math.max(0, need) - this.lift) * (1 - Math.exp(-dt * rate));
    if (this.lift < need) this.lift = Math.max(this.lift, need - 0.5);

    this.camera.position.set(ex, ey + this.lift, ez);
    this.camera.lookAt(this.focus);
  }

  /** Current distance from the camera to its focus point. */
  get distance() {
    return this.dist;
  }

  /** 0 when fully zoomed in, 1 when fully zoomed out. */
  get zoom01() {
    return (this.dist - MIN_DIST) / (MAX_DIST - MIN_DIST);
  }
}
