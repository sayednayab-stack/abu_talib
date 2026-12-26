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
      q.strokeStyle = 'rgba(127,166,238,.2)';
      q.lineWidth = k;
      q.beginPath();
      const g = h / 6;
      for (let y = g; y < h - 1; y += g) q.moveTo(0, y), q.lineTo(w, y);
      for (let x = (w / 2) % g; x < w; x += g) q.moveTo(x, 0), q.lineTo(x, h);
      q.stroke();
      mix.current = mix.current.map((v, i) => v + ((i === goal.current ? 1 : 0) - v) * (1 - Math.exp(-7 * dt)));
      // One beam runs left to right; the screen keeps glowing for a while where it has been
      const beam = still ? 1 : (t * 0.62) % 1;
      const wave = (x: number) => {
        const u = x / w;
        const v = EDUCATION.reduce((s, e, i) => s + WAVES[e.wave](u * Math.min(1.6, w / k / 700) + 0.1, t) * mix.current[i], 0);
        return h / 2 - v * h * 0.55;
      };
      q.lineJoin = 'round';
      q.lineCap = 'butt';
      q.globalCompositeOperation = 'lighter';
      const parts = 36;
      for (let n = 0; n < parts; n++) {
        const age = still ? 0 : n / parts;
        q.globalAlpha = 0.16 + 0.84 * (1 - age) ** 2.2;
        q.beginPath();
        // Counted back from the beam, carrying on from the right edge
        const end = beam - n / parts;
        const wrap = end <= 0 ? w : 0;
        const [from, to] = [Math.max(0, (end - 1 / parts) * w + wrap), end * w + wrap];
        for (let i = 0; i <= 24; i++) q.lineTo(from + ((to - from) * i) / 24, wave(from + ((to - from) * i) / 24));
      for (const [width, color] of [[11, 'rgba(255,190,80,.13)'], [5, 'rgba(255,190,80,.3)'], [2, '#ffe3a6']] as const) {
        q.lineWidth = width * k;
        q.strokeStyle = color;
        q.stroke();
      }
      }
      q.globalAlpha = 1;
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
      const d = Math.min(2, devicePixelRatio || 1);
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
