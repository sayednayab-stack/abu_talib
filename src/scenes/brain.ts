import * as THREE from 'three';
import { breath, calm, clamp, ease, smooth, type Pointer } from './engine';
import { M, at, block, compact, fused, group, halo, print, puffs, rod, sheet, solid } from './parts';
import { routes, type Block } from './route';

/** His flight controller. Places are read off its picture: 17.5 of its pixels are one unit, its middle is 767, 497. */
const [W, D, T, K] = [54, 50.3, 1.6, 26];
const spot = (x: number, y: number): [number, number] => [(x - 767) / 17.5, (y - 497) / 17.5];

/** The story, in seconds: the empty board, the parts dropping on, one turn, ten seconds of names, and back together */
const DROP = 1.5, TURN = 5.2, OPEN = 8.4, NAMES = 9.3, CLOSE = NAMES + 10, DONE = CLOSE + 1.7;

/** Capacitors and resistors: place, length, standing upright in the picture, capacitor */
const SMALL = [
  [486, 121, 46, 0, 1], [556, 136, 48, 0, 0], [568, 174, 42, 0, 1], [568, 208, 42, 0, 1], [941, 204, 34, 1, 0], [977, 203, 50, 1, 1], [1049, 257, 56, 1, 1], [1110, 204, 40, 0, 0], [1126, 268, 46, 0, 0], [1178, 276, 36, 1, 0],
  [1124, 315, 44, 0, 1], [493, 338, 18, 0, 1], [523, 338, 24, 0, 0], [385, 371, 58, 0, 1], [370, 429, 56, 0, 1], [370, 472, 56, 0, 1], [614, 475, 54, 1, 1], [430, 532, 82, 1, 1], [481, 532, 82, 1, 1], [574, 488, 20, 0, 1],
  [613, 569, 46, 0, 0], [699, 403, 42, 0, 1], [836, 403, 42, 0, 1], [930, 462, 44, 0, 1], [930, 500, 42, 0, 0], [928, 552, 48, 1, 1], [1142, 364, 24, 0, 1], [1143, 412, 44, 1, 1], [1143, 467, 24, 0, 0], [1145, 526, 48, 1, 1],
  [640, 717, 34, 1, 0], [669, 724, 50, 1, 1], [872, 722, 48, 1, 1], [902, 718, 34, 1, 0], [640, 789, 46, 1, 1], [901, 784, 42, 1, 0], [637, 873, 50, 1, 1], [897, 873, 50, 1, 1],
];
/** Chips: place, size, legs along the top and along the side, name */
const CHIPS: [number, number, number, number, number, number, string][] = [
  [554, 277, 3.4, 3.4, 2, 4, ''], [560, 412, 1.8, 2.3, 2, 0, ''], [559, 522, 2.4, 2.1, 2, 2, ''], [373, 541, 2.3, 2.3, 0, 3, ''], [989, 262, 2.3, 2.1, 2, 2, ''],
  [1042, 399, 5.9, 5.3, 5, 6, 'BMP280'], [1047, 531, 5.9, 5.3, 6, 6, 'HMC5883L'], [770, 762, 7.4, 3.8, 7, 4, 'CH340C'], [770, 503, 7.4, 7.2, 7, 8, 'MPU6050'],
];
const HOLES = [[362, 113], [1174, 113], [357, 858], [1179, 858]].map(([x, y]) => spot(x, y));

const LID = new THREE.MeshStandardMaterial({ color: '#77726e', roughness: 0.5, metalness: 0.85, envMapIntensity: 0.55 });
const PIN = new THREE.MeshStandardMaterial({ color: '#ffc65c', roughness: 0.35, metalness: 0.5, emissive: '#6b430a' });
/** Print that stays readable in the shade */
function lit(o: THREE.Mesh) {
  const m = o.material as THREE.MeshStandardMaterial;
  m.emissive.set('#ffffff');
  m.emissiveMap = m.map;
  m.emissiveIntensity = 0.55;
  return o;
}

function chip(w: number, d: number, nx: number, nz: number, name: string) {
  const h = Math.max(0.9, d * 0.2);
  const leg = (x: number, z: number, r: number): Parameters<typeof fused>[0] => [[new THREE.BoxGeometry(0.34, h * 0.4, 0.3), x, h * 0.3, z, 0, r], [new THREE.BoxGeometry(0.4, 0.14, 0.3), x + Math.cos(r) * 0.3, 0.07, z - Math.sin(r) * 0.3, 0, r]];
  const row = (n: number, size: number) => Array.from({ length: n }, (_, i) => (n > 1 ? (i / (n - 1) - 0.5) * size * 0.8 : 0));
  const legs = [...row(nx, w).flatMap((x) => [...leg(x, d / 2, -Math.PI / 2), ...leg(x, -d / 2, Math.PI / 2)]), ...row(nz, d).flatMap((z) => [...leg(w / 2, z, 0), ...leg(-w / 2, z, Math.PI)])];
  const g = group(at(solid(block(w, h, d, 0.14), M.black), 0, h * 0.62, 0), fused(legs, M.steel));
  if (name) g.add(at(lit(print([name], w * 0.94, 1.9, '#f2f4f8', 0.95)), 0, h * 1.13, 0));
  return g;
}

/** The radio module: a board of its own, a metal lid and the antenna */
function esp() {
  const [w, d] = [15.2, 19.2];
  const gold: Parameters<typeof fused>[0] = [];
  const line = (x: number, z: number, a: number, b: number) => gold.push([new THREE.BoxGeometry(a, 0.06, b), x, 0.95, z]);
  // The antenna runs up and down so that its whole length fits
  for (let i = 0; i < 7; i++) line(-6 + i * 2, i % 6 ? -7.7 : -7, 0.5, i % 6 ? 2.6 : 4);
  for (let i = 0; i < 6; i++) line(-5 + i * 2, i % 2 ? -6.4 : -9, 2.5, 0.5);
  const pads: Parameters<typeof fused>[0] = [];
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) pads.push([new THREE.BoxGeometry(1, 0.95, 0.6), s * 7.7, 0.46, -2.7 + i * 1.3]);
  for (let i = 0; i < 8; i++) pads.push([new THREE.BoxGeometry(0.6, 0.95, 0.8), -5 + i * 1.43, 0.46, 9.7]);
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 12), new THREE.MeshStandardMaterial({
    transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    map: sheet(620, 600, (q) => {
      q.strokeStyle = q.fillStyle = '#ffffff';
      q.lineWidth = 15;
      q.lineCap = 'round';
      for (const r of [38, 70, 102]) { q.beginPath(); q.arc(310, 190, r, -2.35, -0.79); q.stroke(); }
      q.beginPath(); q.arc(310, 184, 13, 0, 7); q.fill();
      q.textAlign = 'center';
      q.font = '700 74px "Saira Variable", sans-serif';
      q.fillText('ESP32-WROOM-32', 310, 305, 560);
      q.fillStyle = '#15181d';
      q.beginPath(); q.arc(60, 540, 16, 0, 7); q.fill();
    }),
  }));
  lid.rotation.x = -Math.PI / 2;
  return group(at(solid(block(w, 0.85, d, 0.1), M.board), 0, 0.46, 0), fused(gold, M.gold), fused(pads, M.steel), at(solid(block(13, 2.3, 12.6, 0.35), LID), 0, 2, 2.2), at(lit(lid), 0, 3.17, 2.2));
}
function usbC() {
  const shell = solid(block(9.2, 3.3, 7.4, 1.5), M.steel);
  const mouth = solid(block(7.4, 1.7, 0.3, 0.14), M.black);
  return group(at(shell, 0, 1.7, 0), at(mouth, 0, 1.7, 3.65), fused([-1, 1].flatMap((s) => [-1.8, 1.4].map((z): Parameters<typeof fused>[0][0] => [new THREE.BoxGeometry(1, 0.5, 1.2), s * 4.7, 0.25, z])), M.steel));
}
const button = () => group(at(solid(block(3.7, 1.5, 3.2, 0.25), M.steel), 0, 0.75, 0), at(solid(rod(1.05, 1, 24), M.black), 0, 1.8, 0), fused([-1, 1].map((s): Parameters<typeof fused>[0][0] => [new THREE.BoxGeometry(0.9, 0.3, 1.1), s * 2.1, 0.15, 0]), M.steel));
const coil = () => group(at(solid(block(5.5, 3, 5.7, 0.7), M.dull), 0, 1.6, 0), at(print(['100'], 4, 2.2, '#14171c', 0.95), 0, 3.12, 0));
const pins = () => group(at(solid(block(6.2, 2, 2.1, 0.15), M.black), 0, 1, 0), fused([-1, 0, 1].map((i) => [new THREE.BoxGeometry(0.62, 7, 0.62), i * 2.08, 3.6, 0]), PIN));

/** The empty board: black coating, its white print and a pair of bare pads for every part that is still to come */
function slab() {
  const s = new THREE.Shape();
  const [x, y, r] = [W / 2, D / 2, 4.2];
  s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); s.absarc(x - r, -y + r, r, Math.PI * 1.5, Math.PI * 2);
  s.closePath();
  for (const [a, b] of HOLES) {
    const h = new THREE.Path();
    h.absarc(a, -b, 1.45, 0, Math.PI * 2);
    s.holes.push(h);
  }
  const keep: Block[] = HOLES.map(([a, b]) => ({ x: a + x - 3, y: b + y - 3, w: 6, h: 6 }));
  const paths = routes(W, D, 0.85, 260, 9, keep);
  const layer = (base: string, copper: string, pad: string, ink: string, color: boolean) => {
    const t = sheet(W * K, D * K, (q) => {
      q.fillStyle = base;
      q.fillRect(0, 0, W * K, D * K);
      q.scale(K, K);
      q.translate(x, y);
      q.lineJoin = q.lineCap = 'round';
      q.strokeStyle = copper;
      q.lineWidth = 0.32;
      q.beginPath();
      for (const p of paths) p.forEach(([a, b], i) => (i ? q.lineTo(a - x, b - y) : q.moveTo(a - x, b - y)));
      q.stroke();
      q.fillStyle = pad;
      const box = (a: number, b: number, w: number, h: number) => q.fillRect(a - w / 2, b - h / 2, w, h);
      for (const [a, b] of HOLES) { q.beginPath(); q.arc(a, b, 2.6, 0, 7); q.fill(); }
      for (const [px, py, l, up] of SMALL) {
        const [a, b] = spot(px, py);
        const u = l / 17.5;
        for (const e of [-0.44, 0.44]) box(a + (up ? 0 : e * u), b + (up ? e * u : 0), up ? u * 0.6 : u * 0.34, up ? u * 0.34 : u * 0.6);
      }
      for (const [px, py, w, d, nx, nz] of CHIPS) {
        const [a, b] = spot(px, py);
        for (let i = 0; i < nx; i++) for (const e of [-1, 1]) box(a + (i / (nx - 1) - 0.5) * w * 0.8, b + e * (d / 2 + 0.4), 0.42, 0.9);
        for (let i = 0; i < nz; i++) for (const e of [-1, 1]) box(a + e * (w / 2 + 0.4), b + (i / (nz - 1) - 0.5) * d * 0.8, 0.9, 0.42);
      }
      const [ex, ey] = spot(768, 206);
      for (let i = 0; i < 9; i++) for (const e of [-1, 1]) box(ex + e * 7.8, ey - 2.7 + i * 1.3, 1.5, 0.75);
      for (let i = 0; i < 8; i++) box(ex - 5 + i * 1.43, ey + 9.8, 0.75, 1.3);
      box(ex, ey + 2, 5, 5);
      const [ix, iy] = spot(478, 418);
      box(ix - 2, iy, 1.6, 5.4); box(ix + 2, iy, 1.6, 5.4);
      const [ux, uy] = spot(769, 870);
      for (let i = 0; i < 10; i++) box(ux - 3 + i * 0.67, uy - 1.5, 0.36, 1.2);
      for (const e of [-1, 1]) { box(ux + e * 4.7, uy - 0.2, 1.4, 1.5); box(ux + e * 4.7, uy + 3, 1.4, 1.5); }
      for (const bx of [540, 995]) for (const e of [-1, 1]) { const [a, b] = spot(bx, 837); box(a + e * 2.1, b, 1.4, 1.5); }
      const ring = (a: number, b: number) => { q.beginPath(); q.arc(a, b, 0.8, 0, 7); q.fill(); };
      for (const mx of [393, 556, 987, 1146]) for (let i = -1; i < 2; i++) { const [a, b] = spot(mx, 700); ring(a + i * 2.08, b); }
      for (let i = -1; i < 2; i++) { const [a, b] = spot(372, 258); ring(a, b + i * 2.08); }

      // White print
      q.strokeStyle = q.fillStyle = ink;
      q.lineWidth = 0.2;
      const words = (l: string, px: number, py: number, size: number, align: CanvasTextAlign = 'center') => { const [a, b] = spot(px, py); q.font = `650 ${size}px "Saira Variable", sans-serif`; q.textAlign = align; q.textBaseline = 'middle'; q.fillText(l, a, b); };
      const frame = (x0: number, y0: number, x1: number, y1: number) => { const [a, b] = spot(x0, y0); q.beginPath(); q.roundRect(a, b, (x1 - x0) / 17.5, (y1 - y0) / 17.5, 0.8); q.stroke(); };
      const run = (...p: [number, number][]) => { q.beginPath(); p.forEach(([a, b], i) => (i ? q.lineTo(...spot(a, b)) : q.moveTo(...spot(a, b)))); q.stroke(); };
      q.beginPath(); q.roundRect(-x + 0.3, -y + 0.3, W - 0.6, D - 0.6, 4); q.stroke();
      words('FRONT', 1032, 131, 2);
      q.beginPath(); q.moveTo(...spot(1032, 70)); q.lineTo(...spot(1056, 105)); q.lineTo(...spot(1008, 105)); q.fill();
      frame(337, 190, 409, 326); frame(405, 160, 491, 310); run([405, 194], [491, 194]);
      ['GPS', 'TX', 'RX', 'GND'].forEach((l, i) => words(l, 426, 179 + i * 37, 1.65, 'left'));
      [393, 556, 987, 1146].forEach((mx, i) => { frame(mx - 59, 670, mx + 59, 775); run([mx - 59, 737], [mx + 59, 737]); words(`M${i + 1}`, mx, 757, 1.9); });
      words('BOOT', 540, 893, 1.8); words('RST', 997, 893, 1.8);
      run([603, 346], [603, 378], [643, 415]); run([934, 346], [934, 378], [894, 415]);
      run([661, 555], [661, 575], [703, 612]); run([878, 555], [878, 575], [838, 612]);
      // The little drone
      q.lineWidth = 0.5;
      run([722, 632], [822, 682]); run([822, 632], [722, 682]);
      q.lineWidth = 0.3;
      for (const [a, b, e] of [[722, 630, -1], [822, 630, 1], [722, 684, 1], [822, 684, -1]]) run([a - 15, b - e * 5], [a + 15, b + e * 5]);
      const [cx, cy] = spot(772, 657);
      q.beginPath(); q.roundRect(cx - 0.95, cy - 0.95, 1.9, 1.9, 0.6); q.fill();
    }, color);
    t.repeat.set(1 / W, 1 / D);
    t.offset.set(0.5, 0.5);
    return t;
  };
  const face = new THREE.MeshStandardMaterial({ map: layer('#07080c', '#171b25', '#ffc65c', '#f2f4f8', true), roughnessMap: layer('#006800', '#005800', '#0040ff', '#00d000', false), metalness: 1, roughness: 1, envMapIntensity: 0.4 });
  face.metalnessMap = face.roughnessMap;
  const m = solid(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 20 }), M.fr4);
  m.material = [face, M.fr4] as unknown as THREE.MeshStandardMaterial;
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** Something that drops onto the board, rises off it and comes back */
interface Piece { o?: THREE.Object3D; half: number; x: number; z: number; rise: number; from: number; y: number; k: number; down: boolean }

/** `tags` and `lines` belong to NAMED below, in the same order */
export async function brain(camera: THREE.Camera, tags: HTMLElement[], lines: SVGElement[]) {
  const model = new THREE.Group();
  model.add(slab());
  await breath();
  const list: [THREE.Object3D, number, number, number, number?][] = CHIPS.map(([x, y, w, d, nx, nz, name], i) => [chip(w, d, nx, nz, name), x, y, i < 5 ? 14 : 23]);
  await breath();
  list.push([coil(), 478, 418, 20], [button(), 540, 837, 13], [button(), 995, 837, 13], [pins(), 372, 258, 19, Math.PI / 2], ...[393, 556, 987, 1146].map((x): [THREE.Object3D, number, number, number] => [pins(), x, 700, 17]), [usbC(), 769, 885, 10], [esp(), 768, 206, 32]);
  await breath();
  const big: Piece[] = list.map(([o, px, py, rise, turn = 0], i) => {
    const [x, z] = spot(px, py);
    model.add(at(o, x, T, z, turn));
    compact(o);
    const half = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).x / 2;
    return { o, half, x, z, rise, from: DROP + 1.2 + i * 0.09 + (i === list.length - 1 ? 0.3 : 0), y: 0, k: 0, down: false };
  });
  const small: Piece[] = SMALL.map(([px, py], i) => {
    const [x, z] = spot(px, py);
    return { half: 0.5, x, z, rise: 6 + ((i * 7) % 5) * 1.3, from: DROP + i * 0.032, y: 0, k: 0, down: false };
  });
  const all = [...small, ...big];
  // The small ones all have the same shape, so they are drawn together
  const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
    const o = new THREE.InstancedMesh(g, m, n);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    model.add(o);
    return o;
  };
  const caps = SMALL.filter((s) => s[4]).length;
  const body = block(0.68, 0.24, 0.52, 0.03).translate(0, 0.13, 0);
  const brown = many(body, new THREE.MeshStandardMaterial({ color: '#c07a2c', roughness: 0.5 }), caps);
  const black = many(body, M.black, SMALL.length - caps);
  const ends = many(fused([-1, 1].map((s) => [new THREE.BoxGeometry(0.2, 0.27, 0.55), s * 0.4, 0.135, 0]), M.steel).geometry, M.steel, SMALL.length);
  const smoke = puffs(80, '#dfe7f7', 5, 0.14, 1.5, 9);
  const sparks = puffs(160, '#ffc46a', 0.9, 1.6, 2.4, -70, true);
  const joint = halo('#ffd9a0', 1);
  model.add(smoke.o, sparks.o, joint.s);

  /** What the names point at, left column first and each from top to bottom, as in the page */
  const NAMED = [big[big.length - 1], big[12], big[0], big[9], big[8], big[13], big[10], small[5], big[5], big[6], big[7], big[11], big[17]];

  let [clock, heat, hx, hy] = [0, 0, 0, 0];
  const [v, m, q, e, p3, s3] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()];
  let shown = 0;
  return {
    g: model,
    restart: () => {
      clock = calm ? NAMES + 1 : 0;
      all.forEach((a) => (a.down = false));
    },
    /** `here` runs from 0, out of sight, to 1; `far` is how far the camera stands back */
    update: (dt: number, t: number, p: Pointer, here: number, far: number, narrow: boolean) => {
      model.visible = here > 0.001;
      if (!model.visible && !shown) return;
      if (!calm) clock += dt;
      const c = clock;
      const thud = (a: Piece, n: number) => {
        joint.s.position.set(a.x, T + 2, a.z);
        heat = 1;
        for (let i = 0; i < n; i++) sparks.emit(a.x, T + 1, a.z, (Math.random() - 0.5) * 50, 10 + Math.random() * 28, (Math.random() - 0.5) * 50, 0.3 + Math.random() * 0.3);
        for (let i = 0; i < n / 2; i++) smoke.emit(a.x, T + 2, a.z, (Math.random() - 0.5) * 6, 5 + Math.random() * 6, (Math.random() - 0.5) * 6, 1 + Math.random());
      };
      for (const a of all) {
        // Dropped, not faded: speed builds up on the way down and it gives one short bounce
        const f = calm ? 9 : (c - a.from) / 0.36;
        const drop = f < 1 ? 55 * (1 - f * f) : f < 1.5 ? Math.sin((f - 1) * 6.283) * 0.7 : 0;
        // The highest lets go first and comes home last
        const late = (32 - a.rise) * 0.01;
        a.k = smooth(OPEN + late, OPEN + late + 0.8, c) * (1 - smooth(CLOSE + late * 2, CLOSE + late * 2 + 0.75, c));
        if (a.k > 0.5) a.down = false;
        const home = f >= 1 && a.k < 0.004;
        if (home && !a.down) {
          a.down = true;
          if (!calm) thud(a, a.o ? 7 : 2);
        }
        a.y = T + drop + a.k * a.rise * (narrow ? 1.7 : 1);
        if (!a.o) continue;
        a.o.visible = f > 0;
        a.o.position.set(a.x * (1 + a.k * 0.24), a.y, a.z * (1 + a.k * 0.24));
        a.o.rotation.z = f < 1 ? (1 - f) * 0.4 : 0;
      }
      let [n, l] = [0, 0];
      SMALL.forEach(([, , len, up, cap], i) => {
        const a = small[i];
        const u = c >= a.from || calm ? len / 17.5 : 0;
        m.compose(p3.set(a.x * (1 + a.k * 0.24), a.y, a.z * (1 + a.k * 0.24)), q.setFromEuler(e.set(0, up ? Math.PI / 2 : 0, 0)), s3.set(u, u, u));
        ends.setMatrixAt(i, m);
        if (cap) brown.setMatrixAt(n++, m);
        else black.setMatrixAt(l++, m);
      });
      for (const o of [ends, brown, black]) o.instanceMatrix.needsUpdate = true;
      heat = Math.max(0, heat - dt * 6);
      joint.m.opacity = heat * 0.8;
      joint.s.scale.setScalar(6 + heat * 10);
      sparks.step(dt);
      smoke.step(dt);

      const open = smooth(OPEN, OPEN + 1, c) * (1 - smooth(CLOSE, CLOSE + 1, c));
      const show = smooth(TURN, TURN + 0.6, c) * (1 - smooth(TURN + 2.5, TURN + 3.1, c));
      // Once it is whole again the board leans toward the pointer
      const free = p.inside && c > DONE ? 1 : 0;
      hx = ease(hx, free * p.x * 0.7, 4, dt);
      hy = ease(hy, free * p.y * -0.3, 4, dt);
      const turn = smooth(TURN, TURN + 3, c) * Math.PI * 2 + (calm ? 0 : Math.sin(t * 0.7) * 0.07) + (1 - here) * -2.4 + hx;
      const tip = 0.52 - open * 0.08 - show * 0.14 + hy;
      model.rotation.set(tip, turn, 0);
      model.scale.setScalar((narrow ? 3.5 - open * 1.75 : 2.8 - open * 0.7) * (0.6 + here * 0.4));
      model.position.set(0, 4 - open * (narrow ? 42 : 30) + show * 5 - (1 - here) * far * 0.62, 0);

      const now = smooth(NAMES - 0.4, NAMES, c) * (1 - smooth(CLOSE - 0.1, CLOSE + 0.2, c)) * here;
      if (now || shown) names(now);
      shown = now;
    },
  };

  /** A thin line from every name to its part */
  function names(now: number) {
    const stage = tags[0]?.offsetParent?.parentElement;
    if (!stage) return;
    model.updateMatrixWorld();
    const [w, h] = [stage.clientWidth, stage.clientHeight];
    const ends = tags.map((el, i) => {
      const a = NAMED[i];
      const col = el.parentElement!;
      const left = col.offsetLeft < w / 2;
      model.localToWorld(v.set(a.x * (1 + a.k * 0.24) + (left ? -a.half : a.half), a.y + 1, a.z * (1 + a.k * 0.24))).project(camera);
      return { left, x: col.offsetLeft + (left ? el.offsetLeft + el.offsetWidth + 8 : el.offsetLeft - 8), y: col.offsetTop + el.offsetTop + 13, px: ((v.x + 1) / 2) * w, py: ((1 - v.y) / 2) * h };
    });
    ends.forEach(({ left, x, y, px, py }, i) => {
      const step = clamp(Math.abs(px - x) * 0.3, 6, 46) * (left ? 1 : -1);
      lines[i]?.setAttribute('points', `${x.toFixed(1)},${y.toFixed(1)} ${(x + step).toFixed(1)},${y.toFixed(1)} ${px.toFixed(1)},${py.toFixed(1)}`);
    });
    stage.style.setProperty('--names', now.toFixed(3));
  }
}
