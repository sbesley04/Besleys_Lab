// The room's geometry. Everything in the drawing is placed in one shared space
// and projected from there, so furniture stands on the floor and edges meet
// at the vanishing point without anyone lining them up by eye.
//
//   X, Y  in back-wall pixels, measured from the vanishing point.
//         The back wall runs X −360…360, Y −230 (ceiling) … 240 (floor).
//   k     how near: 1 is flat against the back wall, 2 is twice as large.

export const VIEW_W = 1600;
export const VIEW_H = 1000;
export const VP = { x: 800, y: 400 };
export const WALL = 360;
export const CEILING = -230;
export const FLOOR = 240;

export type Pt = readonly [number, number];

const r = (n: number) => Math.round(n * 10) / 10;

export const P = (X: number, Y: number, k: number): Pt => [r(VP.x + X * k), r(VP.y + Y * k)];

/** Points for an SVG polygon. */
export const pts = (...list: Pt[]) => list.map((p) => p.join(",")).join(" ");

/** Faces of a room-aligned box: facing us, facing across, and lying flat. */
export const front = (X0: number, X1: number, Y0: number, Y1: number, k: number) =>
  pts(P(X0, Y0, k), P(X1, Y0, k), P(X1, Y1, k), P(X0, Y1, k));
export const side = (X: number, Y0: number, Y1: number, k0: number, k1: number) =>
  pts(P(X, Y0, k0), P(X, Y0, k1), P(X, Y1, k1), P(X, Y1, k0));
export const flat = (X0: number, X1: number, Y: number, k0: number, k1: number) =>
  pts(P(X0, Y, k0), P(X1, Y, k0), P(X1, Y, k1), P(X0, Y, k1));

/** The k that's a fraction `u` of the real distance from k0 to k1. Things
 *  spaced evenly in the room are not evenly spaced in k. */
export const along = (k0: number, k1: number, u: number) => 1 / (1 / k0 + (1 / k1 - 1 / k0) * u);

/** A transform that lays a flat w × h drawing onto a face, given where three
 *  of its corners go. */
export function lay(origin: Pt, right: Pt, down: Pt, w: number, h: number): string {
  const m = [(right[0] - origin[0]) / w, (right[1] - origin[1]) / w, (down[0] - origin[0]) / h, (down[1] - origin[1]) / h];
  return `matrix(${m.map((n) => Math.round(n * 1e4) / 1e4).join(" ")} ${origin.join(" ")})`;
}
