import * as THREE from 'three';
import { aim, breath, calm, clamp, ease, smooth, type View } from './engine';
import { M, at, block, compact, floor, fused, group, halo, lights, motor, prop, rod, sheet, solid, spring } from './parts';

/** The training map: nine by nine squares. # is rubble, P the landing pad. */
const MAP = ['.........', '.##...##.', '.#..#....', '....#..#.', '.#..P..#.', '.##......', '....##...', '..#....#.', '..#......'];
const [N, C] = [9, 20];
const SIZE = N * C + 40;
const HEIGHT = 17;
type Cell = [number, number];
const free = ([c, r]: Cell) => MAP[r]?.[c] !== undefined && MAP[r][c] !== '#';
const place = (n: number) => (n - (N - 1) / 2) * C;
const cellAt = (x: number, z: number): Cell => [Math.round(x / C + (N - 1) / 2), Math.round(z / C + (N - 1) / 2)];
const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
const HOME: Cell = [4, 4];

/** Shortest way round the rubble, square by square */
function route(from: Cell, to: Cell): Cell[] {
  const key = ([c, r]: Cell) => r * N + c;
  const came = new Map<number, Cell | null>([[key(from), null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i];
    if (same(at, to)) break;
    for (const [dc, dr] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const next: Cell = [at[0] + dc, at[1] + dr];
      if (!free(next) || came.has(key(next))) continue;
      came.set(key(next), at);
      queue.push(next);
    }
  }
  const way: Cell[] = [];
  for (let at: Cell | null | undefined = to; at; at = came.get(key(at))) way.unshift(at);
  return way;
}

/** Real ArUco codes, numbers 0 to 3 of the 4 x 4 set */
const CODES = ['1011010100110010', '0000111110011010', '0011001100101101', '1001100101000110'];
const CORNERS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * (SIZE / 2 - 13), b * (SIZE / 2 - 13)]);

function mat() {
  const K = 8;
  const map = sheet(SIZE * K, SIZE * K, (q) => {
    q.scale(K, K);
    q.fillStyle = '#1d2a4a';
    q.fillRect(0, 0, SIZE, SIZE);
    q.translate(SIZE / 2, SIZE / 2);
    q.strokeStyle = '#3a4c78';
    q.lineWidth = 0.5;
    q.beginPath();
    for (let i = 0; i <= N; i++) {
      const p = (i - N / 2) * C;
      q.moveTo(p, (-N * C) / 2); q.lineTo(p, (N * C) / 2);
      q.moveTo((-N * C) / 2, p); q.lineTo((N * C) / 2, p);
    }
    q.stroke();
    q.strokeStyle = '#8fa6d8';
    q.lineWidth = 1;
    q.strokeRect((-N * C) / 2, (-N * C) / 2, N * C, N * C);
    // Landing pad
    q.fillStyle = '#e9edf6';
    q.beginPath(); q.arc(0, 0, 8.6, 0, 7); q.fill();
    q.strokeStyle = '#1d2a4a';
    q.lineWidth = 1.7;
    q.beginPath(); q.moveTo(-2.8, -4); q.lineTo(-2.8, 4); q.moveTo(2.8, -4); q.lineTo(2.8, 4); q.moveTo(-2.8, 0); q.lineTo(2.8, 0); q.stroke();
    CORNERS.forEach(([x, y], n) => {
      q.fillStyle = '#f7f8fb';
      q.fillRect(x - 10, y - 10, 20, 20);
      q.fillStyle = '#06080d';
      q.fillRect(x - 7.5, y - 7.5, 15, 15);
      q.fillStyle = '#f7f8fb';
      [...CODES[n]].forEach((b, i) => b === '1' && q.fillRect(x - 5 + (i % 4) * 2.5 - 0.03, y - 5 + Math.floor(i / 4) * 2.5 - 0.03, 2.56, 2.56));
    });
  });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshStandardMaterial({ map, roughness: 0.85, envMapIntensity: 0.5 }));
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  return group(top, at(solid(block(SIZE, 3, SIZE, 0.8), M.board), 0, -1.55, 0));
}

const RED = new THREE.Color('#ff4436');
const YELLOW = new THREE.Color('#ffc93d');
const GREEN = new THREE.Color('#46f59a');
/** Somebody who has to be found; red ones cannot wait */
function survivor() {
  const skin = new THREE.MeshStandardMaterial({ roughness: 0.5, emissiveIntensity: 0.45 });
  const light = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const body = solid(new THREE.CapsuleGeometry(2, 3.6, 6, 18), skin);
  body.position.y = 3.8;
  const head = solid(new THREE.SphereGeometry(1.75, 20, 14), skin);
  head.position.y = 9.3;
  const ring = new THREE.Mesh(new THREE.RingGeometry(6.6, 7.6, 48), light);
  const done = new THREE.Mesh(new THREE.RingGeometry(4.6, 6, 48), light);
  for (const r of [ring, done]) { r.rotation.x = -Math.PI / 2; r.position.y = 0.35; }
  const g = group(body, head, ring, done);
  const now = new THREE.Color();
  return { g, ring, done, cell: HOME as Cell, urgent: true, saved: false, used: false, age: 0, paint: (dt: number, urgent: boolean, saved: boolean, at_once = false) => {
    now.lerp(saved ? GREEN : urgent ? RED : YELLOW, at_once ? 1 : 1 - Math.exp(-9 * dt));
    skin.color.copy(now); skin.emissive.copy(now); light.color.copy(now);
  } };
}

/** The search: the camera reads the codes on the map, a route is worked out, and the drone flies it by itself.
 *  Nobody steers. A tap only tells it where somebody needs help. `say` reports what it is doing. */
export async function khoj(say: (text: string) => void): Promise<View> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 1800);
  lights(scene, 150);
  const shade = floor(460, 0.5);
  shade.position.y = -3.2;
  scene.add(shade, mat());
  await breath();

  const stone = new THREE.MeshStandardMaterial({ color: '#7d879f', roughness: 0.9, envMapIntensity: 0.5 });
  const rubble: Parameters<typeof fused>[0] = [];
  MAP.forEach((row, r) => [...row].forEach((v, c) => {
    if (v !== '#') return;
    const k = (c * 7 + r * 13) % 5;
    rubble.push([block(16.5, 5 + k, 16.5, 0.9), place(c), (5 + k) / 2, place(r), 0, k * 0.05 - 0.1]);
    rubble.push([block(9, 4 + k * 0.6, 8, 0.7), place(c) + k - 2, 6 + k * 1.2, place(r) + 2 - k, 0, k * 0.6, 0.07 * (k - 2)]);
    rubble.push([block(4, 3, 5, 0.5), place(c) + (k % 2 ? 8 : -8), 1.5, place(r) + (k > 2 ? 7 : -7), 0, k]);
  }));
  scene.add(fused(rubble, stone));
  await breath();

  /* ---- The drone from the kit: small, black, with a round marker on its back for the camera above ---- */
  const turns = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);
  const REACH = 7;
  const rotors = turns.map((a, i) => {
    const m = motor(1.7, 2.2);
    const p = prop(5, 3, (i > 1 ? M.gold : M.white) as THREE.MeshStandardMaterial, i % 2 ? 1 : -1);
    p.g.position.y = m.top - 0.3;
    return { g: at(group(m.g, p.g), Math.cos(a) * REACH, 0.4, -Math.sin(a) * REACH), m, p, dir: i % 2 ? 1 : -1 };
  });
  const sign = new THREE.Mesh(new THREE.CircleGeometry(2.7, 40), new THREE.MeshStandardMaterial({ roughness: 0.7, map: sheet(256, 256, (q) => {
    q.fillStyle = '#fff'; q.fillRect(0, 0, 256, 256);
    q.fillStyle = '#050608'; q.beginPath(); q.arc(128, 128, 104, 0, 7); q.fill();
    q.fillStyle = '#fff'; q.beginPath(); q.arc(128, 128, 48, 0, 7); q.fill();
  }) }));
  sign.rotation.x = -Math.PI / 2;
  sign.position.y = 3.35;
  const drone = group(
    fused(turns.map((a) => [block(REACH + 1, 0.8, 1.7, 0.3), Math.cos(a) * (REACH / 2), 0, -Math.sin(a) * (REACH / 2), 0, a]), M.carbon),
    at(solid(block(5.4, 1.7, 6.4, 0.5), M.black), 0, 1.1, 0), at(solid(block(3.8, 1.5, 7, 0.5), M.white), 0, -1.1, 0), at(solid(rod(2.9, 1.3, 32), M.black), 0, 2.65, 0),
    at(solid(rod(0.18, 6, 8), M.black), 1.8, 3, 3), sign, ...rotors.map((r) => r.g),
  );
  const lamps = [halo('#5aa8ff', 9), halo('#ff3b2a', 9)];
  lamps[0].s.position.set(0, 0.4, -4.6);
  lamps[1].s.position.set(0, 0.4, 4.8);
  drone.add(lamps[0].s, lamps[1].s);
  drone.scale.setScalar(1.22);
  scene.add(drone);
  await breath();

  const people = Array.from({ length: 6 }, survivor);
  people.forEach((s) => scene.add(s.g));
  const flat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
  const trail = new THREE.InstancedMesh(new THREE.CircleGeometry(0.95, 14).rotateX(-Math.PI / 2), flat('#ffc65c', 0.95), 220);
  trail.frustumCulled = false;
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(7, SIZE).rotateX(-Math.PI / 2), flat('#8fc0ff', 0.4));
  const pick = new THREE.Mesh(new THREE.PlaneGeometry(C - 2, C - 2).rotateX(-Math.PI / 2), flat('#ff6a5c', 0.3));
  // What the camera has recognised gets a frame
  const frames = CORNERS.map(([x, z]) => {
    const m = flat('#46f59a', 0);
    const o = new THREE.Mesh(new THREE.RingGeometry(15.2, 16.6, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), m);
    o.position.set(x, 0.4, z);
    scene.add(o);
    return { o, m };
  });
  beam.position.y = 0.6;
  pick.position.y = 0.3;
  scene.add(trail, beam, pick);
  compact(scene, [drone, trail, beam, pick, ...rotors.flatMap((r) => [r.g, r.m.g, r.p.g, r.m.spin, ...r.p.g.children]), ...people.flatMap((s) => [s.g, ...s.g.children]), ...frames.map((f) => f.o)]);

  const spare = () => people.find((s) => !s.used) ?? people.find((s) => s.saved);
  const add = (cell: Cell, urgent: boolean) => {
    const s = spare();
    if (!s) return;
    Object.assign(s, { cell, urgent, saved: false, used: true, age: 0 });
    s.g.position.set(place(cell[0]), 0, place(cell[1]));
    s.paint(0, urgent, false, true);
  };
  const taken = (c: Cell) => same(c, HOME) || people.some((s) => s.used && same(s.cell, c));
  /** A new situation: two who are badly hurt and two who can wait a little */
  const scatter = (cells?: Cell[]) => {
    people.forEach((s) => (s.used = false));
    for (let i = 0; i < 4; i++) {
      let c = cells?.[i];
      while (!c || !free(c) || taken(c)) c = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)];
      add(c, i < 2);
    }
  };
  scatter([[1, 3], [7, 2], [8, 7], [3, 7]]);

  type Phase = 'scan' | 'fly' | 'hold' | 'land' | 'rest';
  let phase: Phase = 'scan';
  let way: Cell[] = [HOME];
  let [step, wait, power, heading, held] = [0, 0, 0, 0, 0];
  let goal: (typeof people)[number] | null = null;
  const pos = new THREE.Vector3(0, 3, 0);
  const vel = new THREE.Vector3();
  const [roll, pitch] = [spring(0, 110, 15), spring(0, 110, 15)];
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  let press: { x: number; y: number } | null = null;
  let told = '';
  const tell = (text: string) => { if (text !== told) say((told = text)); };

  /** The badly hurt first, and of those the one with the shortest way */
  const plan = () => {
    const from = cellAt(pos.x, pos.z);
    const open = people.filter((s) => s.used && !s.saved);
    const first = open.some((s) => s.urgent) ? open.filter((s) => s.urgent) : open;
    const ways = first.map((s) => ({ s, w: route(from, s.cell) })).sort((a, b) => a.w.length - b.w.length);
    goal = ways[0]?.s ?? null;
    way = ways[0]?.w ?? route(from, HOME);
    step = Math.min(1, way.length - 1);
    phase = 'fly';
    held = 0;
    tell(goal ? (goal.urgent ? 'Flying to a critical survivor' : 'Critical ones are safe. Flying to the next survivor') : 'Everyone found. Flying home');
  };
  let far = 1;
  return {
    scene,
    camera,
    story: true,
    fit: (a) => {
      far = Math.max(462, 560 / a);
    },
    update: (dt, t, p) => {
      /* The camera reads the map: codes first, then the people on it */
      const seen = calm ? 1 : clamp((t - 0.3) / 1.7, 0, 1);
      beam.position.x = (seen - 0.5) * SIZE;
      beam.visible = seen > 0 && seen < 1;
      frames.forEach(({ o, m }) => {
        const k = seen > 0.98 ? 1 : beam.position.x > o.position.x ? 1 : 0;
        m.opacity = ease(m.opacity, k * 0.85, 9, dt);
        o.scale.setScalar(1.25 - 0.25 * (calm ? 1 : clamp(m.opacity / 0.85, 0, 1)));
        if (calm) m.opacity = 0.85;
      });
      if (phase === 'scan') {
        tell(seen < 1 ? 'Reading the codes on the map' : 'Working out the route');
        if (t > 2.7 && !calm) plan();
      }

      /* A tap that is not a scroll puts somebody on the map */
      const over = p.inside && aim(p, camera, ground, hit) ? cellAt(hit.x, hit.z) : null;
      const open = over && free(over) && !taken(over) ? over : null;
      pick.visible = !!open && !p.touch && seen === 1 && !calm;
      if (open) pick.position.set(place(open[0]), 0.3, place(open[1]));
      if (p.down && !press) press = { x: p.x, y: p.y };
      if (!p.down && press) {
        const still = Math.hypot(p.x - press.x, p.y - press.y) < 0.04;
        const spot = aim({ ...p, ...press }, camera, ground, hit) ? cellAt(hit.x, hit.z) : null;
        press = null;
        if (still && spot && free(spot) && !taken(spot) && seen === 1 && !calm) {
          add(spot, true);
          if (phase !== 'hold') plan();
        }
      }

      /* Flying: always toward the next square of the route */
      const flying = phase === 'fly' || phase === 'hold';
      const next = way[step];
      const [gx, gz] = [place(next[0]), place(next[1])];
      const off = Math.hypot(gx - pos.x, gz - pos.z);
      power = ease(power, phase === 'rest' || phase === 'scan' ? 0 : 1, 3, dt);
      if (phase === 'fly' && pos.y > HEIGHT * 0.7) {
        const last = step === way.length - 1;
        if (!last && off < 7) step++;
        else if (last && off < 2.2 && vel.length() < 14) {
          if (goal) { phase = 'hold'; tell('Holding steady above the survivor'); }
          else { phase = 'land'; tell('Landing'); }
        }
      }
      if (phase === 'hold' && goal) {
        held += dt / (goal.urgent ? 1 : 1.7);
        if (held >= 1) { goal.saved = true; plan(); }
      }
      if (phase === 'land' && pos.y < 3.4) { phase = 'rest'; wait = 0; tell('Mission done. Tap the map to call for help'); }
      if (phase === 'rest' && (wait += dt) > 4.5) { scatter(); plan(); }
      const goY = flying ? HEIGHT : 3;
      if (calm) pos.set(place(4), HEIGHT, place(4));
      else {
        // It moves sideways only once it is up, and it can only do so by leaning
        const up = clamp((pos.y - 6) / 6, 0, 1);
        const pull = (d: number, v: number) => clamp(d * 9 - v * 4.6, -115, 115);
        const [ax, az] = [pull(gx - pos.x, vel.x) * up, pull(gz - pos.z, vel.z) * up];
        vel.x += ax * dt; vel.z += az * dt;
        const flat = Math.hypot(vel.x, vel.z);
        if (flat > 58) { vel.x *= 58 / flat; vel.z *= 58 / flat; }
        vel.y += ((goY - pos.y) * 9 - vel.y * 5) * dt * power;
        pos.addScaledVector(vel, dt);
        if (pos.y < 3) { pos.y = 3; vel.y = 0; }
        roll.to(-ax * 0.0042 * up, dt);
        pitch.to(az * 0.0042 * up, dt);
        if (flat > 12) {
          const to = Math.atan2(-vel.x, -vel.z) - heading;
          heading += Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-5 * dt));
        }
      }
      drone.position.copy(pos);
      drone.position.y += calm ? 0 : Math.sin(t * 2.6) * 0.35 * power;
      drone.rotation.set(0, 0, 0);
      drone.rotateX(pitch.value).rotateZ(roll.value).rotateY(heading);
      rotors.forEach((r) => {
        r.p.spin(power * 44, dt);
        r.m.spin.rotation.y += power * 44 * r.dir * dt;
      });
      lamps[0].m.opacity = 0.7;
      lamps[1].m.opacity = (t * 1.2) % 1 < 0.15 ? 1 : 0.3;

      people.forEach((s) => {
        s.age += dt;
        s.g.visible = s.used && (seen === 1 || beam.position.x > s.g.position.x);
        if (!s.g.visible) return;
        s.paint(dt, s.urgent, s.saved);
        const pop = calm ? 1 : smooth(0, 0.35, s.age);
        s.g.scale.setScalar(pop * (s.saved ? 1 : 1 + 0.03 * Math.sin(t * 6)));
        s.ring.scale.setScalar(s.saved || calm ? 1 : 1 + 0.14 * Math.sin(t * (s.urgent ? 7 : 3.5)));
        const k = s.saved ? 1 : s === goal && phase === 'hold' ? clamp(held, 0, 1) : 0;
        s.done.geometry.setDrawRange(0, Math.floor(48 * k) * 6);
      });

      /* The rest of the route, as dots on the map */
      let n = 0;
      if (phase === 'fly') for (let i = Math.max(1, step); i < way.length; i++) {
        const a = i === step ? [pos.x, pos.z] : [place(way[i - 1][0]), place(way[i - 1][1])];
        const b = [place(way[i][0]), place(way[i][1])];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        // Counted back from the far end, so the dots stay where they are while it flies over them
        for (let d = 0; d < long - 1 && n < 220; d += 5) trail.setMatrixAt(n++, m4.makeTranslation(b[0] + ((a[0] - b[0]) * d) / long, 0.45, b[1] + ((a[1] - b[1]) * d) / long));
      }
      trail.count = n;
      trail.instanceMatrix.needsUpdate = true;

      const sway = calm ? 0.12 : 0.06 + Math.sin(t * 0.22) * 0.09;
      const near = far * (1 + (calm ? 0 : 0.18 * (1 - smooth(0, 2.6, t))));
      camera.position.set(Math.sin(sway) * near * 0.7, near * 0.74, Math.cos(sway) * near * 0.67);
      camera.lookAt(0, 2, 4);
      camera.updateMatrixWorld();
    },
  };
}
