import { useEffect, useRef } from 'react';
import { whenOpen } from './boot';

// The drone flies as the page opens and the parts fall as soon as it has gone. After that the drone
// returns 10 seconds after each shower starts, and the parts fall 7 seconds after each flight ends.
const DRONE_GAP = 10000;
const RAIN_GAP = 7000;
const FLIGHT = 6800;

type Ctx = CanvasRenderingContext2D;
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string };
type Part = { kind: Kind; at: number; x: number; y: number; vx: number; vy: number; a: number; va: number; z: number; u: number; hue: string; bands: string[]; landed: number };
type Kind = keyof typeof DRAW;

const GOLD = '#ffc65c';
const BANDS = ['#7a4a1d', '#d6312b', '#f08a24', '#f2d33c', '#2f9e4f', '#2f6bd6', '#8a4fd0', '#15171c'];
const LEDS = ['#ff4d4d', '#4dff88', '#5aa8ff', '#ffd24d'];
const BOARDS = ['#1f7a3a', '#0f4fbf', '#1a1c21'];
const KINDS: Kind[] = [
  'resistor', 'resistor', 'resistor', 'cap', 'cap', 'ceramic', 'ceramic', 'led', 'led', 'led', 'ic', 'ic', 'transistor', 'transistor', 'motor', 'servo', 'pcb', 'pcb',
  'diode', 'diode', 'crystal', 'button', 'pot', 'regulator', 'buzzer', 'sonar', 'header', 'coil', 'mcu',
];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function metal(ctx: Ctx, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#f1f4f8');
  g.addColorStop(0.5, '#8d96a6');
  g.addColorStop(1, '#d4d9e2');
  return g;
}

function legs(ctx: Ctx, xs: number[], y0: number, y1: number) {
  ctx.strokeStyle = '#b9c0cc';
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  for (const x of xs) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
  ctx.stroke();
}

function dome(ctx: Ctx, r: number, bottom: number) {
  ctx.beginPath();
  ctx.moveTo(-r, bottom);
  ctx.lineTo(-r, -0.1);
  ctx.arc(0, -0.1, r, Math.PI, 0);
  ctx.lineTo(r, bottom);
  ctx.closePath();
}

/** Every part is drawn about one unit across, centred on 0,0 */
const DRAW = {
  resistor(ctx: Ctx, p: Part) {
    ctx.strokeStyle = '#b9c0cc';
    ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(-1.1, 0); ctx.lineTo(1.1, 0); ctx.stroke();
    ctx.fillStyle = '#e2c58f';
    ctx.beginPath(); ctx.roundRect(-0.55, -0.19, 1.1, 0.38, 0.17); ctx.fill();
    [-0.34, -0.16, 0.02].forEach((x, i) => { ctx.fillStyle = p.bands[i]; ctx.fillRect(x, -0.19, 0.08, 0.38); });
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(0.32, -0.19, 0.08, 0.38);
  },
  cap(ctx: Ctx) {
    legs(ctx, [-0.13, 0.13], 0.4, 0.95);
    const g = ctx.createLinearGradient(-0.3, 0, 0.3, 0);
    g.addColorStop(0, '#102a66'); g.addColorStop(0.45, '#2f6bd6'); g.addColorStop(1, '#0d2154');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(-0.3, -0.5, 0.6, 0.95, 0.08); ctx.fill();
    ctx.fillStyle = 'rgba(195,211,245,0.75)';
    ctx.fillRect(0.12, -0.42, 0.09, 0.82);
    ctx.fillStyle = metal(ctx, -0.3, 0, 0.3, 0);
    ctx.beginPath(); ctx.roundRect(-0.3, -0.5, 0.6, 0.1, 0.05); ctx.fill();
  },
  ceramic(ctx: Ctx) {
    legs(ctx, [-0.1, 0.1], 0.2, 0.85);
    ctx.fillStyle = '#e0892c';
    ctx.beginPath(); ctx.arc(0, 0, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-0.1, -0.1, 0.08, 0, Math.PI * 2); ctx.fill();
  },
  led(ctx: Ctx, p: Part) {
    legs(ctx, [-0.12], 0.3, 0.95);
    legs(ctx, [0.12], 0.3, 0.78);
    ctx.fillStyle = p.hue;
    ctx.fillRect(-0.3, 0.2, 0.6, 0.12);
    ctx.save();
    ctx.shadowColor = p.hue;
    ctx.shadowBlur = 14;
    ctx.globalAlpha *= 0.88;
    dome(ctx, 0.25, 0.22);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-0.15, -0.2, 0.06, 0.3);
  },
  ic(ctx: Ctx) {
    ctx.fillStyle = metal(ctx, 0, -0.45, 0, 0.45);
    for (let i = 0; i < 4; i++) {
      const x = -0.33 + i * 0.22;
      ctx.fillRect(x - 0.05, -0.44, 0.1, 0.16);
      ctx.fillRect(x - 0.05, 0.28, 0.1, 0.16);
    }
    ctx.fillStyle = '#16181d';
    ctx.beginPath(); ctx.roundRect(-0.5, -0.3, 1, 0.6, 0.05); ctx.fill();
    ctx.fillStyle = '#2b2f37';
    ctx.beginPath(); ctx.arc(-0.5, 0, 0.08, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-0.33, -0.16, 0.04, 0, Math.PI * 2); ctx.fill();
  },
  transistor(ctx: Ctx) {
    legs(ctx, [-0.14, 0, 0.14], 0.15, 0.85);
    ctx.fillStyle = '#1a1c21';
    dome(ctx, 0.26, 0.2);
    ctx.fill();
    ctx.fillStyle = '#3a3f49';
    ctx.fillRect(-0.26, 0.12, 0.52, 0.08);
  },
  motor(ctx: Ctx) {
    ctx.fillStyle = metal(ctx, 0, -0.06, 0, 0.06);
    ctx.fillRect(0.5, -0.05, 0.38, 0.1);
    ctx.fillStyle = metal(ctx, 0, -0.34, 0, 0.34);
    ctx.beginPath(); ctx.roundRect(-0.55, -0.34, 1.1, 0.68, 0.22); ctx.fill();
    ctx.fillStyle = '#c9a227';
    ctx.beginPath(); ctx.roundRect(-0.6, -0.3, 0.16, 0.6, 0.05); ctx.fill();
    ctx.fillStyle = 'rgba(21,70,160,0.85)';
    ctx.fillRect(-0.12, -0.34, 0.32, 0.68);
    ctx.fillStyle = GOLD;
    ctx.fillRect(-0.75, -0.2, 0.17, 0.07);
    ctx.fillRect(-0.75, 0.13, 0.17, 0.07);
  },
  servo(ctx: Ctx) {
    ctx.lineWidth = 0.05;
    ['#7a4a1d', '#d6312b', '#f08a24'].forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.moveTo(-0.55, 0.05 + i * 0.06);
      ctx.bezierCurveTo(-0.85, 0.1 + i * 0.06, -0.8, 0.5, -1.1, 0.55 + i * 0.06);
      ctx.stroke();
    });
    ctx.fillStyle = '#1f4fa8';
    ctx.beginPath(); ctx.roundRect(-0.75, -0.08, 1.5, 0.16, 0.05); ctx.fill();
    const g = ctx.createLinearGradient(0, -0.3, 0, 0.3);
    g.addColorStop(0, '#4f86ec'); g.addColorStop(1, '#1d4cae');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(-0.55, -0.3, 1.1, 0.6, 0.06); ctx.fill();
    ctx.fillStyle = '#eef1f6';
    ctx.beginPath(); ctx.roundRect(0.24, -0.62, 0.12, 0.62, 0.06); ctx.fill();
    ctx.beginPath(); ctx.arc(0.3, 0, 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath(); ctx.arc(0.3, 0, 0.05, 0, Math.PI * 2); ctx.fill();
  },
  pcb(ctx: Ctx, p: Part) {
    ctx.fillStyle = p.hue;
    ctx.beginPath(); ctx.roundRect(-0.6, -0.8, 1.2, 1.6, 0.06); ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.moveTo(-0.4, -0.55); ctx.lineTo(-0.4, -0.1); ctx.lineTo(-0.15, 0.15); ctx.lineTo(-0.15, 0.6);
    ctx.moveTo(0.4, 0.55); ctx.lineTo(0.4, 0.05); ctx.lineTo(0.18, -0.17);
    ctx.moveTo(-0.25, -0.55); ctx.lineTo(0.3, -0.55);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    for (const [x, y] of [[-0.4, -0.55], [-0.15, 0.6], [0.4, 0.55], [0.3, -0.55], [-0.25, -0.55]]) {
      ctx.beginPath(); ctx.arc(x, y, 0.07, 0, Math.PI * 2); ctx.fill();
    }
    for (const [x, y] of [[-0.48, -0.68], [0.48, -0.68], [-0.48, 0.68], [0.48, 0.68]]) {
      ctx.fillStyle = '#c9a227';
      ctx.beginPath(); ctx.arc(x, y, 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#05112e';
      ctx.beginPath(); ctx.arc(x, y, 0.035, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#111317';
    ctx.fillRect(0.02, -0.32, 0.32, 0.32);
  },
  diode(ctx: Ctx) {
    ctx.strokeStyle = '#b9c0cc';
    ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(1, 0); ctx.stroke();
    ctx.fillStyle = '#16181d';
    ctx.beginPath(); ctx.roundRect(-0.42, -0.17, 0.84, 0.34, 0.08); ctx.fill();
    ctx.fillStyle = '#d4d9e2';
    ctx.fillRect(0.22, -0.17, 0.1, 0.34);
  },
  crystal(ctx: Ctx) {
    legs(ctx, [-0.18, 0.18], 0.2, 0.85);
    ctx.fillStyle = metal(ctx, 0, -0.3, 0, 0.3);
    ctx.beginPath(); ctx.roundRect(-0.5, -0.24, 1, 0.48, 0.24); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 0.03;
    ctx.beginPath(); ctx.roundRect(-0.42, -0.17, 0.84, 0.34, 0.17); ctx.stroke();
  },
  button(ctx: Ctx) {
    ctx.fillStyle = metal(ctx, 0, -0.5, 0, 0.5);
    for (const [x, y] of [[-0.42, -0.3], [0.32, -0.3], [-0.42, 0.24], [0.32, 0.24]]) ctx.fillRect(x, y, 0.1, 0.06);
    ctx.fillStyle = '#2b2f37';
    ctx.beginPath(); ctx.roundRect(-0.34, -0.34, 0.68, 0.68, 0.05); ctx.fill();
    ctx.fillStyle = '#15171c';
    ctx.beginPath(); ctx.arc(0, 0, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c3d3f5';
    for (const [x, y] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) { ctx.beginPath(); ctx.arc(x, y, 0.04, 0, Math.PI * 2); ctx.fill(); }
  },
  pot(ctx: Ctx) {
    legs(ctx, [-0.2, 0, 0.2], 0.3, 0.75);
    ctx.fillStyle = '#2f6bd6';
    ctx.beginPath(); ctx.roundRect(-0.35, -0.35, 0.7, 0.7, 0.06); ctx.fill();
    ctx.fillStyle = '#eef1f6';
    ctx.beginPath(); ctx.arc(0, 0, 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8d96a6';
    ctx.fillRect(-0.03, -0.18, 0.06, 0.36);
    ctx.fillRect(-0.18, -0.03, 0.36, 0.06);
  },
  regulator(ctx: Ctx) {
    legs(ctx, [-0.2, 0, 0.2], 0.3, 0.95);
    ctx.fillStyle = metal(ctx, -0.35, 0, 0.35, 0);
    ctx.beginPath(); ctx.roundRect(-0.35, -0.75, 0.7, 0.5, 0.04); ctx.fill();
    ctx.fillStyle = '#05112e';
    ctx.beginPath(); ctx.arc(0, -0.55, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16181d';
    ctx.fillRect(-0.35, -0.3, 0.7, 0.62);
    ctx.fillStyle = '#9aa3b2';
    ctx.fillRect(-0.22, -0.12, 0.44, 0.04);
    ctx.fillRect(-0.22, 0, 0.3, 0.04);
  },
  buzzer(ctx: Ctx) {
    legs(ctx, [-0.12, 0.12], 0.3, 0.8);
    ctx.fillStyle = '#16181d';
    ctx.beginPath(); ctx.arc(0, 0, 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a3f49';
    ctx.lineWidth = 0.05;
    ctx.beginPath(); ctx.arc(0, 0, 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#05070a';
    ctx.beginPath(); ctx.arc(0, 0, 0.08, 0, Math.PI * 2); ctx.fill();
  },
  sonar(ctx: Ctx) {
    ctx.fillStyle = '#0f4fbf';
    ctx.beginPath(); ctx.roundRect(-0.9, -0.42, 1.8, 0.84, 0.05); ctx.fill();
    ctx.fillStyle = GOLD;
    for (let i = 0; i < 4; i++) ctx.fillRect(-0.2 + i * 0.12, 0.3, 0.06, 0.28);
    for (const x of [-0.48, 0.48]) {
      ctx.fillStyle = metal(ctx, x - 0.35, -0.35, x + 0.35, 0.35);
      ctx.beginPath(); ctx.arc(x, -0.02, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b2f37';
      ctx.beginPath(); ctx.arc(x, -0.02, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a606b';
      ctx.lineWidth = 0.025;
      ctx.beginPath();
      for (let k = -0.18; k <= 0.18; k += 0.09) { ctx.moveTo(x + k, -0.22); ctx.lineTo(x + k, 0.18); }
      ctx.stroke();
    }
  },
  header(ctx: Ctx) {
    ctx.fillStyle = GOLD;
    for (let i = 0; i < 6; i++) ctx.fillRect(-0.62 + i * 0.24 + 0.08, -0.42, 0.06, 0.84);
    ctx.fillStyle = '#15171c';
    ctx.fillRect(-0.72, -0.12, 1.44, 0.24);
  },
  coil(ctx: Ctx) {
    ctx.strokeStyle = '#c9772e';
    ctx.lineWidth = 0.16;
    ctx.beginPath(); ctx.arc(0, 0, 0.38, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f0a35a';
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.moveTo(Math.cos(a) * 0.28, Math.sin(a) * 0.28);
      ctx.lineTo(Math.cos(a) * 0.48, Math.sin(a) * 0.48);
    }
    ctx.stroke();
    legs(ctx, [-0.1, 0.1], 0.45, 0.9);
  },
  mcu(ctx: Ctx) {
    ctx.fillStyle = metal(ctx, -0.5, -0.5, 0.5, 0.5);
    for (let i = 0; i < 6; i++) {
      const k = -0.3 + i * 0.12;
      ctx.fillRect(k - 0.025, -0.52, 0.05, 0.12);
      ctx.fillRect(k - 0.025, 0.4, 0.05, 0.12);
      ctx.fillRect(-0.52, k - 0.025, 0.12, 0.05);
      ctx.fillRect(0.4, k - 0.025, 0.12, 0.05);
    }
    ctx.fillStyle = '#16181d';
    ctx.beginPath(); ctx.roundRect(-0.4, -0.4, 0.8, 0.8, 0.04); ctx.fill();
    ctx.fillStyle = '#2b2f37';
    ctx.beginPath(); ctx.arc(-0.26, -0.26, 0.05, 0, Math.PI * 2); ctx.fill();
  },
};

const SIZE: Record<Kind, number> = { resistor: 0.9, cap: 0.85, ceramic: 0.75, led: 0.8, ic: 0.95, transistor: 0.75, motor: 1.1, servo: 1.2, pcb: 1.25,
  diode: 0.85, crystal: 0.75, button: 0.75, pot: 0.8, regulator: 0.85, buzzer: 0.8, sonar: 1.3, header: 0.9, coil: 0.85, mcu: 1 };

/** The drone, seen from above with its nose at -y, about 100 units across */
function quad(ctx: Ctx, time: number, ghost: boolean) {
  if (!ghost) {
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 70);
    halo.addColorStop(0, 'rgba(255,198,92,0.32)');
    halo.addColorStop(1, 'rgba(255,198,92,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, 70, 0, Math.PI * 2); ctx.fill();
    // Headlight cone thrown ahead of the nose
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createLinearGradient(0, -14, 0, -170);
    beam.addColorStop(0, 'rgba(255,236,190,0.4)');
    beam.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(-4, -16); ctx.lineTo(-48, -170); ctx.lineTo(48, -170); ctx.lineTo(4, -16); ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = '#e9a53a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, -28); ctx.lineTo(28, 28);
  ctx.moveTo(28, -28); ctx.lineTo(-28, 28);
  ctx.stroke();
  [[-28, -28, 1], [28, -28, -1], [-28, 28, -1], [28, 28, 1]].forEach(([x, y, dir]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(195,211,245,0.13)';
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    if (!ghost) {
      // Three blurred copies of the blade read as a spinning prop
      for (let k = 0; k < 3; k++) {
        ctx.save();
        ctx.rotate(dir * time * 0.06 - k * 0.35 * dir);
        ctx.fillStyle = `rgba(243,246,251,${0.75 - k * 0.25})`;
        ctx.beginPath(); ctx.ellipse(0, 0, 17, 2.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.fillStyle = '#1b1e25';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  });
  const body = ctx.createLinearGradient(-12, -15, 12, 15);
  body.addColorStop(0, '#323845');
  body.addColorStop(1, '#0d0f13');
  ctx.fillStyle = body;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(-12, -16, 24, 32, 7); ctx.fill(); ctx.stroke();
  if (ghost) return;
  ctx.fillStyle = '#0b2f80';
  ctx.fillRect(-5, -6, 10, 10);
  ctx.strokeRect(-5, -6, 10, 10);
  ctx.fillStyle = '#07090d';
  ctx.strokeStyle = '#c3d3f5';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, -16, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-1, -17, 1, 0, Math.PI * 2); ctx.fill();
  const blink = Math.floor(time / 500) % 2;
  const strobe = time % 1300 < 70;
  ctx.save();
  ctx.shadowBlur = 12;
  for (const [x, c, on] of [[-8, '#ff4d4d', blink], [8, '#4dff88', 1 - blink]] as const) {
    ctx.shadowColor = c;
    ctx.fillStyle = c;
    ctx.globalAlpha = on ? 1 : 0.25;
    ctx.beginPath(); ctx.arc(x, 12, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  if (strobe) {
    ctx.globalAlpha = 1;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 30;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 8, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

let [hush, back] = [0, 0];
const quiet = () => document.hidden || performance.now() < hush;
/** Sets either one off by hand, or keeps both away for a while */
export const show = { drone: () => {}, parts: () => {}, quiet: (_ms: number) => {} };

/** A drone swoops across the page, then a shower of electronic parts falls from above */
export function Flyby() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let w = 0, h = 0, dpr = 1;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; h = innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
    };
    size();
    addEventListener('resize', size);

    let flight = 0;
    let trail: { x: number; y: number; r: number; s: number; sq: number }[] = [];
    let sparks: Spark[] = [];
    let parts: Part[] = [];
    let raf = 0, last = 0, timer = 0;

    // The pointer knocks falling parts aside
    const hand = { x: -999, y: -999 };
    const move = (e: PointerEvent) => { hand.x = e.clientX; hand.y = e.clientY; };
    const leave = () => { hand.x = hand.y = -999; };
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);

    // An S-curve: up off the bottom left, a dip toward the viewer, then away to the top right
    const at = (t: number) => {
      const P = [[-0.12 * w, 1.12 * h], [0.18 * w, 0.3 * h], [0.62 * w, 0.98 * h], [1.14 * w, -0.14 * h]];
      const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return [k.reduce((s, c, i) => s + c * P[i][0], 0), k.reduce((s, c, i) => s + c * P[i][1], 0)];
    };

    const burst = (x: number, y: number, n: number, speed: number, c = GOLD) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = rand(0.3, 1) * speed;
        const max = rand(0.35, 0.8);
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, r: rand(0.8, 2.2), c });
      }
    };

    const drawDrone = (now: number) => {
      // A frame's own time can lie just before the launch
      const raw = Math.max(0, now - flight) / FLIGHT;
      if (raw >= 1) { flight = 0; trail = []; gone(); return; }
      const t = 0.5 * raw + 0.25 * (1 - Math.cos(Math.PI * raw));
      const [x, y] = at(t);
      const [nx, ny] = at(Math.min(1, t + 0.01));
      const heading = Math.atan2(ny - y, nx - x);
      const prev = trail[trail.length - 1];
      const turn = prev ? Math.atan2(Math.sin(heading + Math.PI / 2 - prev.r), Math.cos(heading + Math.PI / 2 - prev.r)) : 0;
      const near = Math.pow(Math.sin(Math.PI * t), 1.6);
      const s = (Math.min(Math.max(w * 0.075, 64), 110) / 100) * (0.6 + 1.1 * near);
      // Rolling into a turn shows as the drone narrowing side to side
      const sq = 1 - Math.min(0.4, Math.abs(turn) * 9);
      trail.push({ x, y, r: heading + Math.PI / 2, s, sq });
      if (trail.length > 16) trail.shift();

      // Shadow on the page, further away the closer the drone comes to the viewer
      const lift = 20 + near * 70;
      const sh = ctx.createRadialGradient(x + lift * 0.6, y + lift, 0, x + lift * 0.6, y + lift, 55 * s);
      sh.addColorStop(0, `rgba(1,6,22,${0.4 - near * 0.2})`);
      sh.addColorStop(1, 'rgba(1,6,22,0)');
      ctx.fillStyle = sh;
      ctx.beginPath(); ctx.arc(x + lift * 0.6, y + lift, 55 * s, 0, Math.PI * 2); ctx.fill();

      trail.forEach((g, i) => {
        if (i % 3 || i === trail.length - 1) return;
        ctx.save();
        ctx.globalAlpha = 0.05 + (i / trail.length) * 0.12;
        ctx.translate(g.x, g.y); ctx.rotate(g.r); ctx.scale(g.s * g.sq, g.s);
        quad(ctx, now, true);
        ctx.restore();
      });

      const fade = Math.min(1, raw * 8, (1 - raw) * 8);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(x, y); ctx.rotate(heading + Math.PI / 2); ctx.scale(s * sq, s);
      quad(ctx, now, false);
      ctx.restore();

      // Gold exhaust sparks thrown off the tail
      const bx = x - Math.cos(heading) * 26 * s, by = y - Math.sin(heading) * 26 * s;
      for (let i = 0; i < 3; i++) {
        const max = rand(0.4, 0.9);
        sparks.push({ x: bx + rand(-8, 8) * s, y: by + rand(-8, 8) * s, vx: -Math.cos(heading) * rand(40, 140) + rand(-30, 30), vy: -Math.sin(heading) * rand(40, 140) + rand(-30, 30), life: max, max, r: rand(0.8, 2.4) * Math.max(1, s * 0.8), c: Math.random() < 0.25 ? '#ffffff' : GOLD });
      }

      // An anamorphic lens streak as it passes closest to the viewer
      if (near > 0.55) {
        const k = ((near - 0.55) / 0.45) * fade;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const streak = ctx.createLinearGradient(x - w * 0.45, 0, x + w * 0.45, 0);
        streak.addColorStop(0, 'rgba(120,170,255,0)');
        streak.addColorStop(0.5, `rgba(200,225,255,${0.55 * k})`);
        streak.addColorStop(1, 'rgba(120,170,255,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(x - w * 0.45, y - 1.5, w * 0.9, 3);
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 90 * s);
        glow.addColorStop(0, `rgba(255,230,170,${0.35 * k})`);
        glow.addColorStop(1, 'rgba(255,230,170,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, y, 90 * s, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    };

    const drawParts = (now: number, dt: number) => {
      parts = parts.filter((p) => !p.landed || now - p.landed < 2600);
      for (const p of parts) {
        if (now < p.at) continue;
        const floor = h - p.u * 0.55;
        p.vy += 1500 * p.z * dt;
        const dx = p.x - hand.x, dy = p.y - hand.y, far = Math.hypot(dx, dy);
        if (far < 120) {
          const push = (1 - far / 120) * 9000 * dt;
          p.vx += (dx / (far + 1)) * push; p.vy += (dy / (far + 1)) * push; p.va += (dx > 0 ? 1 : -1) * push * 0.02;
        }
        p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        if (p.y > floor) {
          p.y = floor;
          if (p.vy > 220) {
            if (p.z > 0.9) burst(p.x, floor + p.u * 0.4, 5, 160 * p.z);
            p.vy = -p.vy * 0.33; p.va = -p.va * 0.5 + rand(-2, 2);
          } else { p.vy = 0; }
          p.vx *= 0.75; p.va *= 0.8;
          p.landed ||= now;
        }
        const out = p.landed ? Math.max(0, 1 - (now - p.landed - 1800) / 800) : 1;
        ctx.save();
        ctx.globalAlpha = (p.z < 0.8 ? 0.55 : 1) * Math.min(1, out);
        ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(p.u, p.u);
        if (p.z > 1) { ctx.shadowColor = 'rgba(1,6,22,0.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 6; }
        DRAW[p.kind](ctx, p);
        ctx.restore();
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawParts(now, dt);
      if (flight) drawDrone(now);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      sparks = sparks.filter((p) => (p.life -= dt) > 0);
      for (const p of sparks) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt;
        ctx.globalAlpha = p.life / p.max;
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      if (flight || parts.length || sparks.length) raf = requestAnimationFrame(frame);
      else { raf = 0; ctx.clearRect(0, 0, w, h); }
    };
    const run = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    let alive = true, first = true;
    const later = (go: () => void, ms: number) => { clearTimeout(timer); timer = window.setTimeout(go, ms); };
    const launchDrone = () => {
      if (!alive) return;
      if (quiet()) return later(launchDrone, DRONE_GAP);
      clearTimeout(timer);
      flight = performance.now();
      trail = [];
      run();
    };
    const gone = () => {
      later(launchRain, first ? 0 : RAIN_GAP);
      first = false;
    };
    const launchRain = () => {
      later(launchDrone, DRONE_GAP);
      if (quiet()) return;
      const now = performance.now();
      const unit = Math.min(Math.max(w / 46, 20), 34);
      const n = Math.round(Math.min(Math.max(w / 11, 50), 130));
      for (let i = 0; i < n; i++) {
        const kind = pick(KINDS);
        const z = rand(0.55, 1.3);
        parts.push({
          kind, at: now + rand(0, 3000), z, u: unit * z * SIZE[kind],
          x: rand(0.03, 0.97) * w, y: -rand(60, 160), vx: rand(-40, 40), vy: rand(60, 200),
          a: rand(0, Math.PI * 2), va: rand(-3.5, 3.5),
          hue: kind === 'pcb' ? pick(BOARDS) : pick(LEDS), bands: [pick(BANDS), pick(BANDS), pick(BANDS)], landed: 0,
        });
      }
      // Nearer parts are drawn last so they sit in front
      parts.sort((a, b) => a.z - b.z);
      run();
    };
    show.quiet = (ms) => {
      hush = performance.now() + ms;
      clearTimeout(back);
      cv.style.opacity = ms ? '0' : '1';
      back = window.setTimeout(() => (cv.style.opacity = '1'), ms);
    };
    show.drone = () => { if (!flight) launchDrone(); };
    show.parts = () => { if (parts.length < 200) launchRain(); };
    // Wait for the loading screen to fade so the first flight is seen
    whenOpen(() => later(launchDrone, 500));
    return () => { alive = false; clearTimeout(timer); cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); };
  }, []);
  return <canvas ref={ref} className="flyby" aria-hidden="true" />;
}
