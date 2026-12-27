import * as THREE from 'three';
import { breath, calm, clamp, ease, type View } from './engine';
import { M, at, block, can, crystal, floor, fused, group, header, halo, led, lights, motor, print, prop, puffs, qfp, rod, screw, smd, solid, spring, wire, compact } from './parts';

const REACH = 84;
const CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];

/** One square module of the stack */
function module(name: string, parts: [THREE.Object3D, number, number, number?][]) {
  const pcb = solid(block(38, 1.6, 38, 0.6), M.board);
  const rims = fused(CORNERS.map(([a, b]) => [rod(3, 1.7, 24), a * 15.5, 0, b * 15.5]), M.gold);
  return group(pcb, rims, ...parts.map(([o, x, z, r]) => at(o, x, 0.8, z, r)), at(print([name], 20, 4, '#e8edf7', 0.8), 0, 0.84, 16.4));
}

export interface Flight extends View {
  apart: (on: boolean) => void;
}
/** A drone that levels itself: gusts push it, the four motors push back */
export async function flight(meters: HTMLElement[], tags: HTMLElement[]): Promise<Flight> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 1500);
  lights(scene, 170);
  const shade = floor(620, 0.42);
  shade.position.y = -74;
  scene.add(shade);

  const power = led('#4dff9a', 2.4);
  const stack = [
    module('POWER', [[can(3.4, 5), -8, -7], [can(3.4, 5), 0, -7], [can(3.4, 5), 8, -7], [smd(4), -8, 6], [smd(4), 0, 6], [smd(4), 8, 6]]),
    module('BRAIN', [[qfp(13, 14, ['F4']), 0, -1, 0], [crystal(), 0, 0]]),
    module('MOTION', [[qfp(6, 6), 0, 0], [smd(2.6, M.brown), -9, 0], [smd(2.6, M.brown), 9, 0], [smd(2.6), 0, 9]]),
    module('RADIO', [[solid(block(17, 2.6, 13, 0.4), M.steel), 0, -4], [header(5), 0, 9.5], [power.g, 12, 4]]),
  ];
  await breath();
  // The crystal belongs beside the processor, not on it
  const xtal = stack[1].children[3];
  xtal.scale.setScalar(0.55);
  xtal.position.set(0, 0.8, 11.5);
  const posts = CORNERS.map(([a, b]) => at(solid(rod(1.5, 1, 16), M.gold), a * 15.5, 0, b * 15.5));

  await breath();
  const armShape = new THREE.Shape();
  armShape.moveTo(12, -9); armShape.lineTo(REACH - 16, -5); armShape.lineTo(REACH - 9, -11); armShape.lineTo(REACH + 8, -11); armShape.lineTo(REACH + 12, 0); armShape.lineTo(REACH + 8, 11); armShape.lineTo(REACH - 9, 11); armShape.lineTo(REACH - 16, 5); armShape.lineTo(12, 9);
  const armGeo = new THREE.ExtrudeGeometry(armShape, { depth: 4, bevelSize: 0.5, bevelThickness: 0.5, bevelSegments: 2 });
  const angles = [1, 3, 5, 7].map((i) => (i * Math.PI) / 4);
  const frame = group(
    fused(angles.map((r) => [armGeo, 0, -2, 0, -Math.PI / 2, 0, r]), M.carbon),
    solid(block(52, 3, 52, 1), M.carbon), at(solid(block(30, 13, 58, 2), M.white), 0, -9, 0), at(solid(block(31, 13.4, 5, 0.6), M.gold), 0, -9, 12),
    ...CORNERS.map(([a, b]) => at(screw(2.4), a * 22, 1.5, b * 22)),
  );
  await breath();
  const rotors = angles.map((r, i) => {
    const m = motor(10, 10);
    const p = prop(37, 3, (i % 2 ? M.gold : M.white) as THREE.MeshStandardMaterial, i % 2 ? 1 : -1);
    p.g.position.y = m.top - 1;
    const g = at(group(m.g, p.g), Math.cos(r) * REACH, 3, -Math.sin(r) * REACH);
    return { g, m, p, x: Math.cos(r), z: -Math.sin(r), dir: i % 2 ? 1 : -1, thrust: spring(0, 520, 40) };
  });
  await breath();
  const drone = group(frame, ...stack, ...posts, ...rotors.map((r) => r.g));
  scene.add(drone);

  await breath();
  // Three wires to every motor, lights under the arms, and the wind itself
  angles.forEach((r) => [-2.2, 0, 2.2].forEach((o, i) => {
    const w = wire(['#c9332a', '#20242c', '#d9a93a'][i], 0.85);
    const p = (d: number, y: number, s = o) => new THREE.Vector3(Math.cos(r) * d + Math.sin(r) * s, y, -Math.sin(r) * d + Math.cos(r) * s);
    w.lay([p(20, 9, o * 0.6), p(29, 5.5), p(46, 3.4), p(66, 3.4), p(76, 5.5, o * 0.8)]);
    frame.add(w.m);
  }));
  const lamps = angles.map((r, i) => {
    const front = i > 1;
    const h = halo(front ? '#bfe0ff' : '#ff3b2a', 26);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), new THREE.MeshBasicMaterial({ color: front ? '#eaf5ff' : '#ff5a44', toneMapped: false }));
    h.s.position.set(Math.cos(r) * (REACH + 13), 0, -Math.sin(r) * (REACH + 13));
    bulb.position.copy(h.s.position);
    drone.add(bulb, h.s);
    return h.m;
  });
  const wind = puffs(90, '#e6eeff', 13, 0.5, 1.1, 0);
  scene.add(wind.o);

  await breath();
  compact(scene, [drone, ...stack, ...posts, ...rotors.flatMap((r) => [r.m.spin, ...r.p.g.children])]);

  let [apart, open, pitch, roll, wp, wr, lx, ly, gust] = [false, 0, 0, 0, 0, 0, 0, 0, 2.5];
  let known = false;
  let labelled = true;
  let [dx, dz, vx, vz] = [0, 0, 0, 0];
  const lift = stack.map((_, i) => spring(0, 70 - i * 8, 11));
  const v = new THREE.Vector3();
  let far = 1;
  return {
    scene,
    camera,
    apart: (on) => (apart = on),
    fit: (a) => {
      far = a > 1.2 ? 380 : 380 * Math.min(1.9, 1.25 / a);
    },
    update: (dt, t, p) => {
      open = ease(open, apart ? 1 : 0, 3.6, dt);
      const e = open * open * (3 - 2 * open);
      // Gusts: from the pointer's movement, or now and then on their own
      const blow = (x: number, y: number) => {
        wr -= x * 2.3;
        wp -= y * 1.9;
        vx += x * 26;
        vz -= y * 26;
        for (let i = Math.min(7, Math.hypot(x, y) * 5); i > Math.random(); i--) wind.emit((Math.random() - 0.5) * 250 - x * 90, (Math.random() - 0.35) * 70, (Math.random() - 0.5) * 200 + y * 90, x * 210, (Math.random() - 0.5) * 12, -y * 210, 0.5 + Math.random() * 0.4);
      };
      if (p.inside && known && !calm) {
        blow(clamp(p.x - lx, -0.2, 0.2) * 4, clamp(p.y - ly, -0.2, 0.2) * 4);
        gust = 3;
      } else if (!calm && e < 0.1 && (gust -= dt) < 0) {
        gust = 3.4 + Math.random();
        blow(Math.sin(t * 7) * 1.5, Math.cos(t * 5) * 1.2);
      }
      [lx, ly, known] = [p.x, p.y, p.inside];
      wind.step(dt);
      // The controller asks for a correction; the motors need a moment to deliver it, hence the little wobble
      const askP = -64 * (pitch + clamp(dz * 0.006 + vz * 0.004, -0.2, 0.2)) - 9.5 * wp;
      const askR = -64 * (roll - clamp(dx * 0.006 + vx * 0.004, -0.2, 0.2)) - 9.5 * wr;
      const still = 1 - e;
      let [gotP, gotR] = [0, 0];
      rotors.forEach((r, i) => {
        const ask = clamp(0.5 + (askR * r.x - askP * r.z) * 0.016, 0.06, 1);
        const push = clamp(r.thrust.to(calm ? 0.5 : ask * still, dt), 0, 1);
        gotR += ((push - 0.5) * r.x) / 0.016 / 2;
        gotP -= ((push - 0.5) * r.z) / 0.016 / 2;
        const speed = calm ? 0 : push * 52 + 8 * still * Number(e < 0.98);
        r.p.spin(speed, dt);
        r.m.spin.rotation.y += speed * r.dir * dt;
        if (meters[i]) meters[i].style.transform = `scaleY(${push.toFixed(3)})`;
      });
      if (!calm && e < 0.5) {
        wp += gotP * dt;
        wr += gotR * dt;
        pitch = clamp(pitch + wp * dt, -0.65, 0.65);
        roll = clamp(roll + wr * dt, -0.65, 0.65);
        // Leaning moves it, air slows it
        vx += (-roll * 230 - vx * 0.9) * dt;
        vz += (pitch * 230 - vz * 0.9) * dt;
        dx = clamp(dx + vx * dt, -90, 90);
        dz = clamp(dz + vz * dt, -70, 70);
      } else pitch = roll = wp = wr = 0;
      const hum = calm ? 0 : still * 0.0016;
      drone.rotation.set(pitch * still + Math.sin(t * 91) * hum, 0.35 + Math.sin(t * 0.3) * 0.12 * still + e * 0.2, roll * still + Math.sin(t * 103) * hum);
      drone.position.set(dx * still, (calm ? 0 : Math.sin(t * 1.3) * 3 - Math.abs(roll) * 14) * still - e * 34, dz * still);
      lamps.forEach((m, i) => (m.opacity = i > 1 ? 0.6 : (t * 1.3) % 1 < 0.13 ? 1 : 0.25));
      // Modules let go from the top down, each with its own spring
      stack.forEach((m, i) => {
        const goal = apart && open > (3 - i) * 0.16 ? 1 : apart ? lift[i].value * 0 : open < i * 0.12 + 0.35 ? 0 : 1;
        const k = lift[i].to(goal, dt);
        m.position.y = 9 + i * (9 + k * 21);
        m.rotation.z = lift[i].speed * 0.012;
        m.rotation.y = k * (i - 1.5) * 0.09;
      });
      const h = Math.max(1, stack[3].position.y);
      posts.forEach((o) => {
        o.scale.y = h * (1 - e * 0.985);
        o.position.y = o.scale.y / 2 + 1;
        o.visible = e < 0.3;
      });
      power.set(Math.sin(t * 6) > 0 ? 1 : 0.1);
      const d = far * (1 - e * 0.1);
      const back = d * (1 + e * 0.24);
      camera.position.set(0, back * (0.5 - e * 0.1), back * 0.86);
      camera.lookAt(0, 4 + e * 5, 0);
      camera.updateMatrixWorld();
      drone.updateMatrixWorld();
      const shown = clamp(e * 4 - 3, 0, 1);
      if (shown || labelled) tags.forEach((el, i) => {
        if (!el) return;
        const c = el.parentElement!;
        stack[i].localToWorld(v.set(21, 0, 0)).project(camera);
        el.style.transform = `translate(${(((v.x + 1) / 2) * c.clientWidth).toFixed(1)}px, ${(((1 - v.y) / 2) * c.clientHeight).toFixed(1)}px) translateY(-50%)`;
        el.style.opacity = String(shown);
      });
      labelled = shown > 0;
    },
  };
}
