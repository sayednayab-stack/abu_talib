import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Electronic parts, drawn to scale: one unit is a millimetre and a part sits on y = 0 */
const std = (color: string, roughness: number, metalness = 0, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
/** Real surfaces are never perfectly smooth. The relief is worked out from the shape itself, so it needs no pictures. */
const RELIEF = {
  /** Moulded plastic */
  grain: 'float h = texture2D(speck, (vP.xy + vP.zz * vec2(0.71, 0.37)) * 0.04).r * 0.01;',
  /** Layers of a 3D print */
  layers: 'float z = vP.z / 0.85; float h = abs(fract(z) - 0.5) * 0.17 * smoothstep(0.75, 0.2, fwidth(z));',
  /** Carbon fibre cloth */
  weave: 'vec2 c = floor(vP.xz / 1.9); float w = step(1.5, mod(c.x + c.y, 4.0)); float k = smoothstep(0.9, 0.25, length(fwidth(vP.xz / 1.9))); diffuseColor.rgb *= mix(1.0, mix(0.45, 1.9, w), k); vec2 f = fract(vP.xz / 1.9) - 0.5; float h = -(w > 0.5 ? f.x * f.x : f.y * f.y) * 0.5 * k;',
  /** Metal that was turned or brushed */
  brushed: 'float h = texture2D(speck, vec2(vP.x * 0.004, (vP.y + vP.z) * 0.07)).r * 0.0012;',
};
let specks: THREE.Texture;
/** Fine random grain, made once and shared */
function speck() {
  if (specks) return specks;
  specks = sheet(128, 128, (q) => {
    const d = q.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 255;
    q.putImageData(d, 0, 0);
  }, false);
  specks.wrapS = specks.wrapT = THREE.RepeatWrapping;
  return specks;
}
function relief<T extends THREE.MeshStandardMaterial>(m: T, kind: keyof typeof RELIEF) {
  m.onBeforeCompile = (s) => {
    s.uniforms.speck = { value: speck() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vP;
uniform sampler2D speck;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ ${RELIEF[kind]}
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1) * faceDirection;
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`);
  };
  m.customProgramCacheKey = () => kind;
  return m;
}
export const M = {
  carbon: relief(std('#1d2026', 0.36, 0, { envMapIntensity: 0.8 }), 'weave'),
  shell: new THREE.MeshPhysicalMaterial({ color: '#f3f4f6', roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12 }),
  lens: new THREE.MeshPhysicalMaterial({ color: '#04060c', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }),
  mask: std('#0c3a9c', 0.42),
  black: relief(std('#101216', 0.5, 0, { envMapIntensity: 0.45 }), 'grain'),
  matte: relief(std('#1b1e25', 0.78, 0, { envMapIntensity: 0.5 }), 'grain'),
  board: std('#12151c', 0.45, 0, { envMapIntensity: 0.45 }),
  steel: relief(std('#d5dae0', 0.26, 1), 'brushed'),
  dull: relief(std('#9aa3ad', 0.42, 1), 'brushed'),
  gold: std('#ffc65c', 0.24, 1),
  copper: std('#e08a52', 0.3, 1),
  white: relief(std('#eeeae0', 0.55), 'layers'),
  brown: std('#a8794f', 0.6),
  blue: std('#1a4fc4', 0.45),
  fr4: std('#c9b66b', 0.7),
  rubber: std('#0e0f12', 0.9),
};
export const glow = (color: string, power = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: false });

type Placed = [THREE.BufferGeometry, number, number, number, number?, number?, number?];
/** Many small shapes of one material as a single mesh */
export function fused(list: Placed[], material: THREE.Material) {
  const geo = mergeGeometries(
    list.map(([g, x, y, z, rx = 0, ry = 0, rz = 0]) => {
      const c = g.index ? g.toNonIndexed() : g.clone();
      return c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    }),
  )!;
  return solid(geo, material);
}
export function solid(g: THREE.BufferGeometry, m: THREE.Material) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const blocks = new Map<string, THREE.BufferGeometry>();
/** Rounded block. The same size is asked for again and again, so each is worked out once. */
export const block = (w: number, h: number, d: number, r = 0.2): THREE.BufferGeometry => {
  const key = `${w} ${h} ${d} ${r}`;
  let g = blocks.get(key);
  if (!g) blocks.set(key, (g = r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d)));
  return new THREE.BufferGeometry().copy(g);
};
export const rod = (r: number, h: number, n = 24, top = r) => new THREE.CylinderGeometry(top, r, h, n);
export const group = (...o: THREE.Object3D[]) => new THREE.Group().add(...o);
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
};

/** A picture drawn with canvas, as a texture */
export function sheet(w: number, h: number, paint: (q: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Flat text, for chip tops and board labels */
export function print(lines: string[], w: number, d: number, color = '#aeb4bf', size = 0.26, align: CanvasTextAlign = 'center') {
  const k = 512 / Math.max(w, d);
  const map = sheet(Math.round(w * k), Math.round(d * k), (q) => {
    const H = d * k;
    q.fillStyle = color;
    q.textAlign = align;
    q.textBaseline = 'middle';
    const px = H * size;
    q.font = `600 ${px}px "Saira Variable", sans-serif`;
    lines.forEach((l, i) => q.fillText(l, align === 'center' ? (w * k) / 2 : px * 0.3, H / 2 + (i - (lines.length - 1) / 2) * px * 1.15, w * k * 0.94));
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

/** Square chip with legs on all four sides */
export function qfp(s: number, pins: number, label: string[] = []) {
  const h = Math.max(1, s * 0.13);
  const pitch = (s * 0.84) / (pins - 1);
  const foot = new THREE.BoxGeometry(s * 0.1, h * 0.12, pitch * 0.45);
  const knee = new THREE.BoxGeometry(s * 0.05, h * 0.5, pitch * 0.45);
  const legs: Placed[] = [];
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < pins; i++) {
      const a = (side * Math.PI) / 2;
      const t = -s * 0.42 + i * pitch;
      const put = (g: THREE.BufferGeometry, r: number, y: number) => legs.push([g, Math.cos(a) * r + Math.sin(a) * t, y, -Math.sin(a) * r + Math.cos(a) * t, 0, a]);
      put(foot, s * 0.59, h * 0.06);
      put(knee, s * 0.525, h * 0.28);
    }
  const body = solid(block(s, h, s, h * 0.18), M.black);
  body.position.y = h * 0.62;
  const dot = at(solid(rod(s * 0.035, 0.05, 16), M.matte), -s * 0.37, h * 1.12, -s * 0.37);
  const g = group(body, dot, fused(legs, M.steel));
  if (label.length) g.add(at(print(label, s * 0.8, s * 0.5), 0, h * 1.13, 0));
  return g;
}
/** Long chip with two rows of legs */
export function dip(n: number, label: string[] = [], w = 7) {
  const l = n * 2.54;
  const legs: Placed[] = [];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) legs.push([new THREE.BoxGeometry(1.1, 2.6, 0.4), -l / 2 + 1.27 + i * 2.54, 1.3, (s * (w + 0.7)) / 2]);
  const body = solid(block(l, 3.2, w, 0.4), M.black);
  body.position.y = 2.7;
  return group(body, at(solid(rod(0.9, 0.1, 20), M.matte), -l / 2 + 1.6, 4.3, 0), fused(legs, M.steel), at(print(label, l * 0.8, w * 0.8, '#aeb4bf', 0.34), 0.8, 4.34, 0));
}
/** Can capacitor: aluminium with a dark polarity mark */
export function can(r = 3.2, h = 6) {
  const cap = solid(rod(r, h, 40), M.steel);
  cap.position.y = h / 2 + 0.8;
  const base = solid(block(r * 2.1, 1, r * 2.1, 0.3), M.black);
  base.position.y = 0.5;
  const mark = solid(new THREE.CylinderGeometry(r * 1.004, r * 1.004, h * 0.985, 20, 1, false, 0, 1.15), M.black);
  mark.position.y = h / 2 + 0.81;
  return group(cap, base, mark);
}
/** Surface mount resistor or ceramic capacitor */
export function smd(l = 3.2, body = M.black) {
  const w = l * 0.5;
  const h = l * 0.22;
  const mid = solid(block(l * 0.68, h, w, 0.06), body);
  mid.position.y = h / 2;
  return group(mid, fused([-1, 1].map((s): Placed => [new THREE.BoxGeometry(l * 0.18, h * 1.08, w * 1.02), s * l * 0.42, h * 0.54, 0]), M.steel));
}
export function led(color: string, l = 3) {
  const mat = glow(color, 0.12);
  const lens = new THREE.Mesh(block(l * 0.6, l * 0.34, l * 0.5, 0.1), mat);
  lens.position.y = l * 0.24;
  const g = group(lens, fused([-1, 1].map((s): Placed => [new THREE.BoxGeometry(l * 0.22, l * 0.12, l * 0.52), s * l * 0.4, l * 0.06, 0]), M.gold));
  const c = new THREE.Color(color);
  return { g, set: (v: number) => mat.color.copy(c).multiplyScalar(0.12 + v * 1.6) };
}
/** Pin header; female gives the Arduino kind with sockets */
export function header(n: number, female = false, rows = 1) {
  const p = 2.54;
  const h = female ? 8.4 : 2.5;
  const body = solid(block(n * p, h, rows * p, 0.15), M.black);
  body.position.y = h / 2;
  const bits: Placed[] = [];
  for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) bits.push([female ? new THREE.BoxGeometry(0.95, 0.06, 0.95) : new THREE.BoxGeometry(0.64, 9, 0.64), -(n * p) / 2 + p / 2 + i * p, female ? h + 0.01 : 4.4, (r - (rows - 1) / 2) * p]);
  return group(body, fused(bits, female ? M.dull : M.gold));
}
export function usb() {
  const shell = solid(block(16, 10.8, 12, 0.6), M.steel);
  shell.position.y = 5.4;
  const hole = solid(block(0.4, 8, 9, 0.2), M.black);
  hole.position.set(-8, 5.4, 0);
  return group(shell, hole);
}
export function jack() {
  const b = solid(block(14, 10.6, 9, 0.5), M.black);
  b.position.y = 5.3;
  const ring = solid(new THREE.TorusGeometry(3.3, 0.7, 12, 28), M.matte);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(-7, 5.8, 0);
  const pin = solid(rod(0.9, 4, 14), M.steel);
  pin.rotation.z = Math.PI / 2;
  pin.position.set(-6, 5.8, 0);
  return group(b, ring, pin);
}
export function crystal() {
  const s = new THREE.Shape();
  s.absarc(-3.2, 0, 2.2, Math.PI / 2, (Math.PI * 3) / 2);
  s.absarc(3.2, 0, 2.2, -Math.PI / 2, Math.PI / 2);
  const c = solid(new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 3, curveSegments: 16 }), M.steel);
  c.rotation.x = -Math.PI / 2;
  c.position.y = 0.3;
  return group(c);
}
export function tact() {
  const b = solid(block(6, 3.2, 6, 0.3), M.steel);
  b.position.y = 1.6;
  const k = solid(rod(1.7, 1.6, 24), M.white);
  k.position.y = 3.9;
  return group(b, k);
}
export function screw(r = 2.6) {
  const head = solid(rod(r, r * 0.55, 32, r * 0.86), M.steel);
  head.position.y = r * 0.28;
  const slot = fused([[new THREE.BoxGeometry(r * 1.15, 0.12, r * 0.24), 0, r * 0.555, 0], [new THREE.BoxGeometry(r * 0.24, 0.12, r * 1.15), 0, r * 0.555, 0]], M.black);
  return group(head, slot);
}
const bellMetal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.36 });
/** Brushless motor: slotted bell over copper windings */
export function motor(r = 9, h = 9) {
  const spin = new THREE.Group();
  const bell = solid(rod(r, h * 0.42, 40, r * 0.94), M.black);
  bell.position.y = h * 0.86;
  const vents: Placed[] = Array.from({ length: 9 }, (_, i) => [new THREE.BoxGeometry(r * 0.42, 0.15, r * 0.2), Math.cos((i / 9) * 6.283) * r * 0.62, h * 1.075, -Math.sin((i / 9) * 6.283) * r * 0.62, 0, (i / 9) * 6.283]);
  // One mesh in three colours: it turns as one piece, so it is drawn as one
  const dyed = (o: THREE.Mesh) => {
    const c = (o.material as THREE.MeshStandardMaterial).color;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    g.translate(o.position.x, o.position.y, o.position.z);
    g.clearGroups();
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c.toArray()).flat(), 3));
    return g;
  };
  const turning = new THREE.Mesh(mergeGeometries([bell, fused(vents, M.gold), at(solid(rod(r * 0.16, h * 0.7, 16), M.steel), 0, h * 1.25, 0)].map(dyed))!, bellMetal);
  turning.receiveShadow = true;
  spin.add(turning);
  const coils: Placed[] = Array.from({ length: 12 }, (_, i) => [block(r * 0.4, h * 0.44, r * 0.26, 0.3), Math.cos((i / 12) * 6.283) * r * 0.68, h * 0.42, -Math.sin((i / 12) * 6.283) * r * 0.68, 0, (i / 12) * 6.283]);
  const base = solid(rod(r * 0.92, h * 0.18, 36), M.dull);
  base.position.y = h * 0.09;
  return { g: group(base, fused(coils, M.copper), spin), spin, top: h * 1.5 };
}
/** The smear a spinning propeller leaves on a camera sensor */
function smear(blades: number, tint: string) {
  return sheet(256, 256, (q) => {
    for (let i = 0; i < blades; i++) {
      const g = q.createConicGradient((i / blades) * 6.2832, 128, 128);
      const span = 0.82 / blades;
      g.addColorStop(0, `rgba(${tint},0)`);
      g.addColorStop(span * 0.75, `rgba(${tint},.34)`);
      g.addColorStop(span * 0.94, `rgba(${tint},.6)`);
      g.addColorStop(span, `rgba(${tint},0)`);
      g.addColorStop(1, `rgba(${tint},0)`);
      q.fillStyle = g;
      q.beginPath();
      q.arc(128, 128, 126, 0, 7);
      q.fill();
    }
    // Blades are widest a third of the way out and thin at the tip
    q.globalCompositeOperation = 'destination-in';
    const r = q.createRadialGradient(128, 128, 8, 128, 128, 127);
    [[0, 0.2], [0.35, 1], [0.8, 0.62], [0.97, 0.42], [1, 0]].forEach(([o, v]) => r.addColorStop(o, `rgba(0,0,0,${v})`));
    q.fillStyle = r;
    q.fillRect(0, 0, 256, 256);
  });
}
/** Two or three twisted blades. `spin` turns them; the faster they go, the more they dissolve into a smear */
export function prop(r: number, blades: number, material: THREE.MeshStandardMaterial, turn: 1 | -1 = 1) {
  const list: Placed[] = [];
  const n = 18;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = r * (0.08 + 0.92 * t);
    const w = r * (0.075 + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.08)) ** 0.8) * (t > 0.92 ? Math.sqrt(Math.max(0.02, (1 - t) / 0.08)) : 1);
    const a = (0.62 - 0.4 * t) * turn;
    for (const s of [-0.5, 0.5]) for (const th of [r * 0.008, -r * 0.008]) pos.push(x, s * w * Math.sin(a) + th, s * w * Math.cos(a) + w * 0.12);
  }
  for (let i = 0; i < n; i++) {
    const a = i * 4;
    const quad = (p: number, q: number, u: number, v: number) => idx.push(p, q, u, u, q, v);
    quad(a, a + 4, a + 2, a + 6);
    quad(a + 1, a + 3, a + 5, a + 7);
    quad(a, a + 1, a + 4, a + 5);
    quad(a + 2, a + 6, a + 3, a + 7);
  }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  blade.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  blade.setIndex(idx);
  blade.computeVertexNormals();
  for (let i = 0; i < blades; i++) list.push([blade, 0, 0, 0, 0, (i / blades) * Math.PI * 2]);
  list.push([rod(r * 0.1, r * 0.09, 24), 0, 0, 0]);
  const skin = material.clone();
  skin.transparent = true;
  const solidBlades = fused(list, skin);
  const haze = new THREE.MeshBasicMaterial({ map: smear(blades, material === M.gold ? '255,204,110' : '235,242,255'), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 56), haze);
  disc.rotation.x = -Math.PI / 2;
  if (turn > 0) disc.scale.y = -1;
  let phase = 0;
  const spin = (speed: number, dt: number) => {
    // Past a certain speed a camera sees the blades crawl, not whirl
    phase += (speed < 22 ? speed : 22 - Math.min(17, (speed - 22) * 0.5)) * dt * turn;
    solidBlades.rotation.y = phase;
    disc.rotation.z = phase;
    const k = Math.min(1, Math.max(0, (speed - 9) / 24));
    haze.opacity = k;
    skin.opacity = 1 - k * 0.9;
    solidBlades.castShadow = k < 0.6;
  };
  return { g: group(solidBlades, disc), blades: solidBlades, spin };
}

/* ---- Light you can see ---- */
let soft: THREE.Texture;
export const softDot = () => (soft ??= sheet(64, 64, (q) => {
  const g = q.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 1], [0.12, 0.7], [0.35, 0.2], [0.7, 0.04], [1, 0]].forEach(([o, v]) => g.addColorStop(o, `rgba(255,255,255,${v})`));
  q.fillStyle = g;
  q.fillRect(0, 0, 64, 64);
}));
/** The bloom round a bright point */
export function halo(color: string, size: number) {
  const m = new THREE.SpriteMaterial({ map: softDot(), color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return { s, m };
}
/** Soft specks that are thrown out and slow down in the air: dust, smoke, sparks */
export function puffs(count: number, color: string, size: number, strength: number, drag: number, lift: number, bright = false) {
  const pos = new Float32Array(count * 3).fill(1e5);
  const age = new Float32Array(count).fill(1);
  const speed = new Float32Array(count * 3);
  const life = new Float32Array(count).fill(1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: softDot() }, color: { value: new THREE.Color(color) }, size: { value: size }, strength: { value: strength }, px: { value: 800 } },
    vertexShader: 'attribute float age; varying float a; uniform float size, px; void main(){ a = age; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(200.0, size * (0.35 + age * 1.5) * px * projectionMatrix[1][1] * 0.5 / -p.z); }',
    fragmentShader: 'varying float a; uniform sampler2D map; uniform vec3 color; uniform float strength; void main(){ float v = texture2D(map, gl_PointCoord).a * strength * smoothstep(0.0, 0.08, a) * (1.0 - a) * (1.0 - a); if (v < 0.003) discard; gl_FragColor = vec4(color, v); }',
    transparent: true,
    depthWrite: false,
    blending: bright ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  o.onBeforeRender = (r) => void (m.uniforms.px.value = r.getCurrentViewport(new THREE.Vector4()).w);
  let next = 0;
  return {
    o,
    emit: (x: number, y: number, z: number, vx: number, vy: number, vz: number, seconds: number) => {
      const i = next++ % count;
      pos.set([x, y, z], i * 3);
      speed.set([vx, vy, vz], i * 3);
      age[i] = 0;
      life[i] = seconds;
    },
    step: (dt: number) => {
      const k = Math.exp(-drag * dt);
      for (let i = 0; i < count; i++) {
        if (age[i] >= 1) continue;
        age[i] = Math.min(1, age[i] + dt / life[i]);
        speed[i * 3 + 1] += lift * dt;
        for (let j = 0; j < 3; j++) pos[i * 3 + j] += (speed[i * 3 + j] *= k) * dt;
      }
      g.attributes.position.needsUpdate = g.attributes.age.needsUpdate = true;
    },
  };
}
/** A wire that hangs between moving points. Its shape is rewritten in place, so nothing is thrown away while it moves. */
const coats: Record<string, THREE.Material> = {};
export function wire(color: string, r = 0.8) {
  const [N, K] = [22, 6];
  const pos = new Float32Array((N + 1) * (K + 1) * 3);
  const nor = new Float32Array(pos.length);
  const index: number[] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) {
    const a = i * (K + 1) + j;
    index.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(index);
  const m = solid(g, (coats[color] ??= std(color, 0.55)));
  m.frustumCulled = false;
  const curve = new THREE.CatmullRomCurve3();
  const [p, q, side, up, way] = Array.from({ length: 5 }, () => new THREE.Vector3());
  return {
    m,
    lay: (points: THREE.Vector3[]) => {
      curve.points = points;
      side.set(0, 0, 0);
      for (let i = 0; i <= N; i++) {
        curve.getPoint(i / N, p);
        curve.getPoint(Math.min(1, i / N + 0.01), q);
        if (i < N) way.subVectors(q, p).normalize();
        // Each ring turns only as much as the wire bends
        if (!i) side.set(Math.abs(way.y) > 0.8 ? 1 : 0, Math.abs(way.y) > 0.8 ? 0 : 1, 0);
        side.addScaledVector(way, -side.dot(way)).normalize();
        up.crossVectors(way, side);
        for (let j = 0; j <= K; j++) {
          const [c, s] = [Math.cos((j / K) * 6.28319), Math.sin((j / K) * 6.28319)];
          const o = (i * (K + 1) + j) * 3;
          pos[o] = p.x + (nor[o] = side.x * c + up.x * s) * r;
          pos[o + 1] = p.y + (nor[o + 1] = side.y * c + up.y * s) * r;
          pos[o + 2] = p.z + (nor[o + 2] = side.z * c + up.z * s) * r;
        }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    },
  };
}
/** Joins everything that never moves against its parent into one mesh per material. `moving` names what does move. */
export function compact(root: THREE.Object3D, moving: THREE.Object3D[] = []) {
  const live = new Set(moving);
  const piles = new Map<string, { list: THREE.BufferGeometry[]; like: THREE.Mesh }>();
  const joined: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D, to: THREE.Matrix4) => {
    for (const c of o.children) {
      if (live.has(c)) {
        compact(c, moving);
        continue;
      }
      c.updateMatrix();
      const at = to.clone().multiply(c.matrix);
      const mesh = c as THREE.Mesh;
      const mat = mesh.isMesh && !Array.isArray(mesh.material) ? mesh.material : null;
      if (c.visible && mat && !mat.transparent && mesh.geometry.attributes.uv && mesh.geometry.attributes.normal) {
        const key = `${mat.uuid}${mesh.castShadow}${mesh.receiveShadow}`;
        const pile = piles.get(key) ?? piles.set(key, { list: [], like: mesh }).get(key)!;
        const g = mesh.geometry.clone();
        if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
        for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n) && !(n === 'color' && mat.vertexColors)) g.deleteAttribute(n);
        g.clearGroups();
        pile.list.push(g.applyMatrix4(at));
        joined.push(mesh);
      }
      walk(c, at);
    }
  };
  walk(root, new THREE.Matrix4());
  for (const { list, like } of piles.values()) {
    const m = new THREE.Mesh(mergeGeometries(list)!, like.material);
    // Small parts sit inside the shadow of what carries them
    m.geometry.computeBoundingSphere();
    m.castShadow = like.castShadow && m.geometry.boundingSphere!.radius > 5;
    m.receiveShadow = like.receiveShadow;
    root.add(m);
    list.forEach((g) => g.dispose());
  }
  for (const m of joined) {
    m.geometry.dispose();
    // Whatever still hangs on it stays; the mesh itself is drawn no more
    if (m.children.length) m.layers.disableAll();
    else m.removeFromParent();
  }
}
/** A weight on a spring: gets there, overshoots a hair, settles */
export function spring(value: number, stiffness: number, damping: number, limit = 1e9) {
  let v = 0;
  return {
    get value() { return value; },
    get speed() { return v; },
    set: (x: number) => { value = x; v = 0; },
    to: (goal: number, dt: number) => {
      for (let i = 0; i < 3; i++) {
        const h = dt / 3;
        v += ((goal - value) * stiffness - v * damping) * h;
        v = Math.max(-limit, Math.min(limit, v));
        value += v * h;
      }
      return value;
    },
  };
}
/** A rounded body, between a ball and a box; fewer segments give its drawing */
export function pebble(x: number, y: number, z: number, u: number, v: number, power = 2.7) {
  const g = new THREE.SphereGeometry(1, u, v);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)];
    const r = (Math.abs(a) ** power + Math.abs(b) ** power + Math.abs(c) ** power) ** (-1 / power);
    p.setXYZ(i, a * r * x, b * r * y, c * r * z);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const w = mergeVertices(g, 1e-3);
  w.computeVertexNormals();
  w.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(w.attributes.position.count * 2), 2));
  return w;
}

/** Key light with a soft shadow, plus a cool fill */
export function lights(scene: THREE.Scene, reach: number, power = 1) {
  const key = new THREE.DirectionalLight('#fff1dc', 3.2 * power);
  key.position.set(-reach * 0.7, reach * 1.6, reach * 0.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -reach;
  key.shadow.camera.right = key.shadow.camera.top = reach;
  key.shadow.camera.far = reach * 5;
  key.shadow.radius = 3.4;
  key.shadow.normalBias = reach * 0.002;
  key.shadow.bias = -0.0004;
  const fill = new THREE.DirectionalLight('#7ea9ff', 0.9 * power);
  fill.position.set(reach, reach * 0.8, -reach * 0.5);
  scene.add(key, fill);
  return { key, fill };
}
/** Lets a model stand on the page itself: only its shadow is drawn */
export function floor(size: number, opacity = 0.5) {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ color: '#020a1e', opacity }));
  f.rotation.x = -Math.PI / 2;
  f.receiveShadow = true;
  return f;
}
