import * as THREE from 'three';
import { breath, calm, clamp, ease, type View } from './engine';
import { M, at, can, crystal, dip, floor, group, halo, header, jack, led, lights, puffs, qfp, screw, sheet, smd, solid, tact, usb, compact } from './parts';
import { routes, type Block } from './route';

const [W, D, K] = [72, 54, 24];

function slab() {
  const s = new THREE.Shape();
  const [x, y] = [W / 2, D / 2];
  s.moveTo(-x, -y); s.lineTo(x - 5, -y); s.lineTo(x, -y + 4); s.lineTo(x, y - 6); s.lineTo(x - 3, y); s.lineTo(-x, y); s.closePath();
  const holes = [[-x + 4, -y + 3.5], [x - 4.5, -y + 8.5], [x - 4.5, y - 9], [-x + 17, y - 3.4]];
  for (const [a, b] of holes) {
    const h = new THREE.Path();
    h.absarc(a, b, 1.6, 0, Math.PI * 2);
    s.holes.push(h);
  }
  const keep: Block[] = [[-2, -D / 2, 38, 5], [-22, D / 2 - 5, 56, 5], [-6, 9, 40, 12], [-36, -24, 14, 16], [-36, 8, 15, 14], [4, -9, 24, 8]].map(([a, b, w, h]) => ({ x: a + W / 2, y: b + D / 2, w, h }));
  const paths = routes(W, D, 0.92, 330, 21, keep);
  const layer = (base: string, line: string, pad: string, hole: string, ink: string, color: boolean) => {
    const t = sheet(W * K, D * K, (q) => {
      q.fillStyle = base;
      q.fillRect(0, 0, W * K, D * K);
      q.scale(K, K);
      q.lineJoin = q.lineCap = 'round';
      q.strokeStyle = line;
      q.lineWidth = 0.4;
      q.beginPath();
      for (const p of paths) p.forEach(([a, b], i) => (i ? q.lineTo(a, b) : q.moveTo(a, b)));
      q.stroke();
      const dot = (a: number, b: number, r: number, c: string) => { q.fillStyle = c; q.beginPath(); q.arc(a, b, r, 0, 7); q.fill(); };
      for (const p of paths) for (const [a, b] of [p[0], p[p.length - 1]]) { dot(a, b, 0.5, pad); dot(a, b, 0.22, hole); }
      for (const [a, b] of holes) dot(a + W / 2, D / 2 - b, 2.7, pad);
      q.fillStyle = ink;
      q.font = '750 4.1px "Saira Variable", sans-serif';
      q.fillText('ABU TALIB', 39.5, 22.6);
      q.font = '600 1.7px "Saira Variable", sans-serif';
      q.fillText('CUSTOM BOARD', 39.7, 25.4);
      q.textAlign = 'center';
      q.font = '600 1.5px "Saira Variable", sans-serif';
      const top = ['13', '12', '~11', '~10', '~9', '8', '', '7', '~6', '~5', '4', '~3', '2', 'TX', 'RX'];
      top.forEach((l, i) => q.fillText(l, 28.3 + 1.27 + i * 2.4, 6.4));
      ['RST', '3V3', '5V', 'GND', 'GND', 'VIN', '', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach((l, i) => q.fillText(l, 31.5 + i * 2.54, 48));
      q.fillText('L', 31.4, 14.3);
      q.fillText('ON', 65.4, 17.3);
    }, color);
    // Extruded shapes use their own x and y as texture coordinates
    t.repeat.set(1 / W, 1 / D);
    t.offset.set(0.5, 0.5);
    return t;
  };
  const face = new THREE.MeshStandardMaterial({ map: layer('#10141d', '#262e3f', '#ffc65c', '#05070b', '#eef2fa', true), roughnessMap: layer('#006800', '#005800', '#0040ff', '#00d000', '#00b000', false), metalness: 1, roughness: 1, envMapIntensity: 0.6 });
  face.metalnessMap = face.roughnessMap;
  const m = solid(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false, curveSegments: 20 }), M.fr4);
  m.material = [face, M.fr4] as unknown as THREE.MeshStandardMaterial;
  m.rotation.x = -Math.PI / 2;
  return m;
}

export interface Board extends View {
  delay: (ms: number) => void;
}
/** His own Arduino-style board: the parts land one by one, then the light obeys the sketch beside it */
export async function board(): Promise<Board> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 5, 800);
  lights(scene, 62);
  const shade = floor(210, 0.55);
  shade.position.y = -9;
  scene.add(shade);
  const blink = led('#ffb02e', 2.4);
  const power = led('#4dff9a', 2.4);
  const y = 1.6;
  const list: [THREE.Object3D, number, number, number?][] = [
    [qfp(7, 8), -10, -6, Math.PI / 4], [crystal(), -13, 4], [smd(2), -3, -3], [smd(2, M.brown), -3, 0], [smd(2), -3, 3], [smd(2, M.brown), 29, 2], [smd(2), 29, 5], [blink.g, -2, -13], [power.g, 32, -10],
    [tact(), -17, -20], [can(3.1, 5.4), -14, 19], [can(3.1, 5.4), -14, 12], [dip(14, ['ATMEGA328P']), 14, 14.5], [usb(), -32, -15], [jack(), -30.5, 16],
    [header(6, true), 0.6, -24.4], [header(8, true), 21.4, -24.4], [header(6, true), 3, 24.4], [header(6, true), 21, 24.4], [header(3, false, 2), 30.6, -1, Math.PI / 2],
  ];
  await breath();
  const model = group(slab(), ...list.map(([o, a, b, r]) => at(o, a, y, b, r)), at(screw(2.3), 31.5, y, -18.5));
  await breath();
  scene.add(model);

  // The light really shines on the board, and every part that lands is soldered on the spot
  const cast = new THREE.PointLight('#ffb02e', 0, 34, 1.6);
  cast.position.set(-2, 6, -13);
  const bloom = halo('#ffb02e', 15);
  bloom.s.position.set(-2, 3.4, -13);
  const steady = halo('#4dff9a', 9);
  steady.s.position.set(32, 3, -10);
  const smoke = puffs(90, '#dfe7f7', 5.5, 0.16, 1.5, 9);
  const sparks = puffs(120, '#ffc46a', 0.9, 1.6, 2.4, -70, true);
  const joint = halo('#ffd9a0', 1);
  joint.s.position.y = 3;
  model.add(cast, bloom.s, steady.s, smoke.o, sparks.o, joint.s);
  const landed = list.map(() => false);
  let [heat, warm] = [0, 0];
  let whole = false;

  let ms = 500;
  let [clock, lit, turn, tip, sx, sy, grab] = [0, 0, -0.5, 0, 0, 0, false];
  return {
    scene,
    camera,
    story: true,
    delay: (v) => (ms = v),
    fit: (a) => {
      const far = 152 * Math.max(1, 1.32 / a);
      camera.position.set(0, far * 0.74, far * 0.67);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
    },
    update: (dt, t, p) => {
      if (!whole) list.forEach(([o, x, z], i) => {
        // Dropped, not faded: speed builds up on the way down and it gives one short bounce
        const f = calm ? 9 : (t - 0.25 - i * 0.12) / 0.34;
        o.visible = f > 0;
        const bounce = f > 1 && f < 1.5 ? Math.sin((f - 1) * 6.283) * 1.1 : 0;
        o.position.y = y + (f < 1 ? 58 * (1 - f * f) : bounce);
        o.rotation.z = f < 1 ? (1 - f) * 0.5 * (i % 2 ? 1 : -1) : 0;
        if (f >= 1 && !landed[i]) {
          landed[i] = true;
          if (calm) return;
          heat = 1;
          joint.s.position.set(x, 3, z);
          for (let n = 0; n < 7; n++) sparks.emit(x, 2.4, z, (Math.random() - 0.5) * 60, 14 + Math.random() * 34, (Math.random() - 0.5) * 60, 0.35 + Math.random() * 0.3);
          for (let n = 0; n < 4; n++) smoke.emit(x + (Math.random() - 0.5) * 5, 4, z + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6, 5 + Math.random() * 7, (Math.random() - 0.5) * 6, 1.3 + Math.random());
        }
      });
      // Once everything is soldered on, the whole board is one piece
      if (!whole && (calm || t > 0.25 + list.length * 0.12 + 0.6)) {
        whole = true;
        compact(model);
      }
      heat = Math.max(0, heat - dt * 6);
      joint.m.opacity = heat;
      joint.s.scale.setScalar(8 + heat * 16);
      sparks.step(dt);
      smoke.step(dt);
      clock += dt * 1000;
      if (clock > ms) {
        clock %= ms;
        lit = 1 - lit;
      }
      const ready = t > 3.2 || calm;
      // A light comes on at once and dies away a touch slower
      warm = ready && lit ? 1 : ease(warm, 0, 26, dt);
      blink.set(warm);
      cast.intensity = warm * 260;
      bloom.m.opacity = warm * 0.9;
      steady.m.opacity = ready ? 0.55 : 0;
      power.set(ready ? 1 : 0);
      if (p.down && !grab) [grab, sx, sy] = [true, p.x, p.y];
      if (!p.down) grab = false;
      if (grab) {
        turn += (p.x - sx) * 2.4;
        tip = clamp(tip - (p.y - sy) * 1.2, -0.45, 0.5);
        [sx, sy] = [p.x, p.y];
      } else if (!calm) {
        turn = ease(turn, -0.42 + Math.sin(t * 0.35) * 0.3 + Math.round(turn / 6.283) * 6.283, p.inside ? 0.4 : 1.2, dt);
        tip = ease(tip, 0, 1.5, dt);
      }
      model.rotation.set(tip, turn, 0);
      model.position.y = calm ? 0 : Math.sin(t * 1.1) * 0.9;
    },
  };
}
