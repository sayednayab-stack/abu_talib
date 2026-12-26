import * as THREE from 'three';

/** Pointer over a stage: x and y run from -1 to 1, y up */
export interface Pointer {
  x: number;
  y: number;
  inside: boolean;
  down: boolean;
}
export interface View {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (dt: number, t: number, pointer: Pointer) => void;
  /** Called with the width / height of the stage */
  fit?: (aspect: number) => void;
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
}

/** One graphics context draws every stage and each picture is copied to its own canvas.
 *  Starting a context stalls the page for a second or more, so there is only ever one. */
let gl: THREE.WebGLRenderer | null = null;
let room: THREE.Texture;
const stages = new Set<Stage>();
let running = false;
let last = 0;
let quality = 1;
let settle = 0;
let sum = 0;
let count = 0;
let before = 0;
let fixed = false;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  if (gl) return gl;
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.localClippingEnabled = true;
  gl.shadowMap.enabled = true;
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
  const dt = Math.min(0.05, real / 1000);
  // A machine that cannot keep up gets a slightly softer picture instead of a stutter
  settle += real;
  if (settle > 1500 && real < 200 && !fixed) {
    sum += real;
    if (++count === 80) {
      const mean = sum / count;
      if (before && mean > before * 0.88) {
        // Softer did not help, so the time goes elsewhere: back to full sharpness for good
        quality = 1;
        fixed = true;
        stages.forEach(size);
      } else if (mean > 23 && quality > 0.6) {
        before = mean;
        quality *= 0.75;
        stages.forEach(size);
      } else before = 0;
      sum = count = 0;
    }
  }
  for (const s of list) draw(s, dt);
}
function draw(s: Stage, dt: number) {
  s.t += dt;
  s.view.update(dt, s.t, s.pointer);
  const r = start();
  const c = r.domElement;
  if (c.width < s.w || c.height < s.h) r.setSize(Math.max(c.width, s.w), Math.max(c.height, s.h), false);
  r.setViewport(0, 0, s.w, s.h);
  r.setScissor(0, 0, s.w, s.h);
  r.render(s.view.scene, s.view.camera);
  s.ctx.globalCompositeOperation = 'copy';
  s.ctx.drawImage(c, 0, c.height - s.h, s.w, s.h, 0, 0, s.w, s.h);
}
const density = (w: number) => Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.6);
function size(s: Stage) {
  const { clientWidth: w, clientHeight: h } = s.canvas;
  if (!w || !h) return;
  const d = density(w) * quality;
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
function wake() {
  if (running) return;
  running = true;
  settle = sum = count = before = 0;
  last = performance.now();
  requestAnimationFrame(frame);
}

/** Puts a view on a canvas and runs it while it is on screen */
export function mount(canvas: HTMLCanvasElement, view: View) {
  const r = start();
  view.scene.environment = room;
  const s: Stage = { canvas, ctx: canvas.getContext('2d')!, view, pointer: { x: 0, y: 0, inside: false, down: false }, visible: false, w: 0, h: 0, t: 0 };
  let gone = false;
  const move = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    s.pointer.x = ((e.clientX - b.left) / b.width) * 2 - 1;
    s.pointer.y = 1 - ((e.clientY - b.top) / b.height) * 2;
    s.pointer.inside = true;
  };
  const down = (e: PointerEvent) => {
    move(e);
    s.pointer.down = true;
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
  const ready = r
    .compileAsync(view.scene, view.camera)
    .catch(() => undefined)
    .then(() => {
      if (gone) return;
      // The first picture uploads everything, so it is made now and not while somebody scrolls past
      if (s.w) draw(s, 0);
      stages.add(s);
      sizes.observe(canvas);
      eye.observe(canvas);
    });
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
