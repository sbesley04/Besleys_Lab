// ---------------------------------------------------------------------------
// k-means — pure logic, no React. Split into the two half-steps the demo shows
// separately (assign, then update), because watching them alternate is the
// whole point of the exercise.
// ---------------------------------------------------------------------------

export interface Pt {
  x: number;
  y: number;
}

function dist2(a: Pt, b: Pt): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

/** Naive (Forgy) initialization: k distinct points chosen at random. */
export function kmeansInit(points: Pt[], k: number, rng: () => number = Math.random): Pt[] {
  if (points.length === 0) return Array.from({ length: k }, () => ({ x: 0, y: 0 }));
  const picked: Pt[] = [];
  const used = new Set<number>();
  for (let i = 0; i < k; i++) {
    let idx = Math.floor(rng() * points.length);
    let guard = 0;
    while (used.has(idx) && guard++ < points.length) idx = (idx + 1) % points.length;
    used.add(idx);
    picked.push({ ...points[idx] });
  }
  return picked;
}

/**
 * A deliberately terrible initialization: every centroid drawn from one tight
 * corner of the data. Used by the "bad start" button to show convergence to a
 * poor local optimum.
 */
export function kmeansBadInit(points: Pt[], k: number, rng: () => number = Math.random): Pt[] {
  if (points.length === 0) return Array.from({ length: k }, () => ({ x: 0, y: 0 }));
  // Anchor on the point nearest one corner of the bounding box, then jitter.
  const minX = Math.min(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const corner = { x: minX, y: minY };
  const anchor = points.reduce((best, p) => (dist2(p, corner) < dist2(best, corner) ? p : best), points[0]);
  return Array.from({ length: k }, () => ({
    x: anchor.x + (rng() - 0.5) * 0.25,
    y: anchor.y + (rng() - 0.5) * 0.25,
  }));
}

/** k-means++ seeding: spread centroids out by distance-weighted sampling. */
export function kmeansPlusPlus(points: Pt[], k: number, rng: () => number = Math.random): Pt[] {
  if (points.length === 0) return Array.from({ length: k }, () => ({ x: 0, y: 0 }));
  const centroids: Pt[] = [{ ...points[Math.floor(rng() * points.length)] }];

  while (centroids.length < k) {
    const d2 = points.map((p) => Math.min(...centroids.map((c) => dist2(p, c))));
    const total = d2.reduce((s, v) => s + v, 0);
    if (total <= 0) {
      // All points coincide with a centroid — just duplicate one.
      centroids.push({ ...points[Math.floor(rng() * points.length)] });
      continue;
    }
    let r = rng() * total;
    let idx = 0;
    while (idx < d2.length - 1 && (r -= d2[idx]) > 0) idx++;
    centroids.push({ ...points[idx] });
  }
  return centroids;
}

/** Assignment step: nearest centroid for each point. */
export function assign(points: Pt[], centroids: Pt[]): number[] {
  return points.map((p) => {
    let best = 0;
    let bestD = Infinity;
    centroids.forEach((c, i) => {
      const d = dist2(p, c);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  });
}

/**
 * Update step: each centroid moves to the mean of its members. A centroid that
 * lost every member stays put (returning NaN would poison the next assignment).
 */
export function updateCentroids(points: Pt[], labels: number[], k: number, previous?: Pt[]): Pt[] {
  const sums = Array.from({ length: k }, () => ({ x: 0, y: 0, n: 0 }));
  points.forEach((p, i) => {
    const c = sums[labels[i]];
    if (!c) return;
    c.x += p.x;
    c.y += p.y;
    c.n++;
  });
  return sums.map((s, i) => {
    if (s.n > 0) return { x: s.x / s.n, y: s.y / s.n };
    return previous?.[i] ? { ...previous[i] } : { x: 0, y: 0 };
  });
}

/** Within-cluster sum of squares — the objective k-means minimizes. */
export function inertia(points: Pt[], labels: number[], centroids: Pt[]): number {
  return points.reduce((sum, p, i) => {
    const c = centroids[labels[i]];
    return c ? sum + dist2(p, c) : sum;
  }, 0);
}

/** True when no point changed cluster between two assignments. */
export function converged(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Generate `n` points in `k` gaussian blobs — the "scatter some data" button. */
export function sampleBlobs(
  n: number,
  k: number,
  rng: () => number,
  domain: [number, number],
  range: [number, number],
): Pt[] {
  const centers = Array.from({ length: k }, () => ({
    x: domain[0] + 0.15 * (domain[1] - domain[0]) + rng() * 0.7 * (domain[1] - domain[0]),
    y: range[0] + 0.15 * (range[1] - range[0]) + rng() * 0.7 * (range[1] - range[0]),
  }));
  const spread = 0.09 * (domain[1] - domain[0]);
  return Array.from({ length: n }, (_, i) => {
    const c = centers[i % k];
    // Box–Muller for a round blob.
    const u = Math.max(1e-9, rng());
    const v = rng();
    const r = Math.sqrt(-2 * Math.log(u)) * spread;
    return { x: c.x + r * Math.cos(2 * Math.PI * v), y: c.y + r * Math.sin(2 * Math.PI * v) };
  });
}

// --- The demo's experiments ---------------------------------------------------

export type InitMode = "plusplus" | "random" | "bad";

export function start(points: Pt[], k: number, mode: InitMode, rng: () => number): Pt[] {
  return mode === "plusplus" ? kmeansPlusPlus(points, k, rng) : mode === "bad" ? kmeansBadInit(points, k, rng) : kmeansInit(points, k, rng);
}

/** Run from these centers until nothing changes. */
export function settle(points: Pt[], from: Pt[], limit = 100): { centers: Pt[]; labels: number[]; cost: number; rounds: number } {
  let centers = from;
  let labels = assign(points, centers);
  let rounds = 0;
  while (rounds < limit) {
    centers = updateCentroids(points, labels, centers.length, centers);
    rounds++;
    const next = assign(points, centers);
    if (converged(labels, next)) break;
    labels = next;
  }
  return { centers, labels, cost: inertia(points, labels, centers), rounds };
}

/** The best of many careful starts: near enough the right answer to judge by. */
export function bestCost(points: Pt[], k: number, rng: () => number, starts = 24): number {
  let best = Infinity;
  for (let i = 0; i < starts; i++) best = Math.min(best, settle(points, kmeansPlusPlus(points, k, rng)).cost);
  return best;
}

export type Dataset = "blobs" | "uneven" | "moons" | "rings";

/** Something to cluster. The last two are what it can't do. */
export function sample(kind: Dataset, rng: () => number): { points: Pt[]; groups: number } {
  const bell = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());
  const cloud = (x: number, y: number, n: number, sx: number, sy = sx) => Array.from({ length: n }, () => ({ x: x + bell() * sx, y: y + bell() * sy }));
  if (kind === "blobs") {
    // Four to a page, one per corner-ish spot, so that they never merge.
    const spots = [[-3.6, 2], [3.4, 2.2], [-3, -2.1], [3.2, -2], [0, 0.1]].map(([x, y]) => [x + (rng() - 0.5) * 1.2, y + (rng() - 0.5) * 0.8]);
    const groups = 4 + Math.floor(rng() * 2);
    return { groups, points: spots.slice(0, groups).flatMap(([x, y]) => cloud(x, y, 26, 0.62)) };
  }
  if (kind === "uneven") return { groups: 3, points: [...cloud(-2.6, 0, 110, 1.15), ...cloud(2.7, 1.7, 16, 0.3), ...cloud(2.8, -1.6, 16, 0.3)] };
  if (kind === "rings") {
    const ring = (r: number, n: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return { x: r * Math.cos(a) + bell() * 0.13, y: r * Math.sin(a) + bell() * 0.13 }; });
    return { groups: 2, points: [...ring(1, 36), ...ring(3.1, 84)] };
  }
  const arc = (cx: number, cy: number, flip: number) => Array.from({ length: 55 }, (_, i) => { const a = (i / 54) * Math.PI; return { x: cx + 2.4 * Math.cos(a) + bell() * 0.16, y: cy + flip * 2.4 * Math.sin(a) + bell() * 0.16 }; });
  return { groups: 2, points: [...arc(-1.2, -0.6, 1), ...arc(1.2, 0.6, -1)] };
}
