import { useEffect, useRef } from 'react';
import { whenOpen } from './boot';

// Once, as the page opens: the drone flies over while the parts fall around it. After that only a few small
// black scouts dart through, each on its own way and back again after a short while.
const SCOUTS = 4;
const SCOUTS_PHONE = 3;
const SCOUT_GAP = [150, 900];
// They patrol the left and right side, this part of the width each. The middle, where people read, gets only this
// share of their time: one of them may cross it as long as they have been there less than that.
const SIDE = 0.2;
const MIDDLE = 0.2;
const FLIGHT = 6800;

type Ctx = CanvasRenderingContext2D;
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string };
type Part = { kind: Kind; at: number; x: number; y: number; vx: number; vy: number; a: number; va: number; z: number; u: number; hue: string; bands: string[]; landed: number };
type Scout = { side: number; x: number; y: number; vx: number; vy: number; r: number; size: number; path: { x: number; y: number; rest: number }[]; since: number; born: number; tail: number[][] };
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

/** The scout: small and black, seen by its rim of light and the red flash on its back. About 60 units across. */
function scoutBody(ctx: Ctx, time: number, flash: number) {
  if (flash > 0.05) {
    const g = ctx.createRadialGradient(0, 4, 0, 0, 4, 88);
    g.addColorStop(0, `rgba(255,56,48,${0.95 * flash})`);
    g.addColorStop(0.35, `rgba(255,30,30,${0.42 * flash})`);
    g.addColorStop(1, 'rgba(255,20,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 4, 88, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineCap = 'round';
  const arms = () => { ctx.beginPath(); ctx.moveTo(-17, -15); ctx.lineTo(17, 15); ctx.moveTo(17, -15); ctx.lineTo(-17, 15); ctx.stroke(); };
  ctx.strokeStyle = 'rgba(176,196,236,0.6)'; ctx.lineWidth = 6.4; arms();
  ctx.strokeStyle = '#07080b'; ctx.lineWidth = 4.6; arms();
  [[-17, -15], [17, -15], [-17, 15], [17, 15]].forEach(([x, y], i) => {
    ctx.fillStyle = 'rgba(200,214,245,0.13)';
    ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(x, y); ctx.rotate((i % 3 ? 1 : -1) * time * 0.07);
    ctx.fillStyle = 'rgba(225,233,250,0.42)';
    ctx.beginPath(); ctx.ellipse(0, 0, 11.5, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#07080b';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#0a0b0f';
  ctx.strokeStyle = 'rgba(176,196,236,0.75)';
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(8, -5); ctx.lineTo(6.5, 12); ctx.lineTo(-6.5, 12); ctx.lineTo(-8, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = flash > 0.05 ? '#ff2a2a' : '#4a0d10';
  ctx.beginPath(); ctx.arc(0, 4, 3, 0, Math.PI * 2); ctx.fill();
  if (flash <= 0.05) return;
  // The lamp itself; its glow lies behind the body, which stays black
  const lamp = ctx.createRadialGradient(0, 4, 0, 0, 4, 11);
  lamp.addColorStop(0, `rgba(255,225,215,${flash})`);
  lamp.addColorStop(0.3, `rgba(255,50,42,${0.9 * flash})`);
  lamp.addColorStop(1, 'rgba(255,20,20,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(0, 4, 11, 0, Math.PI * 2); ctx.fill();
}

let [hush, back] = [0, 0];
const quiet = () => document.hidden || performance.now() < hush;
/** Sets either one off by hand, or keeps both away for a while */
export const show = { drone: () => {}, parts: () => {}, quiet: (_ms: number) => {} };

/** A drone swoops across the page and a shower of electronic parts falls around it; after that small black scouts keep passing */
export function Flyby() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let w = 0, h = 0, dpr = 1;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 1.5);
      w = innerWidth; h = innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
    };
    size();
    addEventListener('resize', size);

    let flight = 0;
    let trail: { x: number; y: number; r: number; s: number; sq: number }[] = [];
    let sparks: Spark[] = [];
    let parts: Part[] = [];
    let scouts: Scout[] = [];
    let [inMiddle, inAll] = [0, 0];
    const waits = new Set<number>();
    const wait = (go: () => void, ms: number) => { const id = window.setTimeout(() => { waits.delete(id); go(); }, ms); waits.add(id); };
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

    /** In over an edge, past a few places, and out over another edge */
    const sendScout = () => {
      if (!alive) return;
      if (quiet()) return wait(sendScout, 1000);
      const now = performance.now();
      // The side with fewer of them gets the next one
      const lean = scouts.reduce((n, o) => n + o.side, 0);
      const side = inMiddle <= MIDDLE * inAll && !scouts.some((o) => !o.side) ? 0 : lean ? -Math.sign(lean) : Math.random() < 0.5 ? -1 : 1;
      const across = () => (side ? w / 2 + side * w * (0.5 - rand(0.1, 0.8) * SIDE) : rand(0.12, 0.88) * w);
      const edge = (n: number) => { const [a, b] = [across(), rand(0.1, 0.9) * h]; return [{ x: a, y: -90 }, { x: side < 0 ? -90 : w + 90, y: b }, { x: a, y: h + 90 }, { x: side > 0 ? w + 90 : -90, y: b }][n]; };
      const from = Math.floor(rand(0, 4));
      const path = Array.from({ length: Math.floor(rand(4, 8)) }, () => ({ x: across(), y: rand(0.12, 0.88) * h, rest: Math.random() < 0.3 ? rand(0.35, 0.8) : 0 }));
      path.push({ ...edge((from + 1 + Math.floor(rand(0, 3))) % 4), rest: 0 });
      const start = edge(from);
      scouts.push({ side, ...start, vx: 0, vy: 0, r: Math.atan2(path[0].y - start.y, path[0].x - start.x) + Math.PI / 2, size: Math.min(Math.max(w * 0.045, 38), 62) * rand(0.8, 1.15), path, since: now, born: now - rand(0, 1000), tail: [] });
      run();
    };

    const drawScout = (s: Scout, now: number, dt: number) => {
      const goal = s.path[0], out = s.path.length === 1;
      const dx = goal.x - s.x, dy = goal.y - s.y, far = Math.hypot(dx, dy) || 1;
      const top = Math.min(Math.max(Math.hypot(w, h) * 0.8, 620), 1400);
      // It brakes only for a place where it wants to look around
      const want = goal.rest ? Math.min(top, far * 5) : top;
      const grip = 1 - Math.exp(-(goal.rest ? 7 : 5) * dt);
      s.vx += ((dx / far) * want - s.vx) * grip; s.vy += ((dy / far) * want - s.vy) * grip;
      // Those with a side of their own are turned back before they reach the middle
      const past = s.side ? s.size - s.side * (s.x - (w / 2 + s.side * w * (0.5 - SIDE))) : 0;
      if (past > 0) s.vx += s.side * past * 60 * dt;
      // They keep out of each other's way
      for (const o of scouts) {
        const [ax, ay] = [s.x - o.x, s.y - o.y], near = Math.hypot(ax, ay), room = (s.size + o.size) * 1.5;
        if (o === s || near > room) continue;
        const push = (1 - near / room) * 5200 * dt;
        s.vx += (ax / (near + 1)) * push; s.vy += (ay / (near + 1)) * push;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (goal.rest && far < 24) { goal.rest -= dt; if (goal.rest <= 0) { s.path.shift(); s.since = now; } }
      else if (!out && ((!goal.rest && far < 170) || now - s.since > 2200)) { s.path.shift(); s.since = now; }
      if ((out && (s.x < -70 || s.x > w + 70 || s.y < -70 || s.y > h + 70)) || now - s.born > 16000) {
        scouts = scouts.filter((o) => o !== s);
        wait(sendScout, rand(SCOUT_GAP[0], SCOUT_GAP[1]));
        return;
      }
      if (s.x > 0 && s.x < w && s.y > 0 && s.y < h) {
        inAll += dt;
        if (s.x > w * SIDE && s.x < w * (1 - SIDE)) inMiddle += dt;
      }
      const speed = Math.hypot(s.vx, s.vy);
      let turn = 0;
      if (speed > 60) {
        const to = Math.atan2(s.vy, s.vx) + Math.PI / 2 - s.r;
        turn = Math.atan2(Math.sin(to), Math.cos(to));
        s.r += turn * (1 - Math.exp(-11 * dt));
      }
      // Two short flashes, then dark
      const beat = (now - s.born) % 1000;
      const flash = Math.max(0, 1 - beat / 210, beat > 260 ? 1 - (beat - 260) / 260 : 0);
      s.tail.push([s.x, s.y, 0.25 + flash * 0.75]);
      if (s.tail.length > 14) s.tail.shift();
      const k = s.size / 60;
      ctx.save();
      ctx.lineCap = 'round';
      s.tail.forEach(([x, y, lit], i) => {
        if (!i) return;
        const f = i / s.tail.length;
        ctx.strokeStyle = `rgba(255,45,45,${0.75 * f * f * lit * Math.min(1, speed / 500)})`;
        ctx.lineWidth = 5 * k * f;
        ctx.beginPath(); ctx.moveTo(s.tail[i - 1][0], s.tail[i - 1][1]); ctx.lineTo(x, y); ctx.stroke();
      });
      ctx.restore();
      ctx.save();
      ctx.translate(s.x, s.y); ctx.rotate(s.r); ctx.scale(k * (1 - Math.min(0.45, Math.abs(turn) * 0.6)), k);
      scoutBody(ctx, now, flash);
      ctx.restore();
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
      if (now < hush) {
        raf = requestAnimationFrame(frame);
        return;
      }
      drawParts(now, dt);
      if (flight) drawDrone(now);
      for (const s of scouts) drawScout(s, now, dt);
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
      if (flight || parts.length || sparks.length || scouts.length) raf = requestAnimationFrame(frame);
      else { raf = 0; ctx.clearRect(0, 0, w, h); }
    };
    const run = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    let alive = true, first = true, out = false;
    const later = (go: () => void, ms: number) => { clearTimeout(timer); timer = window.setTimeout(go, ms); };
    const launchDrone = () => {
      if (!alive) return;
      if (quiet()) return later(launchDrone, 1000);
      clearTimeout(timer);
      flight = performance.now();
      trail = [];
      if (first) launchRain();
      first = false;
      run();
    };
    const gone = () => {
      if (out) return;
      out = true;
      for (let i = 0; i < (w < 700 ? SCOUTS_PHONE : SCOUTS); i++) wait(sendScout, 700 + i * 450);
    };
    const launchRain = () => {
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
    return () => { alive = false; clearTimeout(timer); waits.forEach(clearTimeout); cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); };
  }, []);
  return <canvas ref={ref} className="flyby" aria-hidden="true" />;
}
