import * as THREE from 'three';
import { aim, calm, clamp, ease, smooth, type View } from './engine';
import { M, at, block, can, crystal, group, halo, header, led, lights, puffs, qfp, screw, sheet, smd, solid } from './parts';
import { bake, rehearse, type Baked } from './bake';
import { random, routes, type Block, type Point } from './route';

/* ---- Letters cut like copper: straight sides, 45 degree corners ---- */
type P = [number, number];
const S = 1.65;
const C = 1.15;
const LETTERS: Record<string, { w: number; out: P[]; holes?: P[][] }> = {
  A: { w: 5.4, out: [[0, 0], [0, 7 - C], [C, 7], [5.4 - C, 7], [5.4, 7 - C], [5.4, 0], [5.4 - S, 0], [5.4 - S, 2], [S, 2], [S, 0]], holes: [[[S, 3.45], [5.4 - S, 3.45], [5.4 - S, 5.1], [5.4 - S - 0.4, 5.5], [S + 0.4, 5.5], [S, 5.1]]] },
  B: { w: 5.4, out: [[0, 0], [0, 7], [5.4 - C, 7], [5.4, 7 - C], [5.4, 4.25], [4.65, 3.5], [5.4, 2.75], [5.4, C], [5.4 - C, 0]], holes: [[[S, 1.45], [5.4 - S, 1.45], [5.4 - S, 2.8], [S, 2.8]], [[S, 4.2], [5.4 - S, 4.2], [5.4 - S, 5.55], [S, 5.55]]] },
  U: { w: 5.4, out: [[0, 7], [S, 7], [S, 1.95], [S + 0.45, 1.5], [5.4 - S - 0.45, 1.5], [5.4 - S, 1.95], [5.4 - S, 7], [5.4, 7], [5.4, C], [5.4 - C, 0], [C, 0], [0, C]] },
  T: { w: 5.4, out: [[0, 7], [5.4, 7], [5.4, 5.5], [2.7 + S / 2, 5.5], [2.7 + S / 2, 0], [2.7 - S / 2, 0], [2.7 - S / 2, 5.5], [0, 5.5]] },
  L: { w: 4.7, out: [[0, 7], [S, 7], [S, 1.5], [4.7, 1.5], [4.7, 0], [C, 0], [0, C]] },
  I: { w: S, out: [[0, 0], [0, 7], [S, 7], [S, 0]] },
};
const GAP = 0.85;
const width = (word: string) => [...word].reduce((n, c) => n + LETTERS[c].w + GAP, -GAP);

function word(text: string, scale: number, material: THREE.Material) {
  const g = new THREE.Group();
  let x = 0;
  for (const c of text) {
    const { w, out, holes = [] } = LETTERS[c];
    const v = (p: P[]) => p.map(([a, b]) => new THREE.Vector2(a * scale, b * scale));
    const shape = new THREE.Shape(v(out));
    shape.holes = holes.map((h) => new THREE.Path(v(h)));
    const m = solid(new THREE.ExtrudeGeometry(shape, { depth: 1.5, bevelThickness: 0.5, bevelSize: 0.45, bevelOffset: -0.45, bevelSegments: 3 }), material);
    m.rotation.x = -Math.PI / 2;
    m.position.x = x * scale;
    g.add(m);
    x += w + GAP;
  }
  return g;
}

/* ---- Current running through the copper ---- */
function current(paths: { points: P[]; phase: number }[]) {
  const pos: number[] = [];
  const run: number[] = [];
  for (const { points, phase } of paths) {
    let s = 0;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dx, dz) || 1;
      const [nx, nz] = [(-dz / l) * 0.62, (dx / l) * 0.62];
      const q = [[a, 1, s], [b, 1, s + l], [a, -1, s], [a, -1, s], [b, 1, s + l], [b, -1, s + l]] as [P, number, number][];
      for (const [p, k, d] of q) {
        pos.push(p[0] + nx * k, 0.09, p[1] + nz * k);
        run.push(d, phase, k);
      }
      s += l;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('run', new THREE.Float32BufferAttribute(run, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, power: { value: 0 } },
    vertexShader: 'attribute vec3 run; varying vec3 r; void main(){ r = run; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time, power; varying vec3 r;
      void main(){ float d = mod(time * 46.0 + r.y * 210.0, 210.0) - r.x; float a = d > 0.0 && d < 26.0 ? pow(1.0 - d / 26.0, 2.0) : 0.0;
        float core = smoothstep(1.0, 0.25, abs(r.z)); gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.88, 0.55), a), sqrt(a) * core * power); }`,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return { mesh, m };
}

/** The first screen: a circuit board with his name in gold and his photo on its display */
export function hero(photo: THREE.Texture): View {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 10, 900);
  const { key, fill } = lights(scene, 120);
  // Nothing on the board moves, so it is lit once, photographed, and the photographs are worn by its shape
  key.shadow.autoUpdate = false;
  key.intensity = 1.8;
  fill.intensity = 0.9;
  scene.environmentIntensity = 0.58;
  let baked: Baked | null = null;
  let r: THREE.WebGLRenderer | null = null;
  let live: THREE.Object3D[] = [];
  const spill = new THREE.Vector3();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const spot = new THREE.Vector3();
  // The display starts like a real one: backlight, then the picture line by line from the top
  const boot = { value: 0 };
  const screen = new THREE.MeshBasicMaterial({ map: photo, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  screen.onBeforeCompile = (s) => {
    s.uniforms.boot = boot;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float boot;').replace('#include <map_fragment>', `#include <map_fragment>
      float line = 1.0 - vMapUv.y;
      float shown = clamp((boot - 0.22) / 0.78, 0.0, 1.0) * 1.02;
      float row = floor(line * 46.0) / 46.0;
      vec3 dark = vec3(0.012, 0.03, 0.075) * smoothstep(0.0, 0.18, boot);
      float hot = smoothstep(0.05, 0.0, shown - row) * step(row, shown) * step(boot, 0.999);
      diffuseColor.rgb = mix(dark, diffuseColor.rgb, step(row, shown)) + vec3(0.35, 0.6, 1.0) * hot * 0.6;
      vec2 cell = vMapUv * vec2(240.0, 320.0);
      float near = smoothstep(0.55, 0.15, fwidth(cell.x));
      diffuseColor.rgb *= 1.0 - near * 0.35 * (1.0 - smoothstep(0.0, 0.18, min(fract(cell.x), fract(cell.y))));`);
  };
  const motes = puffs(70, '#ffe9c4', 1.5, 0.55, 0.25, 0, true);
  scene.add(motes.o);
  let lampsAt: THREE.SpriteMaterial[] = [];
  const focus = new THREE.Vector3();
  let [px, py, lean, torch] = [0, 0, 0, 0];
  let on = calm ? 9 : 0;
  // A soft window reflection on the display glass
  const gleam = sheet(128, 128, (q) => {
    const g = q.createLinearGradient(0, 0, 90, 128);
    [[0, 0.16], [0.42, 0.05], [0.43, 0], [1, 0]].forEach(([o, a]) => g.addColorStop(o, `rgba(210,228,255,${a})`));
    q.fillStyle = g;
    q.fillRect(0, 0, 128, 128);
  });
  let board = new THREE.Group();
  let flow: ReturnType<typeof current> | null = null;
  let power: ReturnType<typeof led>[] = [];
  let built = 0;
  const gold = M.gold.clone();
  gold.roughness = 0.24;
  gold.envMapIntensity = 0.85;

  function build(a: number) {
    scene.remove(board);
    baked?.dispose();
    baked = null;
    live = [];
    board.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const m = o.material as THREE.MeshStandardMaterial;
      if (m.map && m.map !== photo) [m.map, m.roughnessMap, m.bumpMap].forEach((t) => t?.dispose());
    });
    board = new THREE.Group();
    scene.add(board);
    const wide = a > 1;
    const cw = wide ? (50 * a * Math.min(innerWidth - 40, 1320) * 0.97) / innerWidth : 50 * a * 0.83;
    const W = 100 * a * 1.55;
    const D = 172;
    const keep: (Block & { ink: boolean })[] = [];
    const reserve = (x: number, z: number, w: number, d: number, pad = 1.6, ink = true) => keep.push({ x: x - w / 2 - pad + W / 2, y: z - d / 2 - pad + D / 2 + 8, w: w + pad * 2, h: d + pad * 2, ink });
    const put = (o: THREE.Object3D, x: number, z: number, w: number, d: number, ry = 0) => {
      board.add(at(o, x, 0, z, ry));
      reserve(x, z, w, d);
    };

    // The name
    const k = wide ? Math.min((cw * 1.06) / width('TALIB'), 3.6) : Math.min((cw * 2) / width('TALIB'), 1.55);
    const cap = 7 * k;
    const top = wide ? -36 : 2.6;
    const lead = wide ? 4.5 : 2.4;
    board.add(at(word('ABU', k, gold), -cw, 0.3, top + cap), at(word('TALIB', k, gold), -cw, 0.3, top + cap * 2 + lead));
    reserve(-cw + (width('ABU') * k) / 2, top + cap / 2, width('ABU') * k, cap, 2.2, false);
    reserve(-cw + (width('TALIB') * k) / 2, top + cap * 1.5 + lead, width('TALIB') * k, cap, 2.2, false);
    const cs = Math.min(cap * 0.62, 14);
    const cx = -cw + (width('ABU') + (width('TALIB') - width('ABU')) / 2 + 0.4) * k;
    focus.set(cx, 0, top + cap / 2);
    put(qfp(cs, 12, ['5TH SEM', 'ELECTRONICS']), cx, top + cap / 2, cs * 1.3, cs * 1.3);

    // The display with the photo
    const sh = wide ? 58 : 34;
    const sw = sh * 0.75;
    const dx = wide ? cw - sw / 2 - 3 : a > 0.6 ? -cw + sw / 2 + 2 : 0;
    const dz = wide ? -6 : -21.5;
    const glass = new THREE.MeshBasicMaterial({ map: gleam, transparent: true, depthWrite: false, toneMapped: false });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), screen);
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), glass);
    face.rotation.x = shine.rotation.x = -Math.PI / 2;
    face.position.y = 2.74;
    shine.position.y = 2.84;
    const e = wide ? 3 : 1.7;
    const tabs = [-1, 1].flatMap((i) => [-1, 1].map((j) => at(screw(e * 0.62), i * (sw / 2 + e * 0.35), 1.3, j * (sh / 2 + e * 1.25))));
    const display = group(at(solid(block(sw + e * 2.6, 1.3, sh + e * 4.6, 0.3), M.board), 0, 0.65, 0), at(solid(block(sw + 1.4, 2.4, sh + 1.4, 0.35), M.matte), 0, 1.4, 0), face, shine, ...tabs);
    display.rotation.x = 0.1;
    display.position.set(dx, 3.4, dz);
    board.add(display);
    live.push(face, shine);
    spill.set(dx - sw / 2 - 6, 12, dz + sh * 0.1);
    reserve(dx, dz, sw + e * 2.6, sh + e * 4.6, 2);

    // Kept clear for the words on top of the picture
    if (wide) reserve(-cw + 48, 38, 112, 34, 0, false);
    else reserve(0, 41, cw * 2.2, 28, 0, false);

    power = [];
    lampsAt = [];
    const lamp = (x: number, z: number, c: string) => {
      const l = led(c, wide ? 3 : 2);
      power.push(l);
      live.push(l.g.children[0]);
      const h = halo(c, wide ? 13 : 8);
      lampsAt.push(h.m);
      live.push(h.s);
      board.add(at(h.s, x, 2, z));
      put(l.g, x, z, 3, 2);
    };
    if (wide) {
      const mid = (-cw + width('TALIB') * k + dx - sw / 2 - e) / 2;
      put(can(3.4, 6), mid + 3, -34, 8, 8);
      put(can(3.4, 6), mid - 5, -34, 8, 8);
      put(crystal(), mid, 17, 12, 6);
      put(header(8), dx, dz + sh / 2 + 16, 21, 3);
      reserve(dx - 10, -52, 90, 8, 0, false);
      [0, 1, 2].forEach((i) => lamp(Math.min(mid - 4, dx - sw / 2 - e * 1.3 - 14.5) + i * 5, 30, i ? '#ffb02e' : '#4dff9a'));
    } else {
      [0, 1, 2].forEach((i) => lamp(dx - 5 + i * 5, -44.5, i ? '#ffb02e' : '#4dff9a'));
    }
    const rnd = random(9);
    for (let i = 0, n = 0; i < 400 && n < (wide ? 46 : 16); i++) {
      const [x, z] = [(rnd() - 0.5) * W * 0.96, -78 + rnd() * 140];
      const s = wide ? 2.6 + rnd() * 1.6 : 1.8 + rnd() * 0.8;
      const [u, v] = [x + W / 2, z + D / 2 + 8];
      if (keep.some((b) => u > b.x - 4 && u < b.x + b.w + 4 && v > b.y - 4 && v < b.y + b.h + 4)) continue;
      const turn = rnd() < 0.5 ? 0 : Math.PI / 2;
      const kind = rnd() < 0.5 ? M.black : M.brown;
      board.add(at(group(at(smd(s, kind), 0, 0, 0), ...(rnd() < 0.5 ? [at(smd(s, kind), 0, 0, s)] : [])), x, 0, z, turn));
      reserve(x, z, s, s, 1.6, false);
      n++;
    }

    // Copper, holes and print
    const paths = routes(W, D, wide ? 1.55 : 1.15, wide ? 520 : 300, 4, keep);
    const px = Math.min(12, 3072 / W, 2048 / D);
    const layer = (base: string, trace: string, ring: string, hole: string, silk: string, color = false, fine = 1) =>
      sheet(
        Math.round(W * px * fine),
        Math.round(D * px * fine),
        (q) => {
          q.fillStyle = base;
          q.fillRect(0, 0, W * px, D * px);
          q.scale(px * fine, px * fine);
          q.lineJoin = q.lineCap = 'round';
          q.strokeStyle = trace;
          q.lineWidth = wide ? 0.72 : 0.55;
          q.beginPath();
          for (const p of paths) p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
          q.stroke();
          for (const [r, c] of [[wide ? 0.85 : 0.62, ring], [wide ? 0.4 : 0.28, hole]] as [number, string][]) {
            q.fillStyle = c;
            for (const p of paths) for (const [x, y] of [p[0], p[p.length - 1]]) q.fill(new Path2D(`M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`));
          }
          // Printed outlines round the parts
          q.strokeStyle = silk;
          q.lineWidth = 0.22;
          keep.filter((b) => b.ink).forEach((b) => q.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1));
        },
        color,
      );
    const top3 = new THREE.MeshStandardMaterial({
      map: layer('#002684', '#0a48b8', '#ffc65c', '#04102e', '#dfe8fa', true),
      roughnessMap: layer('#009a00', '#008a00', '#0040ff', '#00d000', '#00b000'),
      metalnessMap: null,
      bumpMap: layer('#606060', '#909090', '#a0a0a0', '#101010', '#686868', false, 0.5),
      bumpScale: 1.4,
      envMapIntensity: 0.3,
      metalness: 1,
      roughness: 1,
    });
    top3.metalnessMap = top3.roughnessMap;
    const slab = new THREE.Mesh(new THREE.PlaneGeometry(W, D), top3);
    slab.rotation.x = -Math.PI / 2;
    slab.position.z = -8;
    slab.receiveShadow = true;
    board.add(slab);

    const rn = random(5);
    const real = (p: Point[]): P[] => p.map(([x, y]) => [x - W / 2, y - D / 2 - 8]);
    const long = paths.filter((p) => p.reduce((n, q, i) => n + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0) > (wide ? 24 : 14));
    flow = current(long.map((p) => ({ points: rn() < 0.5 ? real(p) : real(p).reverse(), phase: rn() })));
    board.add(flow.mesh);
    live.push(flow.mesh);
    built = a;
    if (r) void dress();
  }
  /** Swaps the lit board for its photographs; only what glows or moves stays as it was */
  async function dress() {
    const [mine, glowing] = [board, live];
    key.shadow.needsUpdate = r!.shadowMap.needsUpdate = true;
    const eye = (near: number, fov: number) => {
      const c = new THREE.PerspectiveCamera(fov, camera.aspect, 10, 900);
      look(c, near, 0, 0, 0);
      c.updateMatrixWorld();
      return c;
    };
    const hidden = [...glowing, motes.o];
    const done = await bake(r!, scene, mine, eye(0, 30), calm || on > 3 ? null : eye(1, 29), focus, spill, {
      expose: (shoot) => {
        hidden.forEach((o) => (o.visible = false));
        shoot();
        hidden.forEach((o) => (o.visible = true));
      },
      // If the window changes size meanwhile, a new board is already on its way
      pause: async () => (await new Promise((go) => requestAnimationFrame(go)), board === mine),
    });
    if (!done) return;
    baked = done;
    const stage = new THREE.Group();
    scene.add(stage);
    live.forEach((o) => {
      o.visible = true;
      stage.attach(o);
    });
    stage.add(baked.mesh);
    scene.remove(board);
    board.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const m = o.material as THREE.MeshStandardMaterial;
      if (m.map) [m.map, m.roughnessMap, m.bumpMap].forEach((t) => t?.dispose());
    });
    board = stage;
  }
  /** It opens on the chip, close and low, then draws back to the whole board */
  function look(c: THREE.PerspectiveCamera, near: number, px: number, py: number, lean: number) {
    const tilt = 0.43 - py * 0.05 + lean * 0.2 + near * 0.52;
    const far = (216 - lean * 14) * (1 - near * 0.66);
    const [cx, cz] = [px * 1.5 * (1 - near) + focus.x * near, lean * 6 + focus.z * near];
    c.up.set(near * 0.12, 1, 0);
    c.position.set(cx + px * 12.5 * (1 - near) - near * 26, Math.cos(tilt) * far, cz - lean * 6 + Math.sin(tilt) * far);
    c.lookAt(cx, 0, cz);
  }

  return {
    scene,
    camera,
    sharp: true,
    prepare: async (gl) => {
      await rehearse(gl, scene, camera);
      r = gl;
      await dress();
    },
    fit: (a) => {
      if (Math.abs(a - built) > 0.04) build(a);
    },
    update: (dt, t, p) => {
      on += dt;
      const v = smooth(0.25, 1.7, on) * (on < 0.75 ? 0.45 + 0.55 * Math.sin(on * 60) ** 2 : 1);
      boot.value = calm ? 1 : clamp((on - 1.2) / 1.5, 0, 1);
      lampsAt.forEach((m, i) => (m.opacity = on > 0.3 + i * 0.3 ? (i ? 0.25 + 0.6 * Math.sin(t * (2 + i) + i) ** 2 : 0.8) : 0));
      if (!calm && Math.random() < dt * 9) motes.emit((Math.random() - 0.5) * 100 * built, 12 + Math.random() * 45, (Math.random() - 0.5) * 90, (Math.random() - 0.5) * 7, Math.random() * 2, (Math.random() - 0.5) * 7, 5 + Math.random() * 5);
      motes.step(dt);
      power.forEach((l, i) => l.set(on > 0.3 + i * 0.3 ? (i ? 0.45 + 0.55 * Math.sin(t * (2 + i) + i) ** 2 : 1) : 0));
      if (flow) {
        flow.m.uniforms.time.value = calm ? 2 : t;
        flow.m.uniforms.power.value = smooth(0.6, 1.6, on);
      }
      px = ease(px, p.inside && !calm ? p.x : Math.sin(t * 0.25) * 0.3, 3, dt);
      py = ease(py, p.inside && !calm ? p.y : 0, 3, dt);
      lean = ease(lean, clamp(scrollY / innerHeight, 0, 1), 12, dt);
      const near = calm ? 0 : 1 - smooth(0.35, 2.7, on);
      look(camera, near, px, py, lean);
      camera.updateMatrixWorld();
      torch = ease(torch, p.inside ? 1 : 0, 5, dt);
      if (!baked) return;
      const l = baked.light;
      if (p.inside && aim(p, camera, ground, spot)) l.torchAt.value.lerp(spot, 1 - Math.exp(-9 * dt));
      l.torch.value = torch;
      l.near.value = near;
      l.power.value = 0.25 + 0.75 * v;
      l.front.value = calm ? 1e3 : smooth(0.15, 2.3, on) * 330;
      l.boot.value = boot.value;
      // The gleam crosses the letters now and then, and shifts with the point of view
      l.sweep.value = calm ? 1e3 : ((t * 34) % 420) - 190 + px * 40;
    },
  };
}
