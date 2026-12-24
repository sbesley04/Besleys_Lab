// ---------------------------------------------------------------------------
// A small neural network with hand-written backprop: two inputs, one hidden
// layer of any width, one output. No React. Small enough to draw every weight,
// big enough to solve XOR, which no single layer can.
// ---------------------------------------------------------------------------

export type Bend = "tanh" | "relu" | "none";
export interface Sample { x: number; y: number; label: number }

export interface Net {
  bend: Bend;
  /** One row per hidden unit: weight on x, weight on y, bias. */
  w: number[][];
  /** One weight per hidden unit, then the output's bias. */
  v: number[];
}

/** A net, and how fast each weight is already moving. */
export interface Training { net: Net; speed: Net; epoch: number; losses: (readonly [epoch: number, loss: number])[] }

const HOLD = 0.9;
const KEEP = 600;

export function newNet(units: number, bend: Bend, rng: () => number): Net {
  const r = () => (rng() - 0.5) * 2;
  return { bend, w: Array.from({ length: units }, () => [r(), r(), r() * 0.5]), v: [...Array.from({ length: units }, r), 0] };
}

export const begin = (net: Net): Training => ({
  net, epoch: 0, losses: [], speed: { bend: net.bend, w: net.w.map((row) => row.map(() => 0)), v: net.v.map(() => 0) },
});

const sigmoid = (z: number) => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));
const bent = (b: Bend, z: number) => (b === "tanh" ? Math.tanh(z) : b === "relu" ? Math.max(0, z) : z);

/** What one hidden unit adds up, before the bend. Zero is where its line is. */
export const pull = (net: Net, unit: number, x: number, y: number) => net.w[unit][0] * x + net.w[unit][1] * y + net.w[unit][2];
export const unit = (net: Net, i: number, x: number, y: number) => bent(net.bend, pull(net, i, x, y));

/** What the last layer adds up. Above zero, it says red. */
export function total(net: Net, x: number, y: number): number {
  let z = net.v[net.w.length];
  for (let i = 0; i < net.w.length; i++) z += net.v[i] * unit(net, i, x, y);
  return z;
}
export const output = (net: Net, x: number, y: number) => sigmoid(total(net, x, y));

/** Mean cross-entropy, worked out from the total so that it can't overflow. */
export function loss(net: Net, data: readonly Sample[]): number {
  if (data.length === 0) return 0;
  return data.reduce((n, d) => { const z = total(net, d.x, d.y); return n + Math.max(z, 0) - z * d.label + Math.log1p(Math.exp(-Math.abs(z))); }, 0) / data.length;
}

export function gradient(net: Net, data: readonly Sample[]): Net {
  const g: Net = { bend: net.bend, w: net.w.map(() => [0, 0, 0]), v: net.v.map(() => 0) };
  const n = net.w.length;
  for (const d of data) {
    const h = net.w.map((_, i) => unit(net, i, d.x, d.y));
    // Cross-entropy on a sigmoid leaves only the size of the mistake.
    const miss = (output(net, d.x, d.y) - d.label) / data.length;
    for (let i = 0; i < n; i++) {
      g.v[i] += miss * h[i];
      const slope = net.bend === "tanh" ? 1 - h[i] * h[i] : net.bend === "relu" ? (h[i] > 0 ? 1 : 0) : 1;
      const back = miss * net.v[i] * slope;
      g.w[i][0] += back * d.x;
      g.w[i][1] += back * d.y;
      g.w[i][2] += back;
    }
    g.v[n] += miss;
  }
  return g;
}

/** Some full passes over the data, with momentum. */
export function train(t: Training, data: readonly Sample[], lr: number, times = 1): Training {
  if (data.length === 0) return t;
  let { net, speed } = t;
  let losses = t.losses.slice();
  for (let k = 0; k < times; k++) {
    losses.push([t.epoch + k, loss(net, data)]);
    const g = gradient(net, data);
    const push = (s: number, d: number) => HOLD * s - lr * (1 - HOLD) * d;
    speed = { bend: net.bend, w: speed.w.map((row, i) => row.map((s, j) => push(s, g.w[i][j]))), v: speed.v.map((s, i) => push(s, g.v[i])) };
    // A weight that has run away is held here, so nothing turns to NaN.
    const move = (a: number, b: number) => Math.max(-60, Math.min(60, a + b));
    net = { bend: net.bend, w: net.w.map((row, i) => row.map((a, j) => move(a, speed.w[i][j]))), v: net.v.map((a, i) => move(a, speed.v[i])) };
  }
  // Thin a long history rather than drop its start: the drop is the story.
  while (losses.length > KEEP * 2) losses = losses.filter((_, i) => i % 2 === 0);
  return { net, speed, epoch: t.epoch + times, losses };
}

export const correct = (net: Net, data: readonly Sample[]) => data.filter((d) => (total(net, d.x, d.y) > 0 ? 1 : 0) === d.label).length;

/** Still wrong about something, and no longer getting anywhere. */
export function stuck(t: Training, data: readonly Sample[]): boolean {
  if (t.epoch < 500 || correct(t.net, data) === data.length) return false;
  const then = t.losses.findLast(([e]) => e <= t.epoch - 200);
  return then !== undefined && then[1] - loss(t.net, data) < 0.004;
}

/** Every point right, and sure of it. */
export const solved = (net: Net, data: readonly Sample[]) => data.length > 0 && correct(net, data) === data.length && loss(net, data) < 0.1;

export type SetName = "xor" | "ring" | "moons" | "stripes";

export function sample(set: SetName, rng: () => number): Sample[] {
  if (set === "xor") return [[-1, -1, 0], [-1, 1, 1], [1, -1, 1], [1, 1, 0]].map(([x, y, label]) => ({ x, y, label }));
  const bell = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());
  return Array.from({ length: 60 }, (_, i) => {
    const label = i % 2;
    if (set === "ring") {
      const [r, a] = [label ? Math.abs(bell()) * 0.18 : 1.25 + bell() * 0.08, rng() * 2 * Math.PI];
      return { x: r * Math.cos(a), y: r * Math.sin(a), label };
    }
    if (set === "moons") {
      const [a, side] = [rng() * Math.PI, label ? 1 : -1];
      return { x: side * 0.45 + 0.85 * Math.cos(a) + bell() * 0.08, y: -side * (0.95 * Math.sin(a) - 0.35) + bell() * 0.08, label };
    }
    // Four bands, so three lines.
    const band = Math.floor(rng() * 2) * 2 + label;
    return { x: -1.3 + (band + 0.18 + 0.64 * rng()) * 0.65, y: (rng() * 2 - 1) * 1.3, label };
  });
}
