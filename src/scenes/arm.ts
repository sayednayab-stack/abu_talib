import * as THREE from 'three';
import { aim, breath, calm, clamp, ease, smooth, type View } from './engine';
import { M, at, block, floor, fused, group, halo, led, lights, qfp, rod, screw, solid, spring, wire, compact } from './parts';

const [BASE, UPPER, FORE, HAND] = [34, 52, 48, 27];

/** A servo in its usual black case with a white horn */
function servo(s = 1) {
  const horn = solid(rod(4.6 * s, 1.4, 28), M.white);
  horn.rotation.x = Math.PI / 2;
  horn.position.z = 8.4 * s;
  return group(solid(block(22 * s, 12 * s, 14 * s, 1), M.black), horn, at(solid(block(31 * s, 1.6, 12 * s, 0.4), M.black), 0, 3 * s, 0));
}
/** A printed link: two plates with a lightening slot, joined by brass spacers */
function link(length: number, w: number, depth: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, w, Math.PI / 2, (Math.PI * 3) / 2);
  s.absarc(length, 0, w * 0.82, -Math.PI / 2, Math.PI / 2);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(length * 0.32, 0, w * 0.42, Math.PI / 2, (Math.PI * 3) / 2);
  hole.absarc(length * 0.72, 0, w * 0.36, -Math.PI / 2, Math.PI / 2);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 2, curveSegments: 20 });
  const plates = fused([[g, 0, 0, depth / 2], [g, 0, 0, -depth / 2 - 2.4]], M.white);
  const brass = fused([0.17, 0.86].map((t) => [rod(1.7, depth, 14), length * t, 0, 0, Math.PI / 2]), M.gold);
  const caps = [0, length].flatMap((x) => [1, -1].map((z) => {
    const c = screw(3);
    c.rotation.x = (z * Math.PI) / 2;
    c.position.set(x, 0, z * (depth / 2 + 2.7));
    return c;
  }));
  return group(plates, brass, ...caps);
}

/** The arm: it works out its own joint angles for wherever you point */
export async function arm(): Promise<View> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 1500);
  lights(scene, 150);
  scene.add(floor(480, 0.55));

  const turn = new THREE.Group();
  const shoulder = new THREE.Group();
  const elbow = new THREE.Group();
  const wrist = new THREE.Group();
  const foot = group(at(solid(rod(27, 7, 56, 25), M.black), 0, 3.5, 0), at(solid(rod(21, 3, 56), M.gold), 0, 8, 0), ...[0, 1, 2, 3].map((i) => at(screw(2.2), Math.cos(i * 1.57 + 0.78) * 22.6, 7, Math.sin(i * 1.57 + 0.78) * 22.6)));
  turn.position.y = 9;
  turn.add(at(solid(rod(18, 5, 48), M.white), 0, 2.5, 0), at(solid(block(20, 22, 3, 1), M.white), 0, 15, 11), at(solid(block(20, 22, 3, 1), M.white), 0, 15, -11), at(servo(1), 0, 15, 0));
  await breath();
  shoulder.position.y = BASE - 9;
  shoulder.add(link(UPPER, 8.5, 12));
  elbow.position.x = UPPER;
  elbow.add(link(FORE, 7, 6.4), at(servo(0.62), 7, 0, 0));
  wrist.position.x = FORE;
  wrist.add(at(solid(block(11, 9, 9, 1), M.black), 5, 0, 0), at(solid(block(3, 10, 17, 0.8), M.white), 11.5, 0, 0));
  const finger = (s: number) => {
    const f = new THREE.Shape([[0, 0], [9, 5.4], [18, 1], [18, -1.4], [9, 1.6], [0, -3]].map(([a, b]) => new THREE.Vector2(a, b)));
    const m = solid(new THREE.ExtrudeGeometry(f, { depth: 5, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 2 }), M.gold);
    m.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    m.position.set(12, s > 0 ? 2.5 : -2.5, 0);
    return group(m);
  };
  const [left, right] = [finger(1), finger(-1)];
  wrist.add(left, right);
  elbow.add(wrist);
  shoulder.add(elbow);
  turn.add(shoulder);
  scene.add(foot, turn);

  await breath();
  // Two trays and the chip it carries between them
  const spots = [new THREE.Vector3(-74, 0, 34), new THREE.Vector3(74, 0, 34)];
  for (const s of spots) scene.add(at(solid(block(30, 2, 30, 1), M.board), s.x, 1, s.z), at(solid(block(20, 0.4, 20, 0.1), M.gold), s.x, 2.1, s.z));
  const chip = qfp(11, 8, ['ABU-1']);
  chip.scale.y = 2.2;
  chip.position.copy(spots[0]).setY(2.3);
  scene.add(chip);

  await breath();
  // Rubber pads, and the cables that feed the upper servos
  for (const f of [left, right]) f.children[0].add(at(solid(block(8, 0.8, 4.6, 0.3), M.rubber), 14, -1.4, 2.5));
  const cables = [wire('#d8402f', 0.75), wire('#1c1f26', 0.75), wire('#e8b23c', 0.75)];
  cables.forEach((c) => scene.add(c.m));
  const lamp = led('#4dff9a', 3);
  const shine = halo('#4dff9a', 22);
  turn.add(at(lamp.g, 12, 5, 0), at(shine.s, 12, 7, 0));
  lamp.set(1);
  shine.m.opacity = 0.5;

  await breath();
  compact(scene, [turn, shoulder, elbow, wrist, left, right, chip, ...cables.map((c) => c.m)]);

  const target = new THREE.Vector3(30, 70, 60);
  const hand = target.clone();
  const goal = new THREE.Vector3();
  const facing = new THREE.Plane();
  const eye = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const fall = new THREE.Vector3();
  // Every joint is a motor with weight behind it: heavy ones start and stop slower, and all have a top speed
  const joints = { yaw: spring(-1, 95, 15.5, 3.2), shoulder: spring(1.4, 120, 18, 2.9), elbow: spring(-1.2, 170, 22, 3.8), wrist: spring(-1, 230, 25, 5), grip: spring(1, 420, 34, 9) };
  let [open, held, side, clock, idle, pitch] = [1, false, 0, 0, 9, 1];

  function solve(p: THREE.Vector3, down: number, dt: number, t: number) {
    const reach = Math.hypot(p.x, p.z);
    const tilt = -Math.PI / 2 * down;
    const [x, y] = [reach - Math.cos(tilt) * HAND, p.y - BASE - Math.sin(tilt) * HAND];
    const d = clamp(Math.hypot(x, y), 22, UPPER + FORE - 0.5);
    const bend = Math.acos(clamp((d * d - UPPER ** 2 - FORE ** 2) / (2 * UPPER * FORE), -1, 1));
    const a = Math.atan2(y, x) + Math.atan2(FORE * Math.sin(bend), UPPER + FORE * Math.cos(bend));
    // Turn the short way round
    let yaw = Math.atan2(-p.z, p.x);
    yaw += Math.round((joints.yaw.value - yaw) / 6.2832) * 6.2832;
    const j = joints;
    // Gears chatter a little while they run
    const buzz = (s: number, n: number) => Math.sin(t * n) * Math.min(1, Math.abs(s)) * 0.0022;
    turn.rotation.y = j.yaw.to(yaw, dt) + buzz(j.yaw.speed, 83);
    // Stopping the swing makes the whole arm lean for a moment
    shoulder.rotation.z = j.shoulder.to(a, dt) + buzz(j.shoulder.speed, 97);
    elbow.rotation.z = j.elbow.to(-bend, dt) + buzz(j.elbow.speed, 109);
    wrist.rotation.z = j.wrist.to(tilt - a + bend, dt) + buzz(j.wrist.speed, 121);
    turn.updateWorldMatrix(true, true);
    wrist.localToWorld(tip.set(HAND, 0, 0));
  }
  const from3 = (o: THREE.Object3D, x: number, y: number, z: number) => o.localToWorld(new THREE.Vector3(x, y, z));
  return {
    scene,
    camera,
    fit: (a) => {
      const far = a > 1.05 ? 348 : 330 * Math.min(1.75, 1.22 / a);
      const aside = a > 1.05 ? -13 : 0;
      camera.position.set(aside + far * 0.16, far * 0.42, far * 0.9);
      camera.lookAt(aside, 42, 0);
      camera.updateMatrixWorld();
    },
    update: (dt, t, p) => {
      idle = p.inside && !calm ? 0 : idle + dt;
      let want: number;
      if (idle < 1.2) {
        // Follow the pointer on an upright plane a little in front of the arm
        camera.getWorldDirection(eye).setY(0).normalize();
        facing.setFromNormalAndCoplanarPoint(eye, goal.set(0, 0, 44));
        if (p.inside && aim(p, camera, facing, goal)) {
          goal.y = clamp(goal.y, 5, 128);
          target.copy(goal);
        }
        want = smooth(80, 25, target.y);
        open = p.down ? 0 : 1;
        if (p.down && !held && tip.distanceTo(chip.position) < 19) held = true;
        if (!p.down) held = false;
        clock = 0;
      } else {
        // On its own it moves the chip from tray to tray
        clock += calm ? 0 : dt;
        const from = side ? spots[1] : spots[0];
        const to = side ? spots[0] : spots[1];
        const c = clock;
        want = 1;
        if (c < 1.3) target.set(held ? from.x : chip.position.x, 36, held ? from.z : chip.position.z);
        else if (c < 2.3) target.set(chip.position.x, 36 - smooth(1.3, 2, c) * 31, chip.position.z);
        else if (c < 2.8) { open = 0; if (c > 2.5) held = true; }
        else if (c < 3.5) target.set(from.x, 5 + smooth(2.8, 3.4, c) * 45, from.z);
        else if (c < 4.9) { const k = smooth(3.5, 4.8, c); target.set(from.x + (to.x - from.x) * k, 50 + Math.sin(k * Math.PI) * 18, 34 + Math.sin(k * Math.PI) * 34); }
        else if (c < 6.2) target.set(to.x, 50 - smooth(5, 5.9, c) * 44, to.z);
        else if (c < 6.7) { open = 1; held = false; }
        else if (c < 7.5) target.set(to.x, 6 + smooth(6.7, 7.4, c) * 38, to.z);
        else { side = 1 - side; clock = 0; }
        if (c < 2.2) open = 1;
      }
      hand.lerp(target, 1 - Math.exp(-16 * dt));
      pitch = ease(pitch, want, 9, dt);
      solve(hand, pitch, dt, t);
      const g = joints.grip.to(held ? 0.12 : open, dt);
      left.rotation.z = 0.05 + g * 0.42;
      right.rotation.z = -0.05 - g * 0.42;
      if (held) {
        // The chip is where the fingers are, and keeps their speed when they let go
        const [x, y, z] = [chip.position.x, chip.position.y, chip.position.z];
        chip.position.set(tip.x, Math.max(2.3, tip.y - 3), tip.z);
        if (dt > 0) fall.set((chip.position.x - x) / dt, (chip.position.y - y) / dt, (chip.position.z - z) / dt).clampLength(0, 260);
        chip.rotation.y = turn.rotation.y;
      } else {
        const tray = spots.some((s) => Math.abs(s.x - chip.position.x) < 15 && Math.abs(s.z - chip.position.z) < 15);
        const rest = tray ? 2.3 : 0.1;
        if (chip.position.y > rest || fall.lengthSq() > 4) {
          fall.y -= 620 * dt;
          chip.position.addScaledVector(fall, dt);
          if (chip.position.y <= rest) {
            chip.position.y = rest;
            fall.set(fall.x * 0.35, fall.y < -40 ? -fall.y * 0.28 : 0, fall.z * 0.35);
          }
          // It never slides out of reach
          const far = Math.hypot(chip.position.x, chip.position.z);
          if (far > 104) { chip.position.x *= 104 / far; chip.position.z *= 104 / far; }
        }
      }
      cables.forEach((c, i) => {
        const z = 9.5 + i * 1.5;
        const bow = 9 + Math.abs(elbow.rotation.z) * 5 + i * 1.2;
        c.lay([from3(turn, -6, 6, z), from3(shoulder, 6, bow * 0.8, z), from3(shoulder, UPPER * 0.55, bow * 0.9, z), from3(elbow, -3, bow, z - 1), from3(elbow, FORE * 0.45, 8.5, 5 + i), from3(wrist, 1, 5, 2 + i * 0.8)]);
      });
    },
  };
}
