import * as THREE from 'three';
import { isOpen, quietly, whenOpen } from '../boot';

/** Pointer over a stage: x and y run from -1 to 1, y up */
export interface Pointer {
  x: number;
  y: number;
  inside: boolean;
  down: boolean;
  /** A finger rather than a mouse */
  touch: boolean;
  /** Everywhere it has been while pressed, also between two pictures; whoever reads it empties it */
  trail: { x: number; y: number }[];
}
export interface View {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (dt: number, t: number, pointer: Pointer) => void;
  /** Called with the width / height of the stage */
  fit?: (aspect: number) => void;
  /** Work that has to be done once, before the first picture */
  prepare?: (r: THREE.WebGLRenderer) => Promise<unknown>;
  /** Always drawn at full sharpness */
  sharp?: boolean;
  /** Tells a story with a beginning, so it waits until most of it is in view */
  story?: boolean;
}
interface Stage {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  view: View;
  pointer: Pointer;
  visible: boolean;
  w: number;
  h: number;
  t: number;
  /** Pictures drawn, and time passed since the last one */
  n: number;
  due: number;
  /** What this scene costs on this machine */
  half: boolean;
  begun: boolean;
  times: number[];
}

/** One graphics context draws every stage and each picture is copied to its own canvas.
 *  Starting a context stalls the page for a second or more, so there is only ever one. */
let gl: THREE.WebGLRenderer | null = null;
let room: THREE.Texture;
const stages = new Set<Stage>();
let running = false;
let last = 0;
let pace = 1 / 60;
let tickNo = 0;
/** When the scene being looked at took over */
let since = 0;
let main: Stage | null = null;
let settle = 0;
let scrolled = 0;
/** Scenes being prepared right now; their work says nothing about the one on screen */
let busy = 0;
let touched = 0;
addEventListener('scroll', () => (scrolled = performance.now()), { passive: true });
addEventListener('pointermove', () => (touched = performance.now()), { passive: true });
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  if (gl) return gl;
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  // If the graphics chip gives up, the page goes on as text and photo instead of as an empty frame
  gl.domElement.addEventListener('webglcontextlost', () => {
    stages.clear();
    document.documentElement.dataset.flat = '';
  });
  // Asking after errors makes the page wait for the graphics chip, several times per material
  gl.debug.checkShaderErrors = false;
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.localClippingEnabled = true;
  gl.shadowMap.enabled = true;
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.setClearColor(0, 0);
  gl.setScissorTest(true);
  gl.setSize(Math.round(innerWidth * density(innerWidth)), Math.round(innerHeight * density(innerWidth)), false);
  room = studio(gl);
  return gl;
}

/** Softboxes in a dark room: what the gold and chrome reflect */
function studio(r: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#1b3056');
  const panel = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel('#fff4e2', 7, 6, 2.6, 0, 9, -3.4);
  panel('#c9d6ee', 0.75, 16, 12, 0, 11, -3);
  panel('#ffffff', 5, 2, 8, -9, 4, 1);
  panel('#7fb2ff', 4, 3, 8, 9, 3, 2);
  panel('#ffd9a0', 3, 9, 1.2, 1, 3, -9);
  panel('#5b8dff', 1.4, 12, 3, 0, 2, 10);
  const g = new THREE.PMREMGenerator(r);
  const t = g.fromScene(s, 0.03).texture;
  g.dispose();
  return t;
}

function frame(now: number) {
  const list = [...stages].filter((s) => s.visible && s.w > 0);
  if (!list.length || document.hidden) {
    running = false;
    return;
  }
  requestAnimationFrame(frame);
  const real = now - last;
  last = now;
  tickNo++;
  // Screens tick evenly even when the clock handed to us does not, so movement follows a steadied clock
  pace += (Math.min(0.05, real / 1000) - pace) * 0.2;
  const seen = list.map((s) => ({ s, b: s.canvas.getBoundingClientRect() }));
  const area = (b: DOMRect) => Math.max(0, Math.min(innerHeight, b.bottom) - Math.max(0, b.top)) * b.width;
  const lead = seen.reduce((m, v) => (area(v.b) > area(m.b) ? v : m));
  if (lead.s !== main) {
    main = lead.s;
    settle = main.times.length = 0;
    since = now;
  }
  if (real < 200) judge(main, real, now);
  fitBuffer(main);
  for (const { s, b } of seen) {
    s.due += pace;
    // A neighbour that merely touches the screen is not seen by anybody
    if (area(b) < 1) continue;
    // The first screen keeps its last picture once another scene has taken over, and the surface can change size early
    if (s.view.sharp && s !== main) continue;
    // The scene being looked at gets the time; one that is peeking in is refreshed less often
    const every = s === main ? (s.half ? 2 : 1) : area(b) > 0.2 * innerWidth * innerHeight ? 2 : 5;
    if (tickNo % every) continue;
    s.begun ||= now - since > 250 && area(b) > 0.5 * b.width * Math.min(innerHeight, b.height);
    draw(s, s.begun ? Math.min(0.05, s.due) : 0, b);
    s.due = 0;
  }
}
/** The shared drawing surface is no larger than needed: clearing, smoothing and handing over the rest takes as long as
 *  drawing does. The first screen has a size of its own; all other scenes share one, so nothing changes between them. */
function fitBuffer(lead: Stage) {
  if (busy) return;
  const r = start();
  const { width, height } = r.domElement;
  const group = lead.view.sharp ? [lead] : [...stages].filter((s) => !s.view.sharp);
  const [w, h] = [Math.max(...group.map((s) => s.w)), Math.max(...group.map((s) => s.h))];
  if (w !== width || h !== height) r.setSize(w, h, false);
}
/** A machine that cannot keep up first gets a slightly softer picture, then an even half rate. Uneven is what looks stuck. */
function judge(s: Stage, real: number, now: number) {
  settle += real;
  if (busy || now - scrolled < 250) settle = 0;
  if (settle < 1000 || s.half) return;
  if (s.times.push(real) < 80) return;
  // Judged by how often a picture came late, so one hiccup elsewhere on the computer changes nothing
  const late = s.times.filter((v) => v > 21).length;
  s.times.length = 0;
  if (late < 24) return;
  if (!s.view.sharp && detail === 1) {
    // What one scene has learned goes for all of them, so it happens once and not in every section
    detail = 0.82;
    stages.forEach(size);
    return;
  }
  if (late >= 34) s.half = true;
}
function draw(s: Stage, dt: number, b?: DOMRect) {
  s.t += dt;
  s.view.update(dt, s.t, s.pointer);
  const r = start();
  const c = r.domElement;
  if (c.width < s.w || c.height < s.h) r.setSize(Math.max(c.width, s.w), Math.max(c.height, s.h), false);
  // Only the part on the screen is drawn, with some room for scrolling on
  const k = b ? s.h / b.height : 1;
  const top = b ? Math.min(s.h, Math.max(0, Math.floor((-b.top - 90) * k))) : 0;
  const end = b ? Math.max(top, Math.min(s.h, Math.ceil((innerHeight - b.top + 90) * k))) : s.h;
  if (end - top < 1) return;
  r.shadowMap.needsUpdate = s.n++ % 2 === 0;
  r.setViewport(0, 0, s.w, s.h);
  r.setScissor(0, s.h - end, s.w, end - top);
  r.render(s.view.scene, s.view.camera);
  s.ctx.clearRect(0, top, s.w, end - top);
  s.ctx.drawImage(c, 0, c.height - s.h + top, s.w, end - top, 0, top, s.w, end - top);
}
const MOST = 0.95e6;
let detail = 1;
const density = (w: number) => Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.6);
function size(s: Stage) {
  const { clientWidth: w, clientHeight: h } = s.canvas;
  if (!w || !h) return;
  // Very large scenes are drawn with a limited number of pixels, on a phone as well as on a wide screen
  const d = s.view.sharp ? density(w) : Math.min(density(w), Math.max(0.75, Math.sqrt(MOST / (w * h)))) * detail;
  s.w = Math.round(w * d);
  s.h = Math.round(h * d);
  if (s.canvas.width !== s.w || s.canvas.height !== s.h) {
    s.canvas.width = s.w;
    s.canvas.height = s.h;
  }
  s.view.camera.aspect = w / h;
  s.view.fit?.(w / h);
  s.view.camera.updateProjectionMatrix();
}
const tick = () => new Promise<void>((go) => requestAnimationFrame(() => setTimeout(go, 2)));
/** Lets the page draw before the next piece of work. While somebody reads the first screen there is no hurry, so the
 *  work keeps out of the way and stops altogether while they move. Once they scroll on, it is needed. */
export async function breath() {
  // Behind the loading screen there is nothing to keep moving, so the work goes straight on
  if (!isOpen()) return new Promise<void>((go) => setTimeout(go));
  await quietly();
  await tick();
  if (!gl || !stages.size) return;
  for (let i = 0; scrollY < innerHeight * 0.2 && (i < 4 || performance.now() - Math.max(touched, scrolled) < 300); i++) await tick();
}
/** The first picture sends every shape and material to the graphics chip. Done a few at a time, nobody notices. */
async function warm(s: Stage, r: THREE.WebGLRenderer) {
  const all: THREE.Object3D[] = [];
  s.view.scene.traverse((o) => 'material' in o && o.layers.mask && all.push(o));
  const masks = all.map((o) => o.layers.mask);
  all.forEach((o) => (o.layers.mask = 0));
  s.view.update(0, 0, s.pointer);
  // Parts that only appear later are prepared as well, or they would hold everything up when they do
  const hidden: THREE.Object3D[] = [];
  s.view.scene.traverse((o) => !o.visible && hidden.push(o));
  hidden.forEach((o) => (o.visible = true));
  for (let i = 0; i < all.length; ) {
    // About ten milliseconds of work, then the page gets its turn
    const from = performance.now();
    while (i < all.length && performance.now() - from < (isOpen() ? 7 : 40)) {
      all[i].layers.mask = masks[i];
      r.shadowMap.needsUpdate = true;
      r.setViewport(0, 0, 8, 8);
      r.setScissor(0, 0, 8, 8);
      r.render(s.view.scene, s.view.camera);
      // One at a time: showing the earlier ones again would only cost time
      all[i++].layers.mask = 0;
    }
    await breath();
  }
  all.forEach((o, n) => (o.layers.mask = masks[n]));
  hidden.forEach((o) => (o.visible = false));
}
function wake() {
  if (running || !isOpen()) return;
  running = true;
  main = null;
  pace = 1 / 60;
  last = performance.now();
  requestAnimationFrame(frame);
}

whenOpen(wake);

/** Puts a view on a canvas and runs it while it is on screen */
export function mount(canvas: HTMLCanvasElement, view: View) {
  const r = start();
  view.scene.environment = room;
  const s: Stage = { canvas, ctx: canvas.getContext('2d')!, view, pointer: { x: 0, y: 0, inside: false, down: false, touch: false, trail: [] }, visible: false, w: 0, h: 0, t: 0, n: 0, due: 0, half: false, begun: !view.story, times: [] };
  let gone = false;
  const move = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    const spot = (v: PointerEvent) => ({ x: ((v.clientX - b.left) / b.width) * 2 - 1, y: 1 - ((v.clientY - b.top) / b.height) * 2 });
    Object.assign(s.pointer, spot(e));
    s.pointer.inside = true;
    if (!s.pointer.down) return;
    const all = e.getCoalescedEvents?.() ?? [];
    s.pointer.trail.push(...(all.length ? all : [e]).map(spot));
    if (s.pointer.trail.length > 2000) s.pointer.trail.splice(0, 1000);
  };
  const down = (e: PointerEvent) => {
    s.pointer.trail.length = 0;
    s.pointer.down = true;
    s.pointer.touch = e.pointerType === 'touch';
    move(e);
    // A stroke goes on when it runs over the edge
    if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
  };
  const up = (e: PointerEvent) => {
    s.pointer.down = false;
    if (e.pointerType !== 'mouse') s.pointer.inside = false;
  };
  const leave = () => {
    s.pointer.inside = s.pointer.down = false;
  };
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', leave);
  canvas.addEventListener('pointerleave', leave);
  const sizes = new ResizeObserver(() => {
    size(s);
    if (s.visible) wake();
  });
  const eye = new IntersectionObserver(([e]) => {
    s.visible = e.isIntersecting;
    if (s.visible) wake();
  });
  const awake = () => !document.hidden && wake();
  document.addEventListener('visibilitychange', awake);
  size(s);
  // Shaders are prepared first, so scrolling to a stage never hitches
  busy++;
  const ready = (view.prepare?.(r) ?? Promise.resolve())
    .then(() => r.compileAsync(view.scene, view.camera).catch(() => undefined))
    .then(() => (view.prepare || gone ? undefined : warm(s, r)))
    .then(() => {
      if (gone) return;
      // The first picture uploads everything, so it is made now and not while somebody scrolls past
      if (s.w) draw(s, 0);
      stages.add(s);
      sizes.observe(canvas);
      eye.observe(canvas);
    })
    .finally(() => busy--);
  const stop = () => {
    gone = true;
    stages.delete(s);
    sizes.disconnect();
    eye.disconnect();
    document.removeEventListener('visibilitychange', awake);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', leave);
    canvas.removeEventListener('pointerleave', leave);
    view.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  };
  return { ready, stop };
}

/** Where the pointer meets a plane */
const caster = new THREE.Raycaster();
export function aim(p: Pointer, camera: THREE.Camera, plane: THREE.Plane, out: THREE.Vector3) {
  caster.setFromCamera(new THREE.Vector2(p.x, p.y), camera);
  return caster.ray.intersectPlane(plane, out);
}
/** Frame-rate independent smoothing */
export const ease = (from: number, to: number, speed: number, dt: number) => from + (to - from) * (1 - Math.exp(-speed * dt));
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
