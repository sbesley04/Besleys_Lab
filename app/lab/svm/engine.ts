// ---------------------------------------------------------------------------
// A support vector machine with kernels, trained the way real ones are: by
// moving two multipliers at a time (SMO), always the pair that most breaks the
// rules, until none does. No React. It's quick enough to refit on every frame
// while a point is being dragged.
// ---------------------------------------------------------------------------

export interface Labeled { x: number; y: number; label: number }
export type KernelKind = "linear" | "cubic" | "rbf";
export interface Kernel { kind: KernelKind; /** How quickly a point's influence fades. RBF only. */ gamma: number }

type XY = { x: number; y: number };

export function kernel({ kind, gamma }: Kernel, a: XY, b: XY): number {
  if (kind === "rbf") return Math.exp(-gamma * ((a.x - b.x) ** 2 + (a.y - b.y) ** 2));
  const dot = a.x * b.x + a.y * b.y;
  // Shrunk so that its numbers stay in the same range as the others'.
  return kind === "linear" ? dot : (dot / 4 + 1) ** 3;
}

export interface Machine {
  kernel: Kernel;
  /** The points that hold the street up, and how hard each one pushes. */
  support: { index: number; x: number; y: number; push: number; /** At the limit: on the wrong side of its kerb. */ capped: boolean }[];
  bias: number;
}

export function fit(points: readonly Labeled[], k: Kernel, C: number): Machine {
  const n = points.length;
  const y = points.map((p) => (p.label === 1 ? 1 : -1));
  if (!y.includes(1) || !y.includes(-1)) return { kernel: k, support: [], bias: y[0] ?? 0 };
  const K = points.map((a) => Float64Array.from(points, (b) => kernel(k, a, b)));
  const alpha = new Float64Array(n);
  /** Gradient of the dual: y·(what it scores without the bias) − 1. */
  const g = new Float64Array(n).fill(-1);
  let bias = 0;
  for (let round = 0; round < 20000; round++) {
    let i = -1, j = -1, high = -Infinity, low = Infinity;
    for (let t = 0; t < n; t++) {
      const v = -y[t] * g[t];
      if ((y[t] === 1 ? alpha[t] < C : alpha[t] > 0) && v > high) { high = v; i = t; }
      if ((y[t] === 1 ? alpha[t] > 0 : alpha[t] < C) && v < low) { low = v; j = t; }
    }
    bias = (high + low) / 2;
    if (high - low < 1e-3) break;
    const bend = Math.max(1e-9, K[i][i] + K[j][j] - 2 * K[i][j]);
    // Move the pair along the line that keeps the labels balanced, as far as
    // the limits let it.
    let d = (high - low) / bend;
    d = Math.min(d, y[i] === 1 ? C - alpha[i] : alpha[i], y[j] === 1 ? alpha[j] : C - alpha[j]);
    alpha[i] += y[i] * d;
    alpha[j] -= y[j] * d;
    for (let t = 0; t < n; t++) g[t] += y[t] * d * (K[t][i] - K[t][j]);
  }
  const support: Machine["support"] = [];
  points.forEach((p, index) => { if (alpha[index] > C * 1e-6) support.push({ index, x: p.x, y: p.y, push: alpha[index] * y[index], capped: alpha[index] > C * (1 - 1e-6) }); });
  return { kernel: k, support, bias };
}

/** Above zero is one class, below is the other, and ±1 are the kerbs. */
export function score(m: Machine, x: number, y: number): number {
  let sum = m.bias;
  for (const s of m.support) sum += s.push * kernel(m.kernel, s, { x, y });
  return sum;
}

/** How wide the street is, in the paper's own units. Only a straight one has a width. */
export function street(m: Machine): number | null {
  if (m.kernel.kind !== "linear" || m.support.length === 0) return null;
  const w = m.support.reduce((v, s) => [v[0] + s.push * s.x, v[1] + s.push * s.y], [0, 0]);
  return 2 / Math.hypot(...w);
}

export const right = (m: Machine, points: readonly Labeled[]) => points.filter((p) => (score(m, p.x, p.y) > 0 ? 1 : 0) === p.label).length;

export type SetName = "apart" | "mixed" | "rings" | "moons" | "corners";

export function sample(set: SetName, n: number, rng: () => number): Labeled[] {
  const bell = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());
  return Array.from({ length: n }, (_, i) => {
    const label = i % 2;
    const side = label ? 1 : -1;
    if (set === "rings") {
      const r = label ? 3 + bell() * 0.22 : Math.abs(bell()) * 0.75;
      const a = rng() * 2 * Math.PI;
      return { x: r * Math.cos(a), y: r * Math.sin(a), label };
    }
    if (set === "moons") {
      const a = rng() * Math.PI;
      // Two arcs, one up and one down, each with an end tucked inside the other.
      return { x: side * 1.2 + 2.4 * Math.cos(a) + bell() * 0.25, y: -side * (2.4 * Math.sin(a) - 0.7) + bell() * 0.25, label };
    }
    if (set === "corners") {
      const up = rng() < 0.5 ? 1 : -1;
      return { x: up * 2.2 + bell() * 0.75, y: up * side * 1.7 + bell() * 0.65, label };
    }
    const spread = set === "apart" ? 0.75 : 1.35;
    return { x: side * (set === "apart" ? 2.3 : 1.3) + bell() * spread, y: side * (set === "apart" ? 1.1 : 0.6) + bell() * spread, label };
  }).map((p) => ({ ...p, x: Math.max(-5.7, Math.min(5.7, p.x)), y: Math.max(-3.9, Math.min(3.9, p.y)) }));
}
