/** Copper that looks routed by hand: straight runs, 45 degree bends, evenly spaced, never crossing */
export type Point = [number, number];
export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
}
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export function random(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** Buses of parallel tracks over a w x h area whose origin is the top left corner; `keep` stays empty */
export function routes(w: number, h: number, cell: number, tries: number, seed: number, keep: Block[] = []) {
  const nx = Math.floor(w / cell);
  const ny = Math.floor(h / cell);
  const used = new Uint8Array(nx * ny);
  const rnd = random(seed);
  const free = (x: number, y: number) => x > 0 && y > 0 && x < nx - 1 && y < ny - 1 && !used[y * nx + x];
  for (const b of keep) for (let y = Math.max(0, Math.floor(b.y / cell)); y < Math.min(ny, (b.y + b.h) / cell); y++) for (let x = Math.max(0, Math.floor(b.x / cell)); x < Math.min(nx, (b.x + b.w) / cell); x++) used[y * nx + x] = 1;
  const out: Point[][] = [];
  for (let i = 0; i < tries; i++) {
    let [x, y] = [Math.floor(rnd() * nx), Math.floor(rnd() * ny)];
    let dir = Math.floor(rnd() * 4) * 2;
    const lanes = 1 + Math.floor(rnd() * 5);
    const turns = Array.from({ length: 7 }, () => [5 + Math.floor(rnd() * 26), rnd() < 0.5 ? 1 : 7]);
    for (let lane = 0; lane < lanes; lane++) {
      let [cx, cy, d] = [x, y, dir];
      if (!free(cx, cy)) break;
      const path: Point[] = [[cx, cy]];
      const cells: number[] = [cy * nx + cx];
      for (const [len, turn] of turns) {
        let n = 0;
        // Outer lanes of a bend run a little longer, which keeps the bus evenly spaced
        for (; n < len; n++) {
          const [dx, dy] = DIRS[d];
          const [ax, ay] = [cx + dx, cy + dy];
          if (!free(ax, ay) || (dx && dy && !free(ax, cy) && !free(cx, ay))) break;
          cx = ax;
          cy = ay;
          cells.push(cy * nx + cx);
        }
        if (n) path.push([cx, cy]);
        if (n < len) break;
        d = (d + turn) % 8;
      }
      if (cells.length > 9) {
        for (const c of cells) used[c] = 1;
        out.push(path.map(([a, b]) => [(a + 0.5) * cell, (b + 0.5) * cell]));
      }
      const [sx, sy] = DIRS[(dir + 2) % 8];
      x += sx * 2;
      y += sy * 2;
    }
  }
  return out;
}

/** The page's own background, as a repeating picture: faint enough to lie behind text, and at full strength */
export function boardTile() {
  const [w, h] = [1440, 1200];
  const paths = routes(w, h, 12, 150, 77);
  const k = Math.min(2, Math.max(1, devicePixelRatio || 1));
  const c = document.createElement('canvas');
  c.width = w * k;
  c.height = h * k;
  // Drawn once and read back at once, which is slow by way of the graphics chip
  const q = c.getContext('2d', { willReadFrequently: true })!;
  q.scale(k, k);
  q.strokeStyle = '#86aeff';
  q.lineJoin = q.lineCap = 'round';
  q.lineWidth = 5;
  q.beginPath();
  for (const p of paths) p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
  q.stroke();
  q.lineWidth = 4;
  for (const [x, y] of paths.flatMap((p) => [p[0], p[p.length - 1]])) {
    q.beginPath();
    q.arc(x, y, 5.5, 0, 7);
    q.globalCompositeOperation = 'destination-out';
    q.fill();
    q.globalCompositeOperation = 'source-over';
    q.stroke();
  }
  // A ready picture: drawn as lines, the browser would draw all of them again while scrolling
  const picture = () => new Promise<string>((done) => c.toBlob((b) => done(`url("${URL.createObjectURL(b!)}")`)));
  const full = picture();
  q.globalCompositeOperation = 'destination-in';
  q.fillStyle = 'rgb(0 0 0 / 0.1)';
  q.fillRect(0, 0, w, h);
  return Promise.all([picture(), full]);
}
