// ---------------------------------------------------------------------------
// Learning-rate schedules, put to the test: one valley, one start, the same
// noise for everyone, and a fixed number of steps. No React.
//
// Two things about the valley make it a fair stand-in for a real run. Each
// gradient is a noisy one, as it is when you train on small batches, so a rate
// that never falls never settles. And the walls get steeper the higher you
// are, so the first few steps are the ones most likely to throw you out.
// ---------------------------------------------------------------------------

import { scheduleLr, type ScheduleKey } from "../gradient-descent/engine.ts";
import { gauss, seededRng } from "../_components/plot.ts";

export const TOTAL = 160;
export const SCHEDULES: ScheduleKey[] = ["constant", "step", "cosine", "warmup"];
export type RunKey = ScheduleKey | "yours";

export const START: readonly [number, number] = [-4.4, 1.8];
const A = 0.05, B = 0.8, C = 0.35;
export const valley = (x: number, y: number) => A * x * x + B * y * y + C * y ** 4;
export const slope = (x: number, y: number): [number, number] => [2 * A * x, 2 * B * y + 4 * C * y ** 3];

/** Past this the first step already lands higher than it started. */
export const FIRST_STEP_LIMIT = (2 * START[1]) / slope(...START)[1];

export interface Result {
  path: [number, number][];
  /** Loss after each step; it stops short if the run blew up. */
  loss: number[];
  blewUp: boolean;
}

/** The learning rate at every step, for a schedule that peaks at `peak`. */
export function rates(key: ScheduleKey, peak: number): number[] {
  return Array.from({ length: TOTAL }, (_, t) => scheduleLr(key, peak, t, TOTAL));
}

export function descend(lr: readonly number[], noise: number, seed: number): Result {
  const rng = seededRng(seed);
  let [x, y] = START;
  const out: Result = { path: [[x, y]], loss: [valley(x, y)], blewUp: false };
  for (const rate of lr) {
    const [gx, gy] = slope(x, y);
    x -= rate * (gx + noise * gauss(rng));
    y -= rate * (gy + noise * gauss(rng));
    if (!(Math.abs(x) < 12 && Math.abs(y) < 6)) { out.blewUp = true; break; }
    out.path.push([x, y]);
    out.loss.push(valley(x, y));
  }
  return out;
}

/** Where a schedule ends up over many runs, so that one lucky run doesn't
 *  decide it: the average final loss of those that survive, and how many did. */
export function averageFinal(lr: readonly number[], noise: number, runs = 40): { loss: number; survived: number } {
  let sum = 0;
  let survived = 0;
  for (let i = 0; i < runs; i++) {
    const r = descend(lr, noise, 1000 + i * 7919);
    if (r.blewUp) continue;
    survived++;
    sum += r.loss[r.loss.length - 1];
  }
  return { loss: survived ? sum / survived : Infinity, survived: survived / runs };
}

/** Draw over a schedule from one step to another, as a pencil would. */
export function draw(lr: readonly number[], from: { t: number; rate: number }, to: { t: number; rate: number }): number[] {
  const next = lr.slice();
  const [a, b] = from.t <= to.t ? [from, to] : [to, from];
  const [t0, t1] = [Math.max(0, Math.round(a.t)), Math.min(TOTAL - 1, Math.round(b.t))];
  for (let t = t0; t <= t1; t++) next[t] = Math.max(0, t1 === t0 ? to.rate : a.rate + ((b.rate - a.rate) * (t - t0)) / (t1 - t0));
  return next;
}
