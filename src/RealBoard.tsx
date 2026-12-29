import { useEffect, useRef } from 'react';

const PHOTO = '/arduino-board.webp';
const RATIO = 1424 / 1248;
const POUR = 1.3, MELT = 0.45, DRAIN = 1.4;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
type Sheet = HTMLCanvasElement;
type Drop = { x: number; y: number; v: number; r: number };

const paper = (w: number, h: number): Sheet => Object.assign(document.createElement('canvas'), { width: w, height: h });
const pen = (c: Sheet) => c.getContext('2d')!;

/** The same picture cast in gold: light and shade stay, every color goes */
function gild(from: Sheet) {
  const out = paper(from.width, from.height);
  const q = out.getContext('2d', { willReadFrequently: true })!;
  q.drawImage(from, 0, 0);
  const img = q.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  const ramp = [[74, 38, 6], [190, 118, 24], [255, 198, 92], [255, 244, 208]];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const l = Math.min(0.999, ((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255) ** 0.62) * 3;
    const [a, b, k] = [ramp[Math.floor(l)], ramp[Math.floor(l) + 1], l % 1];
    for (let j = 0; j < 3; j++) d[i + j] = a[j] + (b[j] - a[j]) * k;
  }
  q.putImageData(img, 0, 0);
  return out;
}

/** The board as it really is. Liquid gold runs down over the model, and what is under it when it has run off is the photo. */
export function RealBoard({ on, model }: { on: boolean; model: () => Sheet | null | undefined }) {
  const canvas = useRef<Sheet>(null);
  const frame = useRef<HTMLDivElement>(null);
  const go = useRef<(on: boolean) => void>(() => {});

  useEffect(() => {
    const c = canvas.current!, f = frame.current!, stage = c.parentElement!;
    const photo = new Image();
    let [raf, shown, want, busy] = [0, false, false, false];
    /** Where the photo lies in the stage */
    const box = () => {
      const [w, h] = [stage.clientWidth, stage.clientHeight];
      const wide = Math.min(w * 0.94, h * 0.86 * RATIO);
      return { x: (w - wide) / 2, y: (h - wide / RATIO) / 2 + h * 0.03, w: wide, h: wide / RATIO };
    };
    const fit = () => {
      const b = box();
      Object.assign(f.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    };
    const size = new ResizeObserver(fit);
    size.observe(stage);

    const settle = (real: boolean) => {
      shown = real;
      busy = false;
      c.style.opacity = '0';
      f.toggleAttribute('data-on', real);
      model()!.style.opacity = real ? '0' : '';
      if (want !== shown) void run();
    };
    const run = async () => {
      const to3d = !want;
      busy = true;
      photo.src ||= PHOTO;
      await photo.decode().catch(() => {});
      const live = model();
      if (!live || !live.width) { busy = false; return; }
      if (still) return settle(!to3d);
      const k = Math.min(1.5, devicePixelRatio || 1);
      const [w, h] = [Math.round(stage.clientWidth * k), Math.round(stage.clientHeight * k)];
      c.width = w;
      c.height = h;
      const picture = () => { const s = paper(w, h), b = box(); pen(s).drawImage(photo, b.x * k, b.y * k, b.w * k, b.h * k); return s; };
      const scene = () => { const s = paper(w, h); pen(s).drawImage(live, 0, 0, w, h); return s; };
      // All the casting is done before the pour, a little per frame, so nothing stutters once it runs
      const breath = () => new Promise((next) => requestAnimationFrame(next));
      let to = picture();
      await breath();
      let toGold = to3d ? null : gild(to);
      await breath();
      const from = to3d ? to : scene();
      const fromGold = gild(from);
      await breath();
      const q = pen(c), layer = paper(w, h), g = pen(layer);

      // Every strand of gold has its own pace, and a few run far ahead
      const n = Math.max(12, Math.round(w / k / 24));
      const strands = () => Array.from({ length: n + 1 }, () => { const r = Math.random(); return { pace: 0.64 + r * 0.3, long: r ** 5 * h * 0.3 }; });
      let run1 = strands(), drained = strands();
      const edge = (path: CanvasRenderingContext2D, list: typeof run1, t: number) => {
        const s = t * t * 0.75 + t * 0.25;
        const y = list.map((v) => -h * 0.1 + h * 1.9 * s * v.pace + v.long * Math.sin(Math.min(1, t * 1.15) * Math.PI));
        path.moveTo(0, y[0]);
        for (let i = 0; i < n; i++) {
          const [a, b] = [(i / n) * w, ((i + 1) / n) * w], mid = (a + b) / 2;
          path.bezierCurveTo(mid, y[i], mid, y[i + 1], b, y[i + 1]);
        }
      };
      /** Gold above or below the running edge, with a bright rim where it is thickest */
      const pour = (gold: Sheet, list: typeof run1, t: number, below: boolean) => {
        g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, w, h);
        g.save();
        g.beginPath();
        edge(g, list, t);
        g.lineTo(w, below ? h : -9); g.lineTo(0, below ? h : -9);
        g.closePath();
        g.clip();
        g.drawImage(gold, 0, 0);
        g.restore();
        g.globalCompositeOperation = 'source-atop';
        for (const [wide, color] of [[26, 'rgba(120,62,6,.45)'], [13, 'rgba(255,190,70,.9)'], [4, '#fffbe6']] as const) {
          g.beginPath();
          edge(g, list, t);
          g.lineWidth = wide * k;
          g.strokeStyle = color;
          g.stroke();
        }
        q.drawImage(layer, 0, 0);
      };

      // Where the board ends, seen from above: from there it drips
      const lip = (s: Sheet) => {
        const d = pen(s).getImageData(0, 0, w, h).data;
        return Array.from({ length: 15 }, (_, i) => {
          const x = Math.round(((i + 1) / 16) * w);
          for (let y = h - 1; y > 0; y -= 2) if (d[(y * w + x) * 4 + 3] > 200) return { x, y };
          return null;
        }).filter((v) => v !== null);
      };
      const lips = lip(fromGold);
      await breath();
      let drops: Drop[] = [];
      let last = performance.now(), t = 0;
      f.removeAttribute('data-on');
      live.style.opacity = '0';
      c.style.opacity = '1';
      const paint = (now: number) => {
        const dt = Math.min(0.04, (now - last) / 1000);
        last = now;
        t += dt;
        q.globalAlpha = 1;
        q.clearRect(0, 0, w, h);
        if (t < POUR) {
          q.drawImage(from, 0, 0);
          pour(fromGold, run1, t / POUR, false);
        } else if (t < POUR + MELT) {
          if (!toGold) { to = scene(); toGold = gild(to); }
          const m = (t - POUR) / MELT, e = m * m * (3 - 2 * m);
          q.globalAlpha = 1 - e ** 2;
          q.drawImage(fromGold, 0, 0);
          q.globalAlpha = 1 - (1 - e) ** 2;
          q.drawImage(toGold, 0, 0);
          q.globalAlpha = 1;
          // A wave of light goes over the metal while it changes shape
          q.save();
          q.globalCompositeOperation = 'source-atop';
          const x = (m * 1.6 - 0.3) * w, s = q.createLinearGradient(x - w * 0.2, 0, x + w * 0.2, h * 0.25);
          s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.5, 'rgba(255,253,235,.85)'); s.addColorStop(1, 'rgba(255,255,255,0)');
          q.fillStyle = s;
          q.fillRect(0, 0, w, h);
          q.restore();
        } else {
          if (to3d) q.drawImage(live, 0, 0, w, h);
          else q.drawImage(to, 0, 0);
          // The model keeps moving, so only the gold that is left is drawn over it
          pour(toGold!, drained, Math.min(1, (t - POUR - MELT) / DRAIN), true);
        }
        if (t > POUR * 0.55 && t < POUR + MELT + DRAIN * 0.8 && Math.random() < dt * 26 && lips.length) {
          const l = lips[Math.floor(Math.random() * lips.length)];
          drops.push({ x: l.x, y: l.y, v: 0, r: (2 + Math.random() * 4.5) * k });
        }
        drops = drops.filter((d) => d.y < h + 60);
        for (const d of drops) {
          d.v += 1500 * k * dt;
          d.y += d.v * dt;
          const tail = Math.min(5, 1.2 + d.v / (260 * k));
          const s = q.createLinearGradient(d.x - d.r, 0, d.x + d.r, 0);
          s.addColorStop(0, '#fff1c4'); s.addColorStop(0.45, '#ffc65c'); s.addColorStop(1, '#a8650f');
          q.fillStyle = s;
          q.beginPath();
          q.arc(d.x, d.y, d.r, 0, Math.PI);
          q.quadraticCurveTo(d.x - d.r * 0.7, d.y - d.r * tail * 0.5, d.x, d.y - d.r * tail);
          q.quadraticCurveTo(d.x + d.r * 0.7, d.y - d.r * tail * 0.5, d.x + d.r, d.y);
          q.fill();
        }
        if (t < POUR + MELT + DRAIN) raf = requestAnimationFrame(paint);
        else settle(!to3d);
      };
      raf = requestAnimationFrame(paint);
    };
    go.current = (v) => {
      want = v;
      if (!busy && want !== shown) void run();
    };

    // The photo leans toward the pointer, so it has depth like the model had
    const lean = (e: PointerEvent) => {
      const b = stage.getBoundingClientRect();
      f.style.setProperty('--x', (((e.clientX - b.left) / b.width) * 2 - 1).toFixed(3));
      f.style.setProperty('--y', (((e.clientY - b.top) / b.height) * 2 - 1).toFixed(3));
    };
    const rest = () => { f.style.setProperty('--x', '0'); f.style.setProperty('--y', '0'); };
    stage.addEventListener('pointermove', lean);
    stage.addEventListener('pointerleave', rest);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      stage.removeEventListener('pointermove', lean);
      stage.removeEventListener('pointerleave', rest);
    };
  }, []);
  useEffect(() => go.current(on), [on]);

  return (
    <>
      <canvas ref={canvas} className="pour" aria-hidden="true" />
      <div ref={frame} className="photo">
        <div>
          <img src={PHOTO} loading="lazy" alt={on ? 'The real board: black, with a green screw terminal, tall capacitors, red, green and blue lights and an ATmega328P-U in its socket' : ''} />
          <i />
        </div>
      </div>
    </>
  );
}
