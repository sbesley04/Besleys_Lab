// ---------------------------------------------------------------------------
// Plot helpers shared by every demo: mapping between data and pixels, tick
// marks, and the data colors. The drawing itself is in Plot.tsx.
// ---------------------------------------------------------------------------

export interface Margin { left: number; right: number; top: number; bottom: number }

export interface Scale {
  /** data → view */
  x: (v: number) => number;
  y: (v: number) => number;
  /** view → data */
  invX: (px: number) => number;
  invY: (py: number) => number;
  width: number;
  height: number;
  /** The plot box inside the axes, in pixels. */
  box: { x: number; y: number; w: number; h: number };
  domain: readonly [number, number];
  range: readonly [number, number];
}

export function makeScale(
  width: number,
  height: number,
  domain: readonly [number, number],
  range: readonly [number, number],
  margin: number | Margin = 28,
): Scale {
  const m = typeof margin === "number" ? { left: margin, right: margin, top: margin, bottom: margin } : margin;
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const box = { x: m.left, y: m.top, w: width - m.left - m.right, h: height - m.top - m.bottom };
  return {
    width,
    height,
    box,
    domain,
    range,
    x: (v) => box.x + ((v - d0) / (d1 - d0)) * box.w,
    // Screen y grows downward; data y grows upward.
    y: (v) => box.y + box.h - ((v - r0) / (r1 - r0)) * box.h,
    invX: (px) => d0 + ((px - box.x) / box.w) * (d1 - d0),
    invY: (py) => r0 + ((box.y + box.h - py) / box.h) * (r1 - r0),
  };
}

/** Roughly `count` human-friendly tick values covering [lo, hi]. */
export function ticks(lo: number, hi: number, count = 5): number[] {
  const span = hi - lo;
  if (span <= 0) return [lo];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm >= 7.5 ? 10 : norm >= 3.5 ? 5 : norm >= 1.5 ? 2 : 1) * mag;
  const start = Math.ceil(lo / step) * step;
  const out: number[] = [];
  for (let v = start; v <= hi + step * 1e-6; v += step) {
    out.push(Math.abs(v) < step * 1e-6 ? 0 : Number(v.toFixed(10)));
  }
  return out;
}

/** Where a pointer is, in data coordinates. */
export function pointerToData(e: { clientX: number; clientY: number }, el: Element, scale: Scale): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  return {
    x: scale.invX(((e.clientX - rect.left) / rect.width) * scale.width),
    y: scale.invY(((e.clientY - rect.top) / rect.height) * scale.height),
  };
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Keep a point on the paper. */
export function onPaper(p: { x: number; y: number }, scale: Pick<Scale, "domain" | "range">): { x: number; y: number } {
  return { x: clamp(p.x, ...scale.domain), y: clamp(p.y, ...scale.range) };
}

// --- Color -----------------------------------------------------------------
// The series are tokens (--data-* in globals.css), so each theme sets its own
// and nothing has to be redrawn when the paper changes.

export const SERIES = {
  ink: "var(--ink)",
  blue: "var(--data-blue)",
  rust: "var(--data-rust)",
  green: "var(--data-green)",
  gold: "var(--data-gold)",
  violet: "var(--data-violet)",
  teal: "var(--data-teal)",
};

export const CLASS_COLORS = [SERIES.blue, SERIES.rust] as const;
export const CLUSTER_COLORS = [SERIES.blue, SERIES.rust, SERIES.green, SERIES.gold, SERIES.violet, SERIES.teal] as const;

type HeatStop = [number, [number, number, number]];

const PAPER_HEAT: HeatStop[] = [
  [0, [245, 240, 232]],
  [0.45, [222, 195, 138]],
  [0.75, [199, 124, 76]],
  [1, [122, 42, 32]],
];
const GRID_HEAT: HeatStop[] = [
  [0, [4, 22, 32]],
  [0.45, [0, 150, 190]],
  [0.75, [125, 249, 255]],
  [1, [240, 252, 255]],
];

/** A color for `t` from 0 (low) to 1 (high): cream to rust on paper, dark to
 *  white-hot on the Grid. It's called once per pixel, so it allocates nothing
 *  it can avoid. */
export function heatRamp(t: number, grid = false): [number, number, number] {
  const u = clamp(t, 0, 1);
  const stops = grid ? GRID_HEAT : PAPER_HEAT;
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (u > t1) continue;
    const f = (u - t0) / (t1 - t0);
    return [
      Math.round(c0[0] + (c1[0] - c0[0]) * f),
      Math.round(c0[1] + (c1[1] - c0[1]) * f),
      Math.round(c0[2] + (c1[2] - c0[2]) * f),
    ];
  }
  return stops[stops.length - 1][1];
}

/** Deterministic RNG so demos can offer reproducible "random" datasets. */
export function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Standard-normal sample via Box–Muller. */
export function gauss(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Normalize generated coordinates before SSR. Node and browser trig functions
 * can differ in their final floating-point bit, which is enough for React to
 * report mismatched SVG attributes even though the point is visually identical.
 */
export function stablePoint<T extends { x: number; y: number }>(point: T): T {
  return {
    ...point,
    x: Number(point.x.toFixed(6)),
    y: Number(point.y.toFixed(6)),
  };
}

/** Powers of ten, for the ticks of a log axis whose values are exponents. */
export function power(exponent: number): string {
  if (exponent === 0) return "1";
  if (exponent > 0 && exponent <= 3) return String(10 ** exponent);
  if (exponent < 0 && exponent >= -2) return (10 ** exponent).toFixed(-exponent);
  return `10${[...String(exponent)].map((c) => ({ "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" })[c] ?? c).join("")}`;
}

/** Where `f` crosses each level, as SVG path data: walk the paper in small
 *  squares, note where each side is crossed, and join the crossings end to end
 *  so that a dashed line keeps its dashes. */
export function contours(f: (x: number, y: number) => number, scale: Scale, levels: readonly number[], across = 96, down = 64): string[] {
  const { domain: [x0, x1], range: [y0, y1] } = scale;
  const X = (i: number) => x0 + (i / across) * (x1 - x0);
  const Y = (j: number) => y0 + (j / down) * (y1 - y0);
  const v = Array.from({ length: down + 1 }, (_, j) => Float64Array.from({ length: across + 1 }, (_, i) => f(X(i), Y(j))));
  return levels.map((level) => {
    // Every crossing has a name, the side it's on, and at most two neighbors.
    const at = new Map<string, [number, number]>();
    const next = new Map<string, string[]>();
    const cross = (key: string, i: number, j: number, p: number, q: number, along: boolean) => {
      const t = p / (p - q);
      at.set(key, along ? [X(i + t), Y(j)] : [X(i), Y(j + t)]);
      return key;
    };
    const join = (a: string, b: string) => { for (const [p, q] of [[a, b], [b, a]]) next.set(p, [...(next.get(p) ?? []), q]); };
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
      const [a, b, c, d] = [v[j][i] - level, v[j][i + 1] - level, v[j + 1][i + 1] - level, v[j + 1][i] - level];
      const cut: string[] = [];
      if (a > 0 !== b > 0) cut.push(cross(`h${i},${j}`, i, j, a, b, true));
      if (b > 0 !== c > 0) cut.push(cross(`v${i + 1},${j}`, i + 1, j, b, c, false));
      if (d > 0 !== c > 0) cut.push(cross(`h${i},${j + 1}`, i, j + 1, d, c, true));
      if (a > 0 !== d > 0) cut.push(cross(`v${i},${j}`, i, j, a, d, false));
      for (let n = 0; n + 1 < cut.length; n += 2) join(cut[n], cut[n + 1]);
    }
    let path = "";
    const seen = new Set<string>();
    const walk = (from: string) => {
      let key: string | undefined = from;
      let pen = "M";
      while (key && !seen.has(key)) {
        seen.add(key);
        const [x, y] = at.get(key)!;
        path += `${pen}${scale.x(x).toFixed(1)} ${scale.y(y).toFixed(1)}`;
        pen = "L";
        const here: string = key;
        key = next.get(here)!.find((k) => !seen.has(k));
        if (!key && here !== from && next.get(here)!.includes(from)) path += "Z";
      }
    };
    // Open lines first, from their ends; whatever's left goes round in a loop.
    for (const [key, to] of next) if (to.length === 1 && !seen.has(key)) walk(key);
    for (const key of next.keys()) if (!seen.has(key)) walk(key);
    return path;
  });
}
