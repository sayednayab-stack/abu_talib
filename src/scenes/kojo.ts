import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { aim, breath, calm, clamp, smooth, type View } from './engine';
import { M, at, block, floor, fused, group, halo, lights, motor, pebble, prop, puffs, rod, screw, solid, spring, compact } from './parts';

const R = 104;
const FOOT = -37;
const ANGLES = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);

/** The Kojo Drone goes from idea to air: it draws itself, turns solid from the ground up, spins up and flies */
export async function kojo(): Promise<View> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 1800);
  lights(scene, 210);
  const shade = floor(720, 0.5);
  shade.position.y = FOOT;
  scene.add(shade);

  // Below this height the drone is real, above it still a drawing
  const real = new THREE.Plane(new THREE.Vector3(0, -1, 0), -60);
  const drawn = new THREE.Plane(new THREE.Vector3(0, 1, 0), 60);
  const white = new LineMaterial({ color: '#eaf1ff', linewidth: 1.8, clipping: true, clippingPlanes: [drawn] });
  const gold = new LineMaterial({ color: '#ffc65c', linewidth: 2.3, clipping: true, clippingPlanes: [drawn] });
  const faint = new LineMaterial({ color: '#7fa6ee', linewidth: 1.3, transparent: true, opacity: 0.55 });
  const hide = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2, clippingPlanes: [drawn] });

  // Every line grows outwards from the middle of the drone, each a moment after the one before it
  const pens = [white, gold, faint].map((m) => {
    m.uniforms.grow = { value: 0 };
    m.vertexShader = m.vertexShader
      .replace('attribute vec3 instanceStart;', 'attribute vec3 instanceStart;\nattribute float birth;\nuniform float grow;')
      .replace('void main() {', 'void main() {\n float grown = clamp((grow - birth) / 0.14, 0.0, 1.0); grown = 1.0 - (1.0 - grown) * (1.0 - grown);\n if (grown <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }')
      .replace('modelViewMatrix * vec4( instanceEnd, 1.0 )', 'modelViewMatrix * vec4( mix( instanceStart, instanceEnd, grown ), 1.0 )');
    return m.uniforms.grow as { value: number };
  });
  const craft = new THREE.Group();
  const sketch = new THREE.Group();
  const model = new THREE.Group();
  craft.add(sketch, model);
  scene.add(craft);

  /* ---- The drawing ---- */
  const lines = (seg: number[][], born: (s: number[], i: number) => number) => {
    const geo = new LineSegmentsGeometry().setPositions(seg.flat());
    geo.setAttribute('birth', new THREE.InstancedBufferAttribute(new Float32Array(seg.map(born)), 1));
    return geo;
  };
  const draw = (list: THREE.BufferGeometry[], mat: LineMaterial, from: number, to: number, angle = 24) => {
    const seg: number[][] = [];
    for (const g of list) {
      const e = new THREE.EdgesGeometry(g, angle).attributes.position.array;
      for (let i = 0; i < e.length; i += 6) {
        const [a, b] = [[...e.slice(i, i + 3)], [...e.slice(i + 3, i + 6)]];
        seg.push(Math.hypot(a[0], a[2]) < Math.hypot(b[0], b[2]) ? [...a, ...b] : [...b, ...a]);
      }
    }
    const reach = seg.map((s) => Math.hypot(s[0], s[2]));
    const most = Math.max(...reach);
    const o = new LineSegments2(lines(seg, (_, i) => from + (reach[i] / most) * (to - from)), mat);
    o.frustumCulled = false;
    sketch.add(o);
  };
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')).setPosition(x, y, z));
  const around = (make: (c: number, s: number, a: number, i: number) => THREE.BufferGeometry[]) => ANGLES.flatMap((a, i) => make(Math.cos(a), -Math.sin(a), a, i));
  const hull = put(pebble(40, 17, 46, 16, 10), 0, 4, 0);
  const limbs = around((c, s, a) => [
    put(new THREE.BoxGeometry(R - 36, 6, 8), c * (R / 2 + 12), 2, s * (R / 2 + 12), a), put(new THREE.CylinderGeometry(11, 11.5, 14, 24), c * R, 8, s * R),
    put(new THREE.BoxGeometry(4, 36, 5), c * (R * 0.62), -17, s * (R * 0.62), a, 0.16), put(new THREE.CylinderGeometry(5, 6, 3, 14), c * (R * 0.645), -35, s * (R * 0.645)),
  ]);
  await breath();
  const eye = [put(new THREE.SphereGeometry(9, 12, 8), 0, -16, 34)];
  const blades = around((c, s, a, i) => {
    const p = prop(46, 2, M.black as THREE.MeshStandardMaterial, i % 2 ? 1 : -1);
    return [put(p.blades.geometry.clone(), c * R, 18, s * R, a)];
  });
  await breath();
  draw([hull], white, 0, 0.4, 1);
  draw(limbs, white, 0.22, 0.72);
  draw(eye, gold, 0.4, 0.55, 1);
  draw(blades, gold, 0.6, 0.86, 50);
  for (const g of [hull, ...limbs]) sketch.add(new THREE.Mesh(g, hide));

  await breath();
  /* ---- The real thing ---- */
  const rotors = ANGLES.map((a, i) => {
    const m = motor(10.5, 11);
    const p = prop(46, 2, i % 2 ? (M.gold as THREE.MeshStandardMaterial) : (M.black as THREE.MeshStandardMaterial), i % 2 ? 1 : -1);
    p.g.position.y = m.top - 1.2;
    p.g.rotation.y = a;
    model.add(at(group(m.g, p.g), Math.cos(a) * R, 3.6, -Math.sin(a) * R));
    return { m, p, dir: i % 2 ? 1 : -1, power: spring(0, 60, 14) };
  });
  await breath();
  const limb = around((c, s, a) => [put(block(R - 30, 5.6, 8.4, 2.4), c * (R / 2 + 14), 1.4, s * (R / 2 + 14), a), put(rod(13, 4.4, 40, 12), c * R, 1.6, s * R)]);
  const legs = around((c, s, a) => [put(block(3.4, 36, 5, 1.4), c * (R * 0.62), -17, s * (R * 0.62), a, 0.16)]);
  const feet = around((c, s) => [put(rod(5.6, 3, 24, 4.6), c * (R * 0.645), -35.4, s * (R * 0.645))]);
  const zero = (l: THREE.BufferGeometry[]) => l.map((g): [THREE.BufferGeometry, number, number, number] => [g, 0, 0, 0]);
  const gimbal = new THREE.Group();
  gimbal.add(solid(new THREE.SphereGeometry(9, 36, 24), M.black), at(solid(rod(5.6, 3, 32), M.gold), 0, 0, 0), at(solid(new THREE.SphereGeometry(5, 32, 20), M.lens), 0, 0, 5.6));
  (gimbal.children[1] as THREE.Mesh).rotation.x = Math.PI / 2;
  gimbal.children[1].position.z = 7.4;
  gimbal.position.set(0, -16, 34);
  const seam = solid(new THREE.TorusGeometry(1, 0.012, 8, 72), M.gold);
  seam.geometry = pebble(40.5, 1.1, 46.5, 56, 8);
  seam.position.y = 4;
  model.add(
    Object.assign(solid(pebble(40, 17, 46, 56, 36), M.shell), {}), seam, fused(zero(limb), M.carbon), fused(zero(legs), M.carbon), fused(zero(feet), M.rubber), gimbal,
    at(solid(block(14, 9, 8, 1.5), M.black), 0, -10, 30), at(solid(block(30, 3, 40, 1.4), M.black), 0, 20, -4), at(solid(block(24, 0.6, 4, 0.2), M.gold), 0, 21.6, -16),
    ...[[-11, 10], [11, 10], [-11, -10], [11, -10]].map(([x, z]) => at(screw(1.6), x, 21.4, z)),
  );
  model.children[0].position.y = 4;
  await breath();
  const lamps = ANGLES.map((a, i) => {
    const front = i > 1;
    const h = halo(front ? '#ffffff' : '#ff3b2a', 34);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(2, 14, 10), new THREE.MeshBasicMaterial({ color: front ? '#ffffff' : '#ff5a44', toneMapped: false }));
    const p = [Math.cos(a) * (R + 9), -1.5, -Math.sin(a) * (R + 9)] as const;
    h.s.position.set(...p);
    bulb.position.set(...p);
    model.add(bulb, h.s);
    return h.m;
  });
  await breath();
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    // Own copies, because these are cut off at the edge between drawing and drone
    const source = o.material as THREE.Material;
    if (source.transparent) {
      source.clippingPlanes = [real];
      return;
    }
    const key = `cut${source.uuid}`;
    const copy = (scene.userData[key] ??= Object.assign(source.clone(), { onBeforeCompile: source.onBeforeCompile, customProgramCacheKey: source.customProgramCacheKey, clippingPlanes: [real], clipShadows: true })) as THREE.Material;
    o.material = copy;
  });

  compact(model, [gimbal, ...rotors.flatMap((r) => [r.m.spin, ...r.p.g.children])]);

  await breath();
  /* ---- The pad, the edge of light, the dust ---- */
  const rings: number[][] = [];
  for (const r of [60, 128, 196]) for (let k = 0; k < 120; k++) if (r !== 128 || k % 3) rings.push([k, k + 1].flatMap((n) => [Math.cos((n / 120) * 6.283) * r, 0, Math.sin((n / 120) * 6.283) * r]));
  for (const a of ANGLES) rings.push([Math.cos(a) * 60, 0, Math.sin(a) * 60, Math.cos(a) * 196, 0, Math.sin(a) * 196]);
  // The rings of the pad are swept round like a compass
  const pg = lines(rings, (_, i) => (i >= rings.length - 4 ? 0.6 : ((i % 120) / 120) * 0.62));
  const pad = new LineSegments2(pg, faint);
  pad.position.y = FOOT + 0.4;
  scene.add(pad);
  const edge = new THREE.Mesh(new THREE.RingGeometry(128, 130.5, 90), new THREE.MeshBasicMaterial({ color: '#ffd68a', transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  edge.rotation.x = -Math.PI / 2;
  const sheen = new THREE.Mesh(new THREE.CircleGeometry(128, 64), new THREE.MeshBasicMaterial({ color: '#ffc65c', transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  edge.add(sheen);
  scene.add(edge);
  const dust = puffs(220, '#d6e3ff', 26, 0.2, 1.7, 5);
  scene.add(dust.o);

  const ground = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const [roll, pitch] = [spring(0, 90, 13), spring(0, 90, 13)];
  let [turn, far, dusty] = [0.3, 1, 0];
  return {
    scene,
    camera,
    story: true,
    fit: (a) => {
      far = a > 1.3 ? 430 : 430 * Math.min(1.9, 1.3 / a);
    },
    update: (dt, t, p) => {
      const k = calm ? 1 : clamp(t / 2.7, 0, 1);
      pens.forEach((p) => (p.value = k));
      // The edge climbs through the drawing and leaves the real parts behind it
      const rise = calm ? 1 : smooth(2.2, 4.3, t);
      const cut = rise >= 1 ? 1e5 : FOOT - 2 + rise * 74;
      real.constant = cut;
      drawn.constant = -cut;
      sketch.visible = rise < 1;
      model.visible = rise > 0;
      edge.position.y = cut;
      const e = rise > 0 && rise < 1 ? Math.sin(rise * Math.PI) ** 0.4 : 0;
      (edge.material as THREE.MeshBasicMaterial).opacity = e * 0.85;
      sheen.material.opacity = e * 0.1;

      // Motors come up one by one, then all four lift it
      const on = (i: number) => (calm ? 0.0 : smooth(3.7 + i * 0.14, 5.3 + i * 0.1, t));
      const up = calm ? 1 : smooth(5, 7.2, t);
      if (p.inside && up === 1 && !calm && aim(p, camera, ground, hit)) goal.set(clamp(hit.x, -120, 120), clamp(hit.y, 18, 105), Math.sin(t * 0.6) * 14);
      else goal.set(Math.sin(t * 0.55) * 46 * up, up * 46 + Math.sin(t * 0.9) * 7 * up, Math.sin(t * 1.1) * 26 * up);
      // It can only move sideways by leaning, so the lean comes first and the movement follows
      const ax = clamp((goal.x - pos.x) * 3.2 - vel.x * 2.7, -170, 170) * up;
      const az = clamp((goal.z - pos.z) * 3.2 - vel.z * 2.7, -170, 170) * up;
      const ay = (goal.y - pos.y) * 7 - vel.y * 4.4;
      if (calm) pos.set(0, 46, 0);
      else {
        roll.to(-ax * 0.0034 + Math.sin(t * 2.3) * 0.006 * up, dt);
        pitch.to(az * 0.0034 + Math.cos(t * 1.9) * 0.006 * up, dt);
        vel.x += -roll.value * 294 * dt - vel.x * 0.15 * dt;
        vel.z += pitch.value * 294 * dt - vel.z * 0.15 * dt;
        vel.y += ay * dt;
        pos.addScaledVector(vel, dt);
        if (pos.y < 0) pos.y = vel.y = 0;
      }
      if (up > 0) turn += dt * 0.16 * up;
      craft.position.copy(pos);
      craft.rotation.set(0, 0, 0);
      craft.rotateX(pitch.value).rotateZ(roll.value).rotateY(turn);
      rotors.forEach((r, i) => {
        const v = r.power.to(on(i) * (42 + clamp(ay * 0.05, -6, 9)), dt);
        r.p.spin(Math.max(0, v), dt);
        r.m.spin.rotation.y += Math.max(0, v) * r.dir * dt;
      });
      // The camera ball stays level while everything around it leans
      gimbal.rotation.set(-pitch.value * Math.cos(turn) + roll.value * Math.sin(turn) + 0.12, 0, -roll.value * Math.cos(turn) - pitch.value * Math.sin(turn));
      const live = calm ? 1 : smooth(3.9, 4.3, t);
      lamps.forEach((m, i) => (m.opacity = live * (i > 1 ? 0.75 : (t * 1.1) % 1 < 0.12 ? 1 : 0.35)));

      const wash = on(3) * clamp(1 - pos.y / 85, 0, 1);
      for (dusty += wash * dt * 110; dusty > 1; dusty--) {
        const [a, b] = [ANGLES[Math.floor(Math.random() * 4)] + turn, Math.random() * 6.283];
        const s = 60 + Math.random() * 90;
        dust.emit(pos.x + Math.cos(a) * R + Math.cos(b) * 26, FOOT + 3, pos.z - Math.sin(a) * R + Math.sin(b) * 26, Math.cos(b) * s + Math.cos(a) * 50, 4 + Math.random() * 14, Math.sin(b) * s - Math.sin(a) * 50, 1 + Math.random() * 0.9);
      }
      dust.step(dt);
      // The camera glides round from the first line to the first metres in the air, so the picture never stands still
      const way = calm ? 0 : 0.62 * (1 - smooth(-1.5, 8.5, t));
      const low = far * (0.9 - 0.04 * (1 - smooth(0, 7, t)));
      camera.position.set(pos.x * 0.12 + Math.sin(way) * low, far * 0.42, Math.cos(way) * low);
      camera.lookAt(pos.x * 0.18, 8 + pos.y * 0.12, 0);
      camera.updateMatrixWorld();
    },
  };
}
