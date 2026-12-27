import { useEffect, useRef, useState } from 'react';
import { EDUCATION } from './data';

const WAVES = {
  sine: (x: number, t: number) => Math.sin(x * 9 + t * 3) * 0.6,
  square: (x: number, t: number) => Math.tanh(Math.sin(x * 15 + t * 4) * 9) * 0.62,
  radio: (x: number, t: number) => Math.sin(x * 74 + t * 9) * (0.42 + 0.36 * Math.sin(x * 9 + t * 2.4)) + Math.sin(x * 23 - t * 3) * 0.1,
};
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** His education as a signal that gets richer: a plain wave, then digital, then modulated */
export function Scope() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [now, setNow] = useState(2);
  const mix = useRef([0, 0, 1]);
  const goal = useRef(2);
  const held = useRef(false);
  goal.current = now;

  useEffect(() => {
    const c = ref.current!;
    const q = c.getContext('2d')!;
    let [raf, last, t, wait, seen] = [0, 0, 0, 0, false];
    const paint = (dt: number) => {
      t += dt;
      const { width: w, height: h } = c;
      const k = w / c.clientWidth;
      q.clearRect(0, 0, w, h);
      mix.current = mix.current.map((v, i) => v + ((i === goal.current ? 1 : 0) - v) * (1 - Math.exp(-7 * dt)));
      // One beam runs left to right; the screen keeps glowing for a while where it has been
      const beam = still ? 1 : (t * 0.62) % 1;
      const wave = (x: number) => {
        const u = x / w;
        const v = EDUCATION.reduce((s, e, i) => s + WAVES[e.wave](u * Math.min(1.6, w / k / 700) + 0.1, t) * mix.current[i], 0);
        return h / 2 - v * h * 0.55;
      };
      q.lineJoin = 'round';
      // The whole wave is one line; a mask then fades it by how long ago the beam passed
      q.beginPath();
      const n = Math.min(300, Math.round(w / k / 4));
      for (let i = 0; i <= n; i++) q.lineTo((i / n) * w, wave((i / n) * w));
      for (const [width, color] of [[8, 'rgba(255,190,80,.24)'], [2, '#ffe3a6']] as const) {
        q.lineWidth = width * k;
        q.strokeStyle = color;
        q.stroke();
      }
      if (!still) {
        const fade = q.createLinearGradient(0, 0, w, 0);
        const glow = (age: number) => `rgba(0,0,0,${(0.16 + 0.84 * (1 - age) ** 2.2).toFixed(3)})`;
        for (let i = 0; i <= 12; i++) fade.addColorStop((i / 12) * beam, glow(beam * (1 - i / 12)));
        for (let i = 0; i <= 12; i++) fade.addColorStop(beam + (i / 12) * (1 - beam), glow(1 - (i / 12) * (1 - beam)));
        q.globalCompositeOperation = 'destination-in';
        q.fillStyle = fade;
        q.fillRect(0, 0, w, h);
      }
      q.globalCompositeOperation = 'lighter';
      if (!still) {
        const [x, y] = [beam * w, wave(beam * w)];
        const g = q.createRadialGradient(x, y, 0, x, y, 20 * k);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.15, 'rgba(255,226,160,.9)');
        g.addColorStop(1, 'rgba(255,180,70,0)');
        q.fillStyle = g;
        q.fillRect(x - 20 * k, y - 20 * k, 40 * k, 40 * k);
      }
      q.globalCompositeOperation = 'source-over';
    };
    const loop = (n: number) => {
      raf = seen ? requestAnimationFrame(loop) : 0;
      const dt = Math.min(0.05, (n - last) / 1000);
      last = n;
      paint(dt);
      if ((wait += dt) > 4.2) {
        wait = 0;
        if (!held.current) setNow((v) => (v + 1) % 3);
      }
    };
    const size = new ResizeObserver(() => {
      const d = Math.min(1.5, devicePixelRatio || 1);
      c.width = c.clientWidth * d;
      c.height = c.clientHeight * d;
      paint(still ? 1 : 0);
    });
    size.observe(c);
    const eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting && !still;
      if (seen && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    });
    eye.observe(c);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      eye.disconnect();
    };
  }, []);

  return (
    <div className="scope">
      <div className="scope-screen">
        <canvas ref={ref} aria-hidden="true" />
      </div>
      <ol className="stops">
        {EDUCATION.map((e, i) => (
          <li key={e.name}>
            <button
              type="button"
              aria-pressed={i === now}
              onClick={() => {
                held.current = true;
                setNow(i);
              }}
            >
              <span>{e.level}</span>
              <strong>{e.name}</strong>
              <span>{e.place}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
