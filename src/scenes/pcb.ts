/** The PCB design demo: a circuit is drawn, placed, routed by a real path finder, and made */
type P = [number, number];
const [NX, NY] = [96, 62];
interface Part {
  id: string;
  /** Pads relative to the part's middle, in grid steps */
  pads: P[];
  /** Place on the board, and in the circuit drawing */
  at: P;
  from: P;
  size: P;
  kind: 'chip' | 'pins' | 'small' | 'led' | 'round';
}
const row = (n: number, step: number, x: number, up = false): P[] => Array.from({ length: n }, (_, i) => { const t = (i - (n - 1) / 2) * step; return up ? [x, t] : [t, x]; });
const PARTS: Part[] = [
  { id: 'U1', pads: [...row(8, 3, -8, true), ...row(8, 3, 8, true)], at: [48, 31], from: [48, 31], size: [12, 25], kind: 'chip' },
  { id: 'J1', pads: row(6, 4, 0, true), at: [8, 31], from: [14, 40], size: [4.6, 25], kind: 'pins' },
  { id: 'J2', pads: row(6, 4, 0, true), at: [88, 31], from: [80, 20], size: [4.6, 25], kind: 'pins' },
  { id: 'R1', pads: row(2, 6, 0), at: [25, 12], from: [22, 9], size: [4.4, 3.4], kind: 'small' },
  { id: 'R2', pads: row(2, 6, 0), at: [25, 50], from: [32, 54], size: [4.4, 3.4], kind: 'small' },
  { id: 'C1', pads: row(2, 6, 0, true), at: [30, 31], from: [30, 22], size: [3.4, 4.4], kind: 'small' },
  { id: 'C2', pads: row(2, 6, 0), at: [70, 50], from: [66, 52], size: [4.4, 3.4], kind: 'small' },
  { id: 'D1', pads: row(2, 6, 0), at: [70, 12], from: [63, 8], size: [4.4, 3.4], kind: 'led' },
  { id: 'Y1', pads: row(2, 8, 0), at: [48, 53], from: [48, 56], size: [13, 6], kind: 'round' },
];
const NETS: [string, number, string, number][] = [
  ['R1', 1, 'U1', 0], ['J1', 0, 'R1', 0], ['C1', 0, 'U1', 2], ['C1', 1, 'U1', 5], ['J1', 1, 'U1', 1], ['J1', 2, 'U1', 3], ['J1', 3, 'U1', 4], ['J1', 4, 'R2', 0], ['R2', 1, 'U1', 6], ['U1', 7, 'Y1', 0],
  ['U1', 15, 'Y1', 1], ['U1', 8, 'D1', 0], ['D1', 1, 'J2', 0], ['U1', 9, 'J2', 1], ['U1', 10, 'J2', 2], ['U1', 12, 'J2', 3], ['U1', 13, 'J2', 4], ['U1', 14, 'C2', 0], ['C2', 1, 'J2', 5], ['J1', 5, 'U1', 11],
];
const part = (id: string) => PARTS.find((p) => p.id === id)!;
const cellOf = (id: string, i: number): P => { const p = part(id); return [Math.round(p.at[0] + p.pads[i][0]), Math.round(p.at[1] + p.pads[i][1])]; };

interface Track { points: P[]; under: boolean; length: number }
function route(): Track[] {
  const pads = PARTS.flatMap((p) => p.pads.map((_, i) => ({ key: `${p.id}${i}`, c: cellOf(p.id, i) })));
  const taken = [new Uint8Array(NX * NY), new Uint8Array(NX * NY)];
  const find = (a: P, b: P, ka: string, kb: string, layer: number): P[] | null => {
    const shut = taken[layer].slice();
    for (const { key, c } of pads) if (key !== ka && key !== kb) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) shut[(c[1] + y) * NX + c[0] + x] = 1;
    const cost = new Float32Array(NX * NY * 8).fill(1e9);
    const from = new Int32Array(NX * NY * 8).fill(-1);
    const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    const open: number[][] = [];
    const push = (f: number, s: number) => { (open[Math.floor(f * 2)] ??= []).push(s); };
    const guess = (x: number, y: number) => { const [u, v] = [Math.abs(x - b[0]), Math.abs(y - b[1])]; return Math.max(u, v) + 0.414 * Math.min(u, v); };
    for (let d = 0; d < 8; d++) { const s = (a[1] * NX + a[0]) * 8 + d; cost[s] = 0; push(guess(a[0], a[1]), s); }
    for (let f = 0; f < open.length; f++) while (open[f]?.length) {
      const s = open[f].pop()!;
      const [d, c] = [s % 8, Math.floor(s / 8)];
      const [x, y] = [c % NX, Math.floor(c / NX)];
      if (x === b[0] && y === b[1]) {
        const path: P[] = [];
        for (let k = s; k >= 0; k = from[k]) path.push([Math.floor(k / 8) % NX, Math.floor(Math.floor(k / 8) / NX)]);
        return path.reverse();
      }
      for (const n of [d, (d + 1) % 8, (d + 7) % 8]) {
        const [u, v] = [x + dirs[n][0], y + dirs[n][1]];
        if (u < 2 || v < 2 || u > NX - 3 || v > NY - 3 || shut[v * NX + u] || (n % 2 && (shut[y * NX + u] || shut[v * NX + x]))) continue;
        const g = cost[s] + (n % 2 ? 1.414 : 1) + (n === d ? 0 : 0.9);
        const k = (v * NX + u) * 8 + n;
        if (g < cost[k] - 1e-3) { cost[k] = g; from[k] = s; push(g + guess(u, v), k); }
      }
    }
    return null;
  };
  return NETS.map(([p, i, q, j]) => {
    const [a, b] = [cellOf(p, i), cellOf(q, j)];
    let under = false;
    let cells = find(a, b, p + i, q + j, 0);
    if (!cells) { under = true; cells = find(a, b, p + i, q + j, 1) ?? [a, b]; }
    for (const [x, y] of cells) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) taken[under ? 1 : 0][(y + v) * NX + x + u] = 1;
    const points = cells.filter((c, n) => !n || n === cells!.length - 1 || c[0] - cells![n - 1][0] !== cells![n + 1][0] - c[0] || c[1] - cells![n - 1][1] !== cells![n + 1][1] - c[1]);
    return { points, under, length: points.reduce((s, c, n) => s + (n ? Math.hypot(c[0] - points[n - 1][0], c[1] - points[n - 1][1]) : 0), 0) };
  });
}

export const STARTS = [0, 2.6, 5, 10.2];
const END = 15.5;
const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function pcb(canvas: HTMLCanvasElement, onStep: (i: number) => void, still: boolean) {
  const q = canvas.getContext('2d')!;
  const tracks = route();
  const dots = new Path2D();
  for (let y = 3; y < NY; y += 4) for (let x = 4; x < NX; x += 4) dots.rect(x - 0.12, y - 0.12, 0.24, 0.24);
  let [t, last, raf, step, seen] = [still ? 13 : 0, 0, 0, -1, false];
  const box = (w: number, h: number, r: number) => { q.beginPath(); q.roundRect(-w / 2, -h / 2, w, h, r); };

  function scene(done: boolean) {
    const place = ease((t - STARTS[1]) / 1.9);
    const spot = (p: Part): P => [p.from[0] + (p.at[0] - p.from[0]) * place, p.from[1] + (p.at[1] - p.from[1]) * place];
    q.lineCap = q.lineJoin = 'round';
    q.fillStyle = done ? '#1149b8' : '#071c4c';
    q.beginPath();
    q.roundRect(0.4, 0.4, NX - 0.8, NY - 0.8, 3);
    q.fill();
    if (!done) {
      q.fillStyle = '#1d3f86';
      q.fill(dots);
      q.strokeStyle = `rgba(255,198,92,${0.9 * place})`;
      q.lineWidth = 0.35;
      q.stroke();
    }
    // Tracks grow one after another
    const span = (STARTS[3] - STARTS[2] - 0.6) / tracks.length;
    tracks.forEach((k, i) => {
      const [p, a, r, b] = NETS[i];
      const grow = ease((t - STARTS[2] - i * span) / (span * 1.7));
      if (grow < 1 && !done) {
        const [u, v] = [spot(part(p)), spot(part(r))];
        q.strokeStyle = place < 0.02 ? '#9fc0ff' : `rgba(159,192,255,${0.75 * (1 - grow)})`;
        q.lineWidth = 0.32;
        q.beginPath();
        const [x1, y1, x2, y2] = [u[0] + part(p).pads[a][0], u[1] + part(p).pads[a][1], v[0] + part(r).pads[b][0], v[1] + part(r).pads[b][1]];
        // Circuit drawings use square corners; on the board the same wires become straight guide lines
        const m = (x1 + x2) / 2;
        q.moveTo(x1, y1);
        q.lineTo(m, y1 + (y2 - y1) * 0.5 * place);
        q.lineTo(m, y2 - (y2 - y1) * 0.5 * place);
        q.lineTo(x2, y2);
        q.stroke();
      }
      if (grow <= 0) return;
      let left = k.length * grow;
      q.strokeStyle = done ? (k.under ? '#0e3f9f' : '#2f6cea') : k.under ? '#4f93ff' : '#ffc65c';
      q.lineWidth = done ? 0.95 : 0.85;
      q.beginPath();
      q.moveTo(...k.points[0]);
      for (let n = 1; n < k.points.length && left > 0; n++) {
        const [c, d] = [k.points[n - 1], k.points[n]];
        const l = Math.hypot(d[0] - c[0], d[1] - c[1]);
        const f = Math.min(1, left / l);
        q.lineTo(c[0] + (d[0] - c[0]) * f, c[1] + (d[1] - c[1]) * f);
        left -= l;
      }
      q.stroke();
    });
    for (const p of PARTS) {
      const [x, y] = spot(p);
      q.save();
      q.translate(x, y);
      q.fillStyle = '#ffc65c';
      for (const [u, v] of p.pads) {
        if (p.kind === 'pins') { q.beginPath(); q.arc(u, v, 1.35, 0, 7); q.fill(); q.fillStyle = done ? '#7d5a1c' : '#071c4c'; q.beginPath(); q.arc(u, v, 0.6, 0, 7); q.fill(); q.fillStyle = '#ffc65c'; }
        else { const [w, h] = p.kind === 'chip' ? [3.2, 1.5] : p.pads[0][0] ? [2.2, 3.2] : [3.2, 2.2]; q.beginPath(); q.roundRect(u - w / 2, v - h / 2, w, h, 0.3); q.fill(); }
      }
      if (done) {
        const lift = p.kind === 'chip' ? 1.5 : 0.8;
        // Parts drop on as the coating sweeps past, and throw a shadow
        const k = q.getTransform().a;
        if (p.kind !== 'pins') {
          q.shadowColor = 'rgba(2,10,34,.65)';
          q.shadowBlur = lift * 1.6 * k;
          q.shadowOffsetX = lift * 0.7 * k;
          q.shadowOffsetY = lift * k;
        }
        q.fillStyle = p.kind === 'pins' ? 'transparent' : p.kind === 'round' ? '#cfd6df' : p.kind === 'led' ? '#ffdf9a' : p.id[0] === 'C' ? '#b98a5e' : '#14171d';
        box(p.size[0], p.size[1], p.kind === 'round' ? 3 : 0.6);
        q.fill();
        q.shadowColor = 'transparent';
        if (p.kind !== 'pins') {
          const g = q.createLinearGradient(-p.size[0] / 2, -p.size[1] / 2, p.size[0] / 3, p.size[1] / 2);
          g.addColorStop(0, 'rgba(255,255,255,.3)');
          g.addColorStop(0.35, 'rgba(255,255,255,.05)');
          g.addColorStop(1, 'rgba(0,0,0,.22)');
          q.fillStyle = g;
          q.fill();
        }
        if (p.kind === 'chip') { q.fillStyle = 'rgba(0,0,0,.5)'; q.beginPath(); q.arc(-p.size[0] / 2 + 1.7, -p.size[1] / 2 + 1.7, 0.6, 0, 7); q.fill(); }
        if (p.kind === 'pins') { q.strokeStyle = '#f3f6fb'; q.lineWidth = 0.35; q.stroke(); }
        if (p.kind === 'led') { q.fillStyle = 'rgba(255,190,80,.35)'; q.beginPath(); q.arc(0, 0, 3.4 + Math.sin(t * 6) * 0.7, 0, 7); q.fill(); }
      } else {
        q.strokeStyle = '#f3f6fb';
        q.lineWidth = 0.4;
        box(p.size[0], p.size[1], p.kind === 'round' ? 3 : 0.6);
        q.fillStyle = '#0d2a68';
        if (p.kind !== 'pins') q.fill();
        q.stroke();
      }
      q.fillStyle = done && p.kind === 'round' ? '#14171d' : '#f3f6fb';
      q.font = `600 ${p.kind === 'chip' ? 3.4 : 2.2}px "Saira Variable", sans-serif`;
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      if (p.kind === 'chip' || p.kind === 'round') q.fillText(p.id, 0, 0.2);
      else if (p.kind === 'pins') q.fillText(p.id, 0, -14.6);
      else q.fillText(p.id, 0, p.pads[0][0] ? -3.4 : -6);
      q.restore();
    }
    if (done) {
      // Light sliding over the glossy coating
      const x = ((t - STARTS[3]) / 3.4) * NX * 1.5 - 20;
      const g = q.createLinearGradient(x, 0, x + 26, 12);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,.17)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      q.fillStyle = g;
      q.beginPath();
      q.roundRect(0.4, 0.4, NX - 0.8, NY - 0.8, 3);
      q.fill();
      q.fillStyle = '#f3f6fb';
      q.textAlign = 'left';
      q.font = '750 3.6px "Saira Variable", sans-serif';
      q.fillText('ABU TALIB', 4, 5.4);
    }
  }
  function paint() {
    const k = canvas.width / NX;
    q.setTransform(k, 0, 0, k, 0, 0);
    q.clearRect(0, 0, NX, NY);
    const made = ease((t - STARTS[3]) / 1.6);
    // The drawing is only needed until the finished board has covered it
    if (made < 1) scene(false);
    if (made > 0) {
      q.save();
      q.beginPath();
      q.rect(0, 0, NX * made, NY);
      q.clip();
      scene(true);
      q.restore();
      if (made < 1) {
        q.fillStyle = '#fff3d6';
        q.fillRect(NX * made - 0.25, 0, 0.5, NY);
      }
    }
    const s = STARTS.filter((x) => t >= x).length - 1;
    if (s !== step) onStep((step = s));
  }
  const loop = (now: number) => {
    raf = seen && !still ? requestAnimationFrame(loop) : 0;
    t += Math.min(0.05, (now - last) / 1000);
    last = now;
    if (t > END) t = 0;
    paint();
  };
  const size = new ResizeObserver(() => {
    canvas.width = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
    canvas.height = Math.round((canvas.width * NY) / NX);
    paint();
  });
  size.observe(canvas);
  const eye = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen && !raf && !still) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  });
  eye.observe(canvas);
  return {
    jump: (i: number) => { t = still ? [1, 4.8, 10.1, 13][i] : STARTS[i] + 0.01; paint(); },
    stop: () => { cancelAnimationFrame(raf); size.disconnect(); eye.disconnect(); },
  };
}
