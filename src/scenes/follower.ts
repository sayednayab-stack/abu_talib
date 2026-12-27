import * as THREE from 'three';
import { aim, breath, calm, clamp, ease, type View } from './engine';
import { M, at, block, can, fused, group, halo, header, led, lights, qfp, rod, screw, softDot, solid, spring, compact } from './parts';

type P = [number, number];
const [W, D] = [420, 240];
const LANES = [-14, -7, 0, 7, 14];

/** From the wheels to the sensors */
const ARM = 37;
const gap = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Extra points on long stretches, so a quick stroke keeps its corners */
const dense = (p: P[], loop: boolean) => p.flatMap((a, i): P[] => {
  const b = p[i + 1] ?? (loop ? p[0] : null);
  if (!b) return [a];
  const n = Math.max(1, Math.round(gap(a, b) / 5));
  return Array.from({ length: n }, (_, k): P => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
});
/** The drawing as evenly spaced points, with only the shake of the hand taken out */
function tidy(raw: P[], loop: boolean, rounds = 2): P[] {
  let p = raw;
  for (let k = 0; k < rounds; k++) {
    const cut = p.flatMap((a, i): P[] => {
      if (!loop && i === p.length - 1) return [];
      const b = p[(i + 1) % p.length];
      return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]];
    });
    p = loop ? cut : [p[0], ...cut, p[p.length - 1]];
  }
  const q = loop ? [...p, p[0]] : p;
  const total = q.reduce((n, v, i) => n + (i ? gap(q[i - 1], v) : 0), 0);
  const n = Math.max(12, Math.round(total / 3));
  const out: P[] = [];
  let [i, run] = [0, 0];
  for (let k = 0; k < (loop ? n : n + 1); k++) {
    const d = (k / n) * total;
    while (i < q.length - 2 && run + gap(q[i], q[i + 1]) < d) run += gap(q[i], q[++i]);
    const l = gap(q[i], q[i + 1]);
    const t = l ? clamp((d - run) / l, 0, 1) : 0;
    out.push([q[i][0] + (q[i + 1][0] - q[i][0]) * t, q[i][1] + (q[i + 1][1] - q[i][1]) * t]);
  }
  return out;
}
const START: P[] = [[-150, -40], [-120, -84], [-40, -78], [0, -30], [60, -20], [100, -78], [160, -60], [168, 20], [120, 74], [40, 52], [-20, 84], [-110, 80], [-160, 30]];

export interface Follower extends View {
  /** Drawing is switched off on touch screens until asked for (a mouse can always draw), so the page can still scroll */
  pen: (on: boolean) => void;
}
/** A robot that reads a line with five sensors and steers by what they see. Draw it a new line. */
export async function follower(onDrawn: () => void): Promise<Follower> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 2000);
  lights(scene, 240);

  let line = tidy(START, true, 4);
  let loop = true;
  let sketch: P[] | null = null;
  let pen = false;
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
    path(line, loop);
    if (sketch) {
      q.strokeStyle = '#15171c';
      path(sketch, false);
    }
    map.needsUpdate = true;
  };
  ink();
  const mat = solid(block(W, 3, D, 1.4), M.matte);
  mat.position.y = -1.6;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 4, D - 4), new THREE.MeshLambertMaterial({ map, emissive: '#5a6478', emissiveMap: map }));
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  // Drawn first, so the base underneath it is never worked out only to be covered
  top.renderOrder = -1;
  scene.add(mat, top);

  await breath();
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
  await breath();
  const eyes = LANES.map(() => led('#ff4a2a', 4));
  const cell = solid(block(30, 9, 17, 1.5), M.gold);
  const bot = group(
    plate, wl, wr, at(solid(new THREE.SphereGeometry(3.6, 24, 16), M.steel), 22, 3.6, 0),
    at(cell, -9, 15.6, 0), at(solid(block(22, 0.5, 13, 0.1), M.black), -9, 20.2, 0),
    at(solid(block(8, 1.4, 38, 0.3), M.board), 33, 7.2, 0), at(qfp(9, 8), 16, 10.9, 0), at(can(2.3, 4), 16, 10.9, 12), at(can(2.3, 4), 16, 10.9, -12), at(header(5), 30, 6, 0, Math.PI / 2),
    ...[[-20, 15], [-20, -15], [9, 16.5], [9, -16.5]].map(([x, z]) => at(screw(1.7), x, 10.9, z)),
    ...eyes.map((e, i) => at(e.g, 34.6, 7.9, LANES[i])),
  );
  await breath();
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
  const red = new THREE.Mesh(new THREE.PlaneGeometry(92, 92), new THREE.MeshBasicMaterial({ map: softDot(), color: '#ff3a1c', transparent: true, depthWrite: false }));
  red.rotation.x = -Math.PI / 2;
  red.position.set(40, 0.3, 0);
  const shine = halo('#ff5a36', 30);
  shine.s.position.set(37, 5, 0);
  bot.add(red, shine.s);
  const [lean, dip] = [spring(0, 210, 12), spring(0, 210, 12)];
  let [speed, drop, bend] = [0, 0, 0];

  // The marker you draw with
  const marker = group(at(solid(rod(5, 58, 32), M.white), 0, 45, 0), at(solid(rod(5.3, 20, 32), M.black), 0, 84, 0), at(solid(rod(2.2, 14, 24, 5), M.black), 0, 9.5, 0), at(solid(rod(0.8, 4, 16, 2), M.rubber), 0, 1.5, 0), at(solid(rod(5.15, 9, 32), M.blue), 0, 56, 0));
  marker.rotation.set(0.42, 0, -0.5);
  marker.visible = false;
  scene.add(marker);
  let raise = 1;

  await breath();
  compact(scene, [bot, body, wl, wr, wl.children[0], wr.children[0], marker, top]);

  /* ---- Driving ---- */
  let [x, z, a] = [0, 0, 0];
  // Where on the line the sensors are, counted in points, and which way along it they go
  let [on, way] = [0, 1];
  let turn: { to: number; left: number } | null = null;
  const point = (u: number): P => {
    const n = line.length;
    const v = loop ? ((u % n) + n) % n : clamp(u, 0, n - 1);
    const i = Math.floor(v);
    const [p, q] = [line[i], line[loop ? (i + 1) % n : Math.min(n - 1, i + 1)]];
    return [p[0] + (q[0] - p[0]) * (v - i), p[1] + (q[1] - p[1]) * (v - i)];
  };
  const along = (u: number) => {
    const [p, q] = [point(u - way), point(u + way)];
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  };
  const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
  /** The first point, following the line from `u`, that the sensors reach when the wheels stay where they are */
  const reach = (u: number, dir: number) => {
    let far = u;
    let inside = gap(point(u), [x, z]) < ARM - 6;
    for (let i = 1; i < line.length; i++) {
      const d = gap(point(u + i * dir), [x, z]);
      inside ||= d < ARM - 6;
      if (inside && d >= ARM) return u + i * dir;
      if (d > gap(point(far), [x, z])) far = u + i * dir;
    }
    return far;
  };
  /** Sets it down with its wheels on the start of the line and its sensors a little further along */
  const place = () => {
    [x, z] = line[0];
    [way, speed, bend, turn] = [1, 0, 0, null];
    on = reach(0, 1);
    const p = point(on);
    a = Math.atan2(p[1] - z, p[0] - x);
  };
  /** One moment of driving. The two wheels are steered so that the sensors stay on the line; the wheels trail behind,
   *  so it gets round any corner, however sharp. Returns the forward and the turning speed. */
  const drive = (h: number): [number, number] => {
    if (turn) {
      // At the end of an open line it turns on the spot and goes back
      const w = Math.sign(turn.left) * Math.min(4.6, Math.abs(turn.left) * 7 + 0.4);
      const step = Math.abs(w * h) > Math.abs(turn.left) ? turn.left : w * h;
      a += step;
      turn.left -= step;
      if (Math.abs(turn.left) < 0.01) {
        on = turn.to;
        way = -way;
        turn = null;
      }
      speed = 0;
      return [0, w];
    }
    const left = loop ? 1e9 : (way > 0 ? line.length - 1 - on : on) * 3;
    // It brakes for what is coming, like somebody who can see the road
    const dir = along(on);
    const curve = Math.max(Math.abs(wrap(dir - a)), Math.abs(wrap(along(on + way * 8) - dir)));
    const goal = Math.min(104 * (1 - 0.62 * clamp(curve / 1.5, 0, 1)), 10 + left * 2.6);
    speed = ease(speed, goal, goal < speed ? 9 : 2.6, h);
    const [sx, sz] = [x + Math.cos(a) * ARM, z + Math.sin(a) * ARM];
    const [px, pz] = point(on);
    // It hunts a little to both sides of the line, as these robots do
    const sway = Math.sin(on * 0.16) * 1.3 * clamp(left / 40, 0, 1);
    const [ex, ez] = [px - Math.sin(dir) * sway - sx, pz + Math.cos(dir) * sway - sz];
    const off = Math.hypot(ex, ez);
    const pull = Math.min(12, 70 / Math.max(1, off));
    const go = speed * clamp(1.4 - off / 10, 0, 1);
    const [vx, vz] = [Math.cos(dir) * go + ex * pull, Math.sin(dir) * go + ez * pull];
    const v = vx * Math.cos(a) + vz * Math.sin(a);
    const w = (vz * Math.cos(a) - vx * Math.sin(a)) / ARM;
    x += Math.cos(a) * v * h;
    z += Math.sin(a) * v * h;
    a += w * h;
    on += (way * go * h) / 3;
    if (loop) on %= line.length;
    else if (left < 1.5) {
      const to = reach(way > 0 ? line.length - 1 : 0, -way);
      const p = point(to);
      turn = { to, left: wrap(Math.atan2(p[1] - z, p[0] - x) - a) };
    }
    return [v, w];
  };
  place();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  let tip: P = [0, 0];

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
      // Whatever was drawn since the last picture counts, also when the pen has been lifted again meanwhile
      const strokes = p.trail.splice(0);
      if (strokes.length && (pen || !p.touch)) {
        const before = sketch?.length ?? 0;
        for (const spot of strokes) {
          if (!aim({ ...p, ...spot }, camera, ground, hit)) continue;
          tip = [clamp(hit.x, -W / 2 + 26, W / 2 - 26), clamp(hit.z, -D / 2 + 26, D / 2 - 26)];
          sketch ??= [];
          if (!sketch.length || gap(sketch[sketch.length - 1], tip) > 4) sketch.push(tip);
        }
        if (sketch && sketch.length !== before) ink();
      }
      if (sketch && !p.down) {
        const drawn = sketch;
        sketch = null;
        const long = drawn.reduce((n, s, i) => n + (i ? gap(drawn[i - 1], s) : 0), 0);
        const ok = long > 50;
        if (ok) {
          // Ends that nearly meet were meant to meet; any other line stays as open as it was drawn
          loop = long > 200 && gap(drawn[0], drawn[drawn.length - 1]) < 34;
          line = tidy(dense(drawn, loop), loop);
        }
        ink();
        if (ok) {
          place();
          drop = 60;
          onDrawn();
        }
      }
      raise = ease(raise, sketch ? 0 : 1, sketch ? 22 : 6, dt);
      marker.visible = raise < 0.97;
      if (sketch) marker.position.set(tip[0], 0, tip[1]);
      marker.position.y = raise * 90;
      // A new track: the robot is lifted over and set down on it
      drop = Math.max(0, drop - (70 - drop) * 6 * dt);
      const waiting = Boolean(sketch) || drop > 0;
      const moving = !calm && !waiting && dt > 0;
      let [v, w] = [0, 0];
      for (let i = 0; moving && i < 4; i++) {
        [v, w] = drive(dt / 4);
        wl.rotation.z -= (((v + w * 26) / 11.5) * dt) / 4;
        wr.rotation.z -= (((v - w * 26) / 11.5) * dt) / 4;
      }
      bend = ease(bend, w, 12, dt);
      // What each sensor sees is simply how close the ink is to it
      const seen = LANES.map((l) => {
        const eye: P = [x + Math.cos(a) * ARM - Math.sin(a) * l, z + Math.sin(a) * ARM + Math.cos(a) * l];
        return drop > 0 ? 0 : clamp(1 - (line.reduce((m, q) => Math.min(m, gap(q, eye)), 1e9) - 2.6) / 4.6, 0, 1);
      });
      seen.forEach((v, i) => {
        eyes[i].set(v);
        beams[i].opacity = ease(beams[i].opacity, 0.12 + v * 0.75, 20, dt);
      });
      const lit = seen.reduce((m, v) => m + v, 0) / 2;
      red.material.opacity = Math.min(1, lit) * 0.7;
      shine.m.opacity = Math.min(1, lit) * 0.4;
      // Turning leans the body outwards, speeding up and braking tips it
      const before = body.userData.v ?? 0;
      const rush = v / 112;
      body.userData.v = rush;
      body.rotation.x = lean.to(-bend * rush * 0.034, dt);
      body.rotation.z = dip.to(clamp(((rush - before) / Math.max(dt, 0.004)) * 0.02, -0.07, 0.07), dt) + (moving ? Math.sin(_t * 47) * 0.0016 : 0);
      body.position.y = -Math.abs(body.rotation.x) * 5;
      bot.position.set(x, drop, z);
      bot.rotation.y = -a;
    },
  };
}
