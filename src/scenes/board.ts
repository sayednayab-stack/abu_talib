import * as THREE from 'three';
import { breath, calm, clamp, ease, smooth, type View } from './engine';
import { M, at, block, compact, crystal, dip, floor, fused, glow, group, halo, header, lights, puffs, qfp, rod, sheet, smd, solid, tact, wire } from './parts';
import { routes, type Block } from './route';

const [W, D, K] = [70, 54, 24];

/** The board he built, laid out as in his photo: the two long rows of sockets lie along x */
function slab() {
  const s = new THREE.Shape();
  const [x, y] = [W / 2, D / 2];
  s.moveTo(-x, -y); s.lineTo(x - 2, -y); s.lineTo(x, -y + 2); s.lineTo(x, -y + 11); s.lineTo(x - 4, -y + 15); s.lineTo(x - 4, y - 15); s.lineTo(x, y - 11); s.lineTo(x, y - 2); s.lineTo(x - 2, y); s.lineTo(-x, y); s.closePath();
  const holes = [[-x + 3, -y + 3], [x - 3.5, -y + 9], [x - 3.5, y - 3.5], [x - 6.5, y - 13]];
  for (const [a, b] of holes) {
    const h = new THREE.Path();
    h.absarc(a, b, 1.4, 0, Math.PI * 2);
    s.holes.push(h);
  }
  const keep: Block[] = [[-26, -D / 2, 50, 11], [-16, D / 2 - 5, 42, 5], [-13, -17, 38, 13], [-35, -24, 16, 50], [25, -D / 2, 10, 54]].map(([a, b, w, h]) => ({ x: a + x, y: b + y, w, h }));
  const paths = routes(W, D, 0.92, 330, 21, keep);
  const layer = (base: string, line: string, pad: string, hole: string, ink: string, gold: string, color: boolean) => {
    const t = sheet(W * K, D * K, (q) => {
      q.fillStyle = base;
      q.fillRect(0, 0, W * K, D * K);
      q.scale(K, K);
      q.translate(x, y);
      q.lineJoin = q.lineCap = 'round';
      q.strokeStyle = line;
      q.lineWidth = 0.4;
      q.beginPath();
      for (const p of paths) p.forEach(([a, b], i) => (i ? q.lineTo(a - x, b - y) : q.moveTo(a - x, b - y)));
      q.stroke();
      const dot = (a: number, b: number, r: number, c: string) => { q.fillStyle = c; q.beginPath(); q.arc(a, b, r, 0, 7); q.fill(); };
      for (const p of paths) for (const [a, b] of [p[0], p[p.length - 1]]) { dot(a - x, b - y, 0.5, pad); dot(a - x, b - y, 0.22, hole); }
      for (const [a, b] of holes) dot(a, -b, 2.1, pad);
      q.textAlign = 'center';
      q.fillStyle = gold;
      q.font = '700 3px "Saira Variable", sans-serif';
      q.fillText('ZENGUI', 18, 9.4);
      q.fillStyle = ink;
      q.font = '600 1.5px "Saira Variable", sans-serif';
      ['13', '12', '~11', '~10', '~9', '8', '7', '~6', '~5', '4', '~3', '2', 'TX', 'RX'].forEach((l, i) => q.fillText(l, -11.6 + i * 2.54, -21.7));
      ['RST', '3V3', '5V', 'GND', 'GND', 'VIN'].forEach((l, i) => q.fillText(l, -9.3 + i * 2.54, 21.6));
      ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach((l, i) => q.fillText(l, 9.3 + i * 2.54, 21.6));
      q.font = '700 2.1px "Saira Variable", sans-serif';
      for (const [a, b] of [[31.6, -19], [30.6, 20]]) { q.save(); q.translate(a, b); q.rotate(-Math.PI / 2); q.fillText('SAVED', 0, 0); q.restore(); }
    }, color);
    // Extruded shapes use their own x and y as texture coordinates
    t.repeat.set(1 / W, 1 / D);
    t.offset.set(0.5, 0.5);
    return t;
  };
  const face = new THREE.MeshStandardMaterial({ map: layer('#0c0f15', '#1f2634', '#ffc65c', '#05070b', '#eef2fa', '#e0b060', true), roughnessMap: layer('#006800', '#005800', '#0040ff', '#00d000', '#00b000', '#00b000', false), metalness: 1, roughness: 1, envMapIntensity: 0.5 });
  face.metalnessMap = face.roughnessMap;
  const m = solid(new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false, curveSegments: 20 }), M.fr4);
  m.material = [face, M.fr4] as unknown as THREE.MeshStandardMaterial;
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* ---- Parts only this board has ---- */
type Placed = Parameters<typeof fused>[0];
const SLEEVE = new THREE.MeshStandardMaterial({ color: '#0f1a18', roughness: 0.35 });
const CLAY = new THREE.MeshStandardMaterial({ color: '#d79a35', roughness: 0.45 });
const SAND = new THREE.MeshStandardMaterial({ color: '#d9c08c', roughness: 0.5 });
const GREEN = new THREE.MeshStandardMaterial({ color: '#148a45', roughness: 0.42 });
/** Tall capacitor in a dark sleeve, with the cross pressed into its top */
const tall = (r: number, h: number) => group(
  at(solid(rod(r, h, 36), SLEEVE), 0, h / 2 + 0.4, 0), at(solid(rod(r * 0.86, 0.2, 36), M.steel), 0, h + 0.45, 0),
  at(solid(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.96, 14, 1, true, 0, 0.7), M.dull), 0, h / 2 + 0.4, 0),
  fused([[new THREE.BoxGeometry(r * 1.3, 0.08, 0.18), 0, h + 0.56, 0], [new THREE.BoxGeometry(0.18, 0.08, r * 1.3), 0, h + 0.56, 0]], M.black),
);
const BAND = ['#7a4a1d', '#c9302a', '#1c1e23', '#2f9e4f', '#d98a2b'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
const resistor = (bands: number[]) => {
  const lie = (g: THREE.BufferGeometry, x: number): Placed[0] => [g, x, 1.5, 0, 0, 0, Math.PI / 2];
  return group(
    fused([lie(rod(0.95, 4.6, 20), 0), lie(rod(1.2, 1.3, 20), -2), lie(rod(1.2, 1.3, 20), 2)], SAND),
    fused([lie(rod(0.24, 8.6, 8), 0), [rod(0.24, 1.5, 8), -4.3, 0.75, 0], [rod(0.24, 1.5, 8), 4.3, 0.75, 0]], M.steel),
    ...bands.map((b, i) => fused([lie(rod(i === 0 || i === 3 ? 1.24 : 0.99, 0.5, 20), [-2, -0.7, 0.4, 2][i])], BAND[b])),
  );
};
const disc = (m: THREE.Material) => {
  const b = solid(new THREE.SphereGeometry(1.9, 24, 16), m);
  b.scale.set(1, 1, 0.5);
  b.position.y = 2.9;
  return group(b, fused([-1, 1].map((s) => [rod(0.22, 2, 8), s, 1, 0]), M.steel));
};
/** Round light on two legs */
function bulb(color: string) {
  const c = new THREE.Color(color);
  const skin = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.1, roughness: 0.2, transparent: true, opacity: 0.88 });
  const h = halo(color, 15);
  h.s.position.y = 4;
  return { g: group(at(solid(rod(1.9, 3.4, 28), skin), 0, 2.3, 0), at(solid(new THREE.SphereGeometry(1.9, 28, 16), skin), 0, 4, 0), at(solid(rod(2.25, 0.6, 28), skin), 0, 0.8, 0), h.s), set: (v: number) => {
    skin.emissiveIntensity = 0.1 + v * 1.7;
    h.m.opacity = v * 0.85;
  } };
}
/** The way in for the power: two wires under two screws */
const terminal = () => group(
  at(solid(block(9, 10.5, 11, 0.4), GREEN), 0, 5.25, 0), fused([-2.6, 2.6].map((z) => [rod(1.75, 0.3, 24), -4.5, 4, z, 0, 0, Math.PI / 2]), M.black),
  fused([-2.6, 2.6].map((z) => [rod(1.9, 0.3, 24), 0.6, 10.5, z]), M.steel), fused([-2.6, 2.6].map((z) => [new THREE.BoxGeometry(3, 0.1, 0.5), 0.6, 10.68, z, 0, 0.6]), M.black),
);
/** AMS1117 */
const regulator = () => group(
  at(solid(block(6.4, 1.7, 3.5, 0.2), M.black), 0, 1, 0), at(solid(block(3, 0.4, 2, 0.1), M.steel), 0, 0.3, -2.4), fused([-2.3, 0, 2.3].map((x) => [new THREE.BoxGeometry(0.8, 0.4, 1.8), x, 0.25, 2.4]), M.steel),
);
const chip = () => group(at(solid(block(36.4, 3.6, 9, 0.3), M.black), 0, 1.8, 0), at(dip(14, ['ATMEGA328P-U']), 0, 2.4, 0));

/** An external programmer, because the board has no USB of its own */
function programmer() {
  const light = glow('#4dff9a', 0.2);
  const g = group(
    at(solid(block(15, 1.4, 22, 0.5), M.blue), 0, 1.6, 0), at(qfp(5, 7), 0, 2.3, 1), at(solid(block(8, 4.4, 11, 0.4), M.steel), 0, 3.4, -14), at(smd(2.2, M.brown), -4.6, 2.3, -5),
    at(solid(block(10.4, 2.5, 2.5, 0.2), M.black), 0, 3.5, 9), at(new THREE.Mesh(block(1.6, 0.8, 1, 0.1), light), 4.4, 2.7, -5),
  );
  return { g, blink: (v: number) => light.color.set('#4dff9a').multiplyScalar(0.2 + v * 1.6) };
}
function servo() {
  const horn = group(at(solid(rod(2.6, 1, 28), M.white), 0, 0, 0), at(solid(block(15, 1, 3, 0.5), M.white), 6, 0.3, 0), at(solid(new THREE.SphereGeometry(1.1, 16, 12), M.gold), 12, 0.9, 0));
  const g = group(at(solid(block(23, 20, 12, 0.8), M.blue), 0, 10, 0), at(solid(block(32, 2, 12, 0.5), M.blue), 0, 14.5, 0), at(solid(rod(5.8, 3.4, 32), M.blue), -5, 21.6, 0), at(solid(rod(2, 2, 24), M.steel), -5, 24, 0), at(horn, -5, 25.4, 0));
  compact(g, [horn]);
  compact(horn);
  return { g, horn };
}

const MORSE: Record<string, string> = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
export type Program = 'blink' | 'morse' | 'servo';
export interface Board extends View {
  /** Sends another program to the board, by way of the programmer */
  load: (p: Program) => void;
  /** The number in the sketch, in milliseconds */
  delay: (ms: number) => void;
  word: (w: string) => void;
  /** Shows the way of the power through the board */
  power: (on: boolean) => void;
}
interface Desk {
  /** What the board reports back */
  say: (text: string) => void;
  /** Which line of the sketch is running, or -1 */
  line: (n: number) => void;
  /** Labels for the power: way in, 5 V, 3.3 V, processor */
  tags: HTMLElement[];
}

/** His own Arduino: the parts land one by one, then it runs the sketch beside it */
export async function board({ say, line, tags }: Desk): Promise<Board> {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 5, 900);
  lights(scene, 74);
  const shade = floor(260, 0.55);
  shade.position.y = -9;
  scene.add(shade);
  const [blue, red, green] = ['#3f8cff', '#ff3328', '#35f06a'].map(bulb);
  // The one that blinks has to be seen from everywhere
  blue.g.children[3].scale.setScalar(26);
  const y = 1.6;
  const list: [THREE.Object3D, number, number, number?][] = [
    [regulator(), -14.5, 4.5], [regulator(), -19.5, 19], [resistor([0, 2, 3, 4]), 6, -18.4], [resistor([0, 2, 2, 4]), 5, 8.5], [resistor([3, 1, 3, 4]), 4.6, 12.5], [resistor([1, 1, 0, 4]), 4.2, 16.5],
    [disc(BAND[4]), 0.5, 3.4], [disc(CLAY), 13, 13.5, 0.5], [disc(CLAY), 17.5, 15, 0.5], [crystal(), 18, 2.5], [red.g, -5, 7.5], [green.g, -5.5, 14.5], [blue.g, -15.6, -15.5],
    [tall(2.1, 5.4), -22, 7.5], [tall(2.1, 5.4), -17.5, 9.8], [tall(3.1, 9), -11, -0.6], [tall(3.1, 9), -14, 14], [tall(4, 12), -26, 0.4], [tact(), -30.5, -23], [header(6, false, 3), -23.5, -13, Math.PI / 2], [header(6, true), -31, -11.5, Math.PI / 2],
    [chip(), 6, -10.5], [terminal(), -30, 13], [header(8, true), -14, -24.8], [header(10, true), 9.3, -24.8], [header(8, true), -5, 24.6], [header(6, true), 13.6, 24.6],
  ];
  await breath();
  const model = group(slab(), ...list.map(([o, a, b, r]) => at(o, a, y, b, r)));
  const rig = group(model);
  scene.add(rig);
  await breath();

  /* ---- What gets plugged in ---- */
  const tool = programmer();
  compact(tool.g);
  const arm = servo();
  /** Wires from what is plugged in, `gap` apart, each to a pin of its own: [color, x, z] */
  const cable = (gap: number, pins: [string, number, number][]) => pins.map(([color, x, z], i) => {
    const w = wire(color, 0.55);
    rig.add(w.m);
    return { ...w, off: (i - (pins.length - 1) / 2) * gap, to: new THREE.Vector3(x, 9.6, z), curve: new THREE.CatmullRomCurve3() };
  });
  // The code goes in through the sockets beside the reset button. The male pins next to them are the 5 V, 3.3 V and GND
  // rails, so a servo gets its power there and its signal from pin 9.
  const leads = cable(1.7, ['#d6322b', '#1b1e25', '#e8b23a', '#3f8cff', '#46c46a', '#eef1f6'].map((c, i) => [c, -31, -17.85 + i * 2.54]));
  const servoLeads = cable(2.4, [['#7a4a1d', -20.96, -19.35], ['#d6322b', -26.04, -19.35], ['#f08a24', -1.44, -24.8]]);
  const lay = (set: typeof leads, from: THREE.Vector3) => set.forEach((w) => {
    const { to, off } = w;
    w.curve.points = [new THREE.Vector3(from.x + off, from.y, from.z), new THREE.Vector3(from.x + off * 1.1, from.y + 2.5, from.z + 5), new THREE.Vector3((from.x + off + to.x * 2) / 3, 17, (from.z + 5 + to.z * 2) / 3), new THREE.Vector3(to.x, 15, to.z - 0.6), to];
    w.lay(w.curve.points);
  });
  const bits = Array.from({ length: 6 }, () => halo('#8fffc4', 7));
  rig.add(tool.g, arm.g, ...bits.map((b) => b.s));

  /* ---- The power, as beads of light ---- */
  const lane = (color: string, ...p: [number, number][]) => {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < p.length; i++) curve.add(new THREE.LineCurve3(new THREE.Vector3(p[i - 1][0], 3, p[i - 1][1]), new THREE.Vector3(p[i][0], 3, p[i][1])));
    const long = curve.getLength();
    // Seen through the parts, or most of the way would be hidden
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });
    const o = new THREE.InstancedMesh(new THREE.SphereGeometry(0.62, 12, 8), m, Math.ceil(long / 2.6));
    o.frustumCulled = false;
    o.renderOrder = 5;
    model.add(o);
    return { curve, long, m, o };
  };
  const lanes = [
    // The 5 V regulator sits at the corner; the 3.3 V one, between the capacitors, lives on its 5 V
    lane('#ffc65c', [-30, 13], [-27, 19], [-19.5, 19]),
    lane('#ff6a4d', [-19.5, 19], [-7, 19], [-7, -4], [-2, -10.5], [6, -10.5]),
    lane('#ff6a4d', [-19.5, 19], [-19.5, 9.5], [-14.5, 4.5]),
    lane('#5fd0ff', [-14.5, 4.5], [-9.3, 9], [-9.3, 24.6]),
  ];
  const SPOTS = [[-32, 20, 13], [-19.5, 5, 19], [-14.5, 5, 4.5], [10, 9, -10.5]];
  const m4 = new THREE.Matrix4();
  const v = new THREE.Vector3();

  const cast = new THREE.PointLight('#3f8cff', 0, 40, 1.6);
  cast.position.set(-15.6, 8, -14);
  const smoke = puffs(90, '#dfe7f7', 5.5, 0.16, 1.5, 9);
  const sparks = puffs(120, '#ffc46a', 0.9, 1.6, 2.4, -70, true);
  const joint = halo('#ffd9a0', 1);
  joint.s.position.y = 3;
  model.add(cast, smoke.o, sparks.o, joint.s);
  const landed = list.map(() => false);
  let [heat, warm] = [0, 0];
  let whole = false;

  let [running, coming]: [Program, Program | null] = ['blink', null];
  let [ms, word, flow] = [500, 'ABU', false];
  let [clock, lit, sent, show, plug, horn, glowing] = [0, 0, 0, 0, 0, 0, 0];
  let code: { on: number; units: number; text: string }[] = [];
  let mark = 0;
  /** Dot, dash and silence, counted in dots */
  const spell = () => {
    code = [];
    mark = clock = 0;
    for (const c of word.toUpperCase()) {
      const signs = MORSE[c];
      if (!signs) { code.push({ on: 0, units: 4, text: ' ' }); continue; }
      [...signs].forEach((s, i) => code.push({ on: 1, units: s === '-' ? 3 : 1, text: `${c}  ${signs.slice(0, i + 1)}` }, { on: 0, units: i === signs.length - 1 ? 3 : 1, text: `${c}  ${signs.slice(0, i + 1)}` }));
    }
    code.push({ on: 0, units: 7, text: '' });
  };
  let [told, lined] = ['', -2];
  const tell = (text: string, n: number) => {
    if (text !== told) say((told = text));
    if (n !== lined) line((lined = n));
  };
  let [turn, tip, sx, sy, grab, far] = [-0.35, 0, 0, 0, false, 150];
  return {
    scene,
    camera,
    story: true,
    load: (p) => {
      if (p === (coming ?? running)) return;
      coming = p;
      sent = 0;
    },
    delay: (n) => (ms = n),
    word: (w) => { word = w; spell(); },
    power: (on) => (flow = on),
    fit: (a) => {
      far = 158 * Math.max(1, 1.28 / a);
    },
    update: (dt, t, p) => {
      if (!whole) list.forEach(([o, x, z], i) => {
        // Dropped, not faded: speed builds up on the way down and it gives one short bounce
        const f = calm ? 9 : (t - 0.25 - i * 0.1) / 0.34;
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
      if (!whole && (calm || t > 0.25 + list.length * 0.1 + 0.6)) {
        whole = true;
        compact(model, lanes.map((l) => l.o));
      }
      heat = Math.max(0, heat - dt * 6);
      joint.m.opacity = heat;
      joint.s.scale.setScalar(8 + heat * 16);
      sparks.step(dt);
      smoke.step(dt);

      /* A new program goes over the wire first */
      const ready = whole && (t > 3.8 || calm);
      if (coming && ready) {
        sent = calm ? 9 : sent + dt;
        const done = clamp((sent - 0.8) / 1.7, 0, 1);
        tell(sent < 0.8 ? 'Connecting the programmer' : done < 1 ? `Uploading ${Math.round(done * 100)}%` : 'Done', -1);
        lit = done > 0 && done < 1 ? Number(Math.sin(t * 70) > 0) : 0;
        if (sent > 3) {
          running = coming;
          coming = null;
          clock = 0;
          if (running === 'morse') spell();
        }
      } else if (ready) {
        clock += dt * 1000;
        if (running === 'blink') {
          if (clock > ms) { clock %= ms; lit = 1 - lit; }
          tell(lit ? 'LED on' : 'LED off', lit ? 2 : 4);
        } else if (running === 'morse') {
          const now = code[mark];
          if (clock > now.units * ms) { clock = 0; mark = (mark + 1) % code.length; }
          lit = code[mark].on;
          tell(code[mark].text, mark === code.length - 1 ? 3 : 2);
        } else {
          const a = Math.floor(clock / ms) % 360;
          horn = Math.abs(a - 180);
          lit = 0;
          tell(`Angle ${horn}°`, 4);
        }
      }
      // A light comes on at once and dies away a touch slower
      warm = ready && lit ? 1 : ease(warm, 0, 26, dt);
      blue.set(warm);
      cast.intensity = warm * 420;
      const steady = ready ? 1 : 0;
      red.set(steady * 0.75);
      green.set(steady * 0.75);

      /* Programmer and servo come in from behind the board and leave again */
      show = ease(show, coming && ready && sent < 2.7 ? 1 : 0, 7, dt);
      plug = ease(plug, ready && !coming && running === 'servo' ? 1 : 0, 6, dt);
      tool.g.visible = show > 0.01;
      arm.g.visible = plug > 0.01;
      tool.g.position.set(-24, 0, -52 - (1 - show) * 60);
      arm.g.position.set(-8, -7, -56 - (1 - plug) * 60);
      arm.horn.rotation.y = (horn * Math.PI) / 180;
      tool.blink(coming && Math.sin(t * 55) > 0 ? 1 : 0);
      if (tool.g.visible) lay(leads, v.set(-24, 4.6, tool.g.position.z + 11));
      if (arm.g.visible) lay(servoLeads, v.set(-8, 2, arm.g.position.z + 7));
      leads.forEach((w) => (w.m.visible = tool.g.visible));
      servoLeads.forEach((w) => (w.m.visible = arm.g.visible));
      const going = coming && sent > 0.8 && sent < 2.5 && !calm;
      bits.forEach((b, i) => {
        b.m.opacity = going ? 0.9 : 0;
        if (going) leads[i].curve.getPoint((t * 1.5 + i / 6) % 1, b.s.position);
      });

      /* The way of the power */
      glowing = ease(glowing, flow && ready ? 1 : 0, 6, dt);
      lanes.forEach(({ curve, long, m, o }) => {
        o.visible = glowing > 0.01;
        if (!o.visible) return;
        m.opacity = glowing;
        for (let i = 0; i < o.count; i++) {
          curve.getPointAt(((calm ? 0 : t * 11) / long + i / o.count) % 1, v);
          o.setMatrixAt(i, m4.makeTranslation(v.x, v.y, v.z));
        }
        o.instanceMatrix.needsUpdate = true;
      });

      if (p.down && !grab) [grab, sx, sy] = [true, p.x, p.y];
      if (!p.down) grab = false;
      if (grab) {
        turn += (p.x - sx) * 2.4;
        tip = clamp(tip - (p.y - sy) * 1.2, -0.45, 0.5);
        [sx, sy] = [p.x, p.y];
      } else if (!calm) {
        turn = ease(turn, -0.3 + Math.sin(t * 0.35) * 0.22 + Math.round(turn / 6.283) * 6.283, p.inside ? 0.4 : 1.2, dt);
        tip = ease(tip, 0, 1.5, dt);
      }
      rig.rotation.set(tip, turn, 0);
      rig.position.y = calm ? 0 : Math.sin(t * 1.1) * 0.9;
      // The camera steps back when something is plugged in
      const wide = Math.max(show, plug);
      const back = far * (1 + smooth(0, 1, wide) * 0.2);
      camera.position.set(0, back * 0.74, back * 0.67 - wide * 14);
      camera.lookAt(0, 0, -wide * 14);
      camera.updateMatrixWorld();
      rig.updateMatrixWorld();
      if (glowing > 0.01 || tags[0]?.style.opacity !== '0') tags.forEach((el, i) => {
        const c = el.parentElement!;
        const [a, b, d] = SPOTS[i];
        rig.localToWorld(v.set(a, b, d)).project(camera);
        el.style.transform = `translate(${(((v.x + 1) / 2) * c.clientWidth).toFixed(1)}px, ${(((1 - v.y) / 2) * c.clientHeight).toFixed(1)}px) translate(-50%, -100%)`;
        el.style.opacity = glowing > 0.01 ? glowing.toFixed(2) : '0';
      });
    },
  };
}
