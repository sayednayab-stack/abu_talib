import * as THREE from 'three';
import { aim, calm, clamp, ease, type View } from './engine';
import { M, at, block, can, fused, group, halo, header, led, lights, qfp, rod, screw, solid, spring } from './parts';

type P = [number, number];
const [W, D] = [420, 240];
const LANES = [-14, -7, 0, 7, 14];

/** Evenly spaced points round a closed, rounded version of the drawing */
function tidy(raw: P[]): P[] {
  let p = raw;
  for (let k = 0; k < 3; k++) p = p.flatMap((a, i): P[] => { const b = p[(i + 1) % p.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; });
  const seg = p.map((a, i) => Math.hypot(p[(i + 1) % p.length][0] - a[0], p[(i + 1) % p.length][1] - a[1]));
  const total = seg.reduce((a, b) => a + b, 0);
  const n = Math.max(24, Math.round(total / 3));
  const out: P[] = [];
  let [i, run] = [0, 0];
  for (let k = 0; k < n; k++) {
    const d = (k / n) * total;
    while (run + seg[i] < d && i < p.length - 1) run += seg[i++];
    const t = seg[i] ? (d - run) / seg[i] : 0;
    const b = p[(i + 1) % p.length];
    out.push([p[i][0] + (b[0] - p[i][0]) * t, p[i][1] + (b[1] - p[i][1]) * t]);
  }
  return out;
}
const START: P[] = [[-150, -40], [-120, -84], [-40, -78], [0, -30], [60, -20], [100, -78], [160, -60], [168, 20], [120, 74], [40, 52], [-20, 84], [-110, 80], [-160, 30]];

export interface Follower extends View {
  /** Drawing is switched off on touch screens until asked for, so the page can still scroll */
  pen: (on: boolean) => void;
}
/** A robot that reads a line with five sensors and steers by what they see. Draw it a new line. */
export function follower(onDrawn: () => void): Follower {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 2000);
  lights(scene, 240);

  let line = tidy(START);
  let sketch: P[] | null = null;
  let pen = matchMedia('(hover: hover)').matches;
  const k = 4;
  const c = document.createElement('canvas');
  c.width = W * k;
  c.height = D * k;
  const q = c.getContext('2d')!;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const ink = () => {
    q.setTransform(k, 0, 0, k, 0, 0);
    q.fillStyle = '#f1efe8';
    q.fillRect(0, 0, W, D);
    q.fillStyle = '#c9c6bb';
    for (let x = 15; x < W; x += 15) for (let y = 15; y < D; y += 15) q.fillRect(x - 0.5, y - 0.5, 1, 1);
    q.translate(W / 2, D / 2);
    q.lineJoin = q.lineCap = 'round';
    q.lineWidth = 7.5;
    const path = (p: P[], close: boolean) => {
      q.beginPath();
      p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
      if (close) q.closePath();
      q.stroke();
    };
    q.strokeStyle = sketch ? '#d8d5ca' : '#15171c';
    path(line, true);
    if (sketch) {
      q.strokeStyle = '#15171c';
      path(sketch, false);
    }
    map.needsUpdate = true;
  };
  ink();
  const mat = solid(block(W, 3, D, 1.4), M.matte);
  mat.position.y = -1.6;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 4, D - 4), new THREE.MeshStandardMaterial({ map, roughness: 0.75 }));
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  scene.add(mat, top);

  // The robot faces +x
  const deck = new THREE.Shape();
  deck.moveTo(-26, -15); deck.lineTo(-20, -21); deck.lineTo(14, -21); deck.lineTo(30, -13); deck.lineTo(30, 13); deck.lineTo(14, 21); deck.lineTo(-20, 21); deck.lineTo(-26, 15);
  const plate = solid(new THREE.ExtrudeGeometry(deck, { depth: 1.6, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2 }), M.blue);
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 9;
  const wheel = (z: number) => {
    const w = group(
      Object.assign(solid(rod(11.5, 7, 40), M.rubber)),
      fused(Array.from({ length: 24 }, (_, i) => [new THREE.BoxGeometry(1.4, 7.1, 1.2), Math.cos((i / 24) * 6.283) * 11.5, 0, Math.sin((i / 24) * 6.283) * 11.5, 0, (-i / 24) * 6.283]), M.black),
      solid(rod(7.6, 7.3, 32), M.gold),
      solid(rod(2, 8.6, 16), M.steel),
      fused([0, 1, 2, 3, 4].map((i) => [rod(1.7, 7.5, 14), Math.cos(i * 1.2566) * 4.9, 0, Math.sin(i * 1.2566) * 4.9]), M.black),
    );
    w.rotation.x = Math.PI / 2;
    const axle = group(w);
    axle.position.set(-9, 11.5, z);
    return axle;
  };
  const [wl, wr] = [wheel(-26), wheel(26)];
  const eyes = LANES.map(() => led('#ff4a2a', 4));
  const cell = solid(block(30, 9, 17, 1.5), M.gold);
  const bot = group(
    plate, wl, wr, at(solid(new THREE.SphereGeometry(3.6, 24, 16), M.steel), 22, 3.6, 0),
    at(cell, -9, 15.6, 0), at(solid(block(22, 0.5, 13, 0.1), M.black), -9, 20.2, 0),
    at(solid(block(8, 1.4, 38, 0.3), M.board), 33, 7.2, 0), at(qfp(9, 8), 16, 10.9, 0), at(can(2.3, 4), 16, 10.9, 12), at(can(2.3, 4), 16, 10.9, -12), at(header(5), 30, 6, 0, Math.PI / 2),
    ...[[-20, 15], [-20, -15], [9, 16.5], [9, -16.5]].map(([x, z]) => at(screw(1.7), x, 10.9, z)),
    ...eyes.map((e, i) => at(e.g, 34.6, 7.9, LANES[i])),
  );
  const beams = LANES.map((z) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20), new THREE.MeshBasicMaterial({ color: '#ff5a36', transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(37.5, 0.25, z);
    bot.add(m);
    return m.material;
  });
  // The body rides on its wheels, so it can lean while they stay on the mat
  const body = new THREE.Group();
  body.add(...bot.children.filter((c) => c !== wl && c !== wr));
  bot.add(body);
  scene.add(bot);
  const red = new THREE.PointLight('#ff4a2a', 0, 60, 1.5);
  red.position.set(40, 6, 0);
  const shine = halo('#ff5a36', 30);
  shine.s.position.set(37, 5, 0);
  bot.add(red, shine.s);
  const [lean, dip] = [spring(0, 210, 12), spring(0, 210, 12)];
  let [pace, drop, bend] = [0, 0, 0];

  // The marker you draw with
  const marker = group(at(solid(rod(5, 58, 32), M.white), 0, 45, 0), at(solid(rod(5.3, 20, 32), M.black), 0, 84, 0), at(solid(rod(2.2, 14, 24, 5), M.black), 0, 9.5, 0), at(solid(rod(0.8, 4, 16, 2), M.rubber), 0, 1.5, 0), at(solid(rod(5.15, 9, 32), M.blue), 0, 56, 0));
  marker.rotation.set(0.42, 0, -0.5);
  marker.visible = false;
  scene.add(marker);
  let raise = 1;

  let [x, z, a, near, past, lost] = [0, 0, 0, 0, 0, 0];
  const place = (i: number) => {
    const [p, n] = [line[i % line.length], line[(i + 3) % line.length]];
    a = Math.atan2(n[1] - p[1], n[0] - p[0]);
    // The sensors sit ahead of the wheels, so start with them on the line
    x = p[0] - Math.cos(a) * 28;
    z = p[1] - Math.sin(a) * 28;
    near = i;
    past = lost = 0;
  };
  place(0);
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  return {
    scene,
    camera,
    pen: (on) => (pen = on),
    fit: (r) => {
      const far = Math.max(470, 890 / r) * 1.02;
      camera.position.set(0, far * 0.86, far * 0.52);
      camera.lookAt(0, 0, 6);
      camera.updateMatrixWorld();
    },
    update: (dt, _t, p) => {
      if (pen && p.down && aim(p, camera, ground, hit)) {
        const s: P = [clamp(hit.x, -W / 2 + 26, W / 2 - 26), clamp(hit.z, -D / 2 + 26, D / 2 - 26)];
        sketch ??= [];
        const e = sketch[sketch.length - 1];
        if (!e || Math.hypot(e[0] - s[0], e[1] - s[1]) > 5) {
          sketch.push(s);
          ink();
        }
      } else if (sketch) {
        const long = sketch.reduce((n, s, i) => n + (i ? Math.hypot(s[0] - sketch![i - 1][0], s[1] - sketch![i - 1][1]) : 0), 0);
        const ok = long > 190;
        if (ok) line = tidy(sketch.filter((_, i) => i % 2 === 0));
        sketch = null;
        ink();
        if (ok) {
          place(0);
          drop = 60;
          pace = 0;
          onDrawn();
        }
      }
      raise = ease(raise, sketch ? 0 : 1, sketch ? 22 : 6, dt);
      marker.visible = raise < 0.97;
      if (sketch) marker.position.set(hit.x, 0, hit.z);
      marker.position.y = raise * 90;
      // A new track: the robot is lifted over and set down on it
      drop = Math.max(0, drop - (70 - drop) * 6 * dt);
      const waiting = Boolean(sketch) || drop > 0;
      pace = waiting ? 0 : ease(pace, 1, 2.2, dt);
      const steps = calm || waiting || dt <= 0 ? 0 : 3;
      const h = dt / 3;
      let seen = [0, 0, 0, 0, 0];
      for (let s = 0; s < Math.max(1, steps); s++) {
        const [cos, sin] = [Math.cos(a), Math.sin(a)];
        // Only the stretch of line around the robot counts, so crossings do not confuse it
        const n = line.length;
        let best = 1e9;
        let ahead = near;
        const spots = LANES.map((l) => [x + cos * 37 - sin * l, z + sin * 37 + cos * l]);
        seen = [1e9, 1e9, 1e9, 1e9, 1e9];
        for (let i = -14; i <= 22; i++) {
          const j = (near + i + n) % n;
          spots.forEach(([u, v], e) => (seen[e] = Math.min(seen[e], Math.hypot(line[j][0] - u, line[j][1] - v))));
          const d = Math.hypot(line[j][0] - spots[2][0], line[j][1] - spots[2][1]);
          if (d < best) [best, ahead] = [d, j];
        }
        near = ahead;
        seen = seen.map((d) => clamp(1 - (d - 2.6) / 4.6, 0, 1));
        const sum = seen.reduce((m, v) => m + v, 0);
        const error = sum > 0.05 ? seen.reduce((m, v, i) => m + v * LANES[i], 0) / sum : past > 0 ? 19 : -19;
        lost = sum > 0.05 ? 0 : lost + h;
        if (steps) {
          const steer = clamp(error * 0.17 + ((error - past) / h) * 0.006, -4.4, 4.4);
          bend = ease(bend, steer, 14, h);
          const v = 112 * pace * (1 - Math.min(0.6, Math.abs(error) * 0.034));
          x += Math.cos(a) * v * h;
          z += Math.sin(a) * v * h;
          a += bend * pace * h;
          wl.rotation.z -= ((v + bend * pace * 26) / 11.5) * h;
          wr.rotation.z -= ((v - bend * pace * 26) / 11.5) * h;
        }
        past = error;
        if (lost > 0.9) place((near + 6) % n);
      }
      seen.forEach((v, i) => {
        eyes[i].set(v);
        beams[i].opacity = ease(beams[i].opacity, 0.12 + v * 0.75, 20, dt);
      });
      const lit = seen.reduce((m, v) => m + v, 0) / 2;
      red.intensity = Math.min(1, lit) * 420;
      shine.m.opacity = Math.min(1, lit) * 0.4;
      // Turning leans the body outwards, speeding up and braking tips it
      const before = body.userData.v ?? 0;
      const speed = steps ? pace * (1 - Math.min(0.6, Math.abs(past) * 0.034)) : 0;
      body.userData.v = speed;
      body.rotation.x = lean.to(-bend * speed * 0.034, dt);
      body.rotation.z = dip.to(clamp(((speed - before) / Math.max(dt, 0.004)) * 0.02, -0.07, 0.07), dt) + (steps ? Math.sin(_t * 47) * 0.0016 : 0);
      body.position.y = -Math.abs(body.rotation.x) * 5;
      bot.position.set(x, drop, z);
      bot.rotation.y = -a;
    },
  };
}
