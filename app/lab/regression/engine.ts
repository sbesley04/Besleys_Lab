// ---------------------------------------------------------------------------
// Fitting a curve to numbers, and an S-curve to yeses and noes. No React.
// ---------------------------------------------------------------------------

export interface XY { x: number; y: number }
export interface Answer { x: number; yes: boolean }

/** Solve a small symmetric system by elimination with pivoting. */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    if (Math.abs(m[c][c]) < 1e-12) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const k = m[r][c] / m[c][c];
      for (let j = c; j <= n; j++) m[r][j] -= k * m[c][j];
    }
  }
  return m.map((row, i) => (Math.abs(row[i]) < 1e-12 ? 0 : row[n] / row[i]));
}

// --- A number ------------------------------------------------------------------

/** Which mistake to add up. Squares care most about the worst point. */
export type Penalty = "squares" | "absolute";
/** Data runs from -SPAN to SPAN, squeezed to ±1 so high powers stay tame. */
export const SPAN = 5;

export interface Curve { degree: number; c: number[] }

/** Chebyshev polynomials: the same curves as 1, x, x², ... but they don't blur
 *  into each other as the powers climb, so the arithmetic holds up. */
function basis(x: number, degree: number): number[] {
  const u = x / SPAN;
  const t = [1, u];
  for (let i = 2; i <= degree; i++) t.push(2 * u * t[i - 1] - t[i - 2]);
  return t.slice(0, degree + 1);
}

export const at = (f: Curve, x: number) => basis(x, f.degree).reduce((n, t, i) => n + t * f.c[i], 0);

/** The slope of a straight fit. */
export const tilt = (f: Curve) => (f.c[1] ?? 0) / SPAN;

/** The curve with the least total error. `ridge` charges it for being wiggly. */
export function fitCurve(points: readonly XY[], degree: number, ridge = 0, penalty: Penalty = "squares"): Curve {
  const n = degree + 1;
  if (points.length === 0) return { degree, c: new Array(n).fill(0) };
  const rows = points.map((p) => basis(p.x, degree));
  let c: number[] = new Array(n).fill(0);
  // Least absolute error is least squares over and over, each time trusting a
  // point less the further out it is.
  let weight = points.map(() => 1);
  for (let round = 0; round < (penalty === "squares" ? 1 : 60); round++) {
    const a = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? (i ? ridge : 0) + 1e-9 : 0)));
    const b = new Array(n).fill(0);
    rows.forEach((row, k) => {
      for (let i = 0; i < n; i++) {
        b[i] += weight[k] * row[i] * points[k].y;
        for (let j = 0; j < n; j++) a[i][j] += weight[k] * row[i] * row[j];
      }
    });
    c = solve(a, b);
    weight = points.map((p) => 1 / Math.max(0.01, Math.abs(p.y - at({ degree, c }, p.x))));
  }
  return { degree, c };
}

/** Typical miss, in the same units as the data. */
export function miss(f: Curve, points: readonly XY[]): number {
  return points.length ? Math.sqrt(points.reduce((n, p) => n + (p.y - at(f, p.x)) ** 2, 0) / points.length) : 0;
}

export type Shape = "line" | "curve" | "stray";
/** What the points were made from, before the noise. */
export const truth = (s: Shape, x: number) => (s === "curve" ? 2.1 * Math.sin(x * 0.85) - 0.2 * x : 0.55 * x - 0.3);

export function samplePoints(shape: Shape, n: number, rng: () => number): XY[] {
  const bell = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());
  const out = Array.from({ length: n }, (_, i) => {
    const x = -4.6 + ((i + 0.15 + 0.7 * rng()) / n) * 9.2;
    return { x, y: truth(shape, x) + bell() * (shape === "stray" ? 0.3 : 0.55) };
  });
  // One reading somebody wrote down wrong.
  if (shape === "stray") out[n - 1] = { x: 4.3, y: -3.4 };
  return out;
}

// --- A yes or a no ---------------------------------------------------------------

export const sigmoid = (z: number) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

export interface SCurve { w: number; b: number }
export const chance = (s: SCurve, x: number) => sigmoid(s.w * x + s.b);

/** The S-curve that finds the answers least surprising, by Newton's method. The
 *  small charge on w is for when nothing overlaps and it would run off forever. */
export function fitS(points: readonly Answer[], charge = 0.02): SCurve {
  let [w, b] = [0, 0];
  if (points.length === 0) return { w, b };
  for (let i = 0; i < 40; i++) {
    let [gw, gb, ww, wb, bb] = [charge * w, 0, charge, 0, 1e-6];
    for (const p of points) {
      const q = sigmoid(w * p.x + b);
      const d = q - (p.yes ? 1 : 0);
      const v = q * (1 - q);
      gw += d * p.x; gb += d; ww += v * p.x * p.x; wb += v * p.x; bb += v;
    }
    const det = ww * bb - wb * wb;
    const [dw, db] = [(bb * gw - wb * gb) / det, (ww * gb - wb * gw) / det];
    // A step cut short can't overshoot.
    const k = Math.min(1, 4 / Math.max(Math.abs(dw), Math.abs(db) / 5, 1e-9));
    w -= k * dw; b -= k * db;
    if (Math.abs(dw) + Math.abs(db) < 1e-8) break;
  }
  return { w, b };
}

export interface Tally { hit: number; missed: number; alarm: number; clear: number }

/** Say yes at or above `cut`, and count how that goes. */
export function tally(s: SCurve, points: readonly Answer[], cut: number): Tally {
  const t = { hit: 0, missed: 0, alarm: 0, clear: 0 };
  for (const p of points) {
    const said = chance(s, p.x) >= cut;
    if (p.yes) { if (said) t.hit++; else t.missed++; } else if (said) t.alarm++; else t.clear++;
  }
  return t;
}

export function sampleAnswers(n: number, rng: () => number): Answer[] {
  return Array.from({ length: n }, (_, i) => {
    const x = 0.3 + ((i + rng()) / n) * 9.4;
    return { x, yes: rng() < sigmoid(1.05 * (x - 5)) };
  });
}
