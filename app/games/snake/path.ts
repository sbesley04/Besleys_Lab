import type { GameState, Point } from "./engine.ts";

// The snake as an SVG path, `t` of the way (0 to 1) from the last step to this
// one. The head end is short of its cell by 1 - t and the tail end is that far
// back towards the cell it just left.
//
// On the open board a snake can be in two places at once. Where two joints are
// on opposite edges, the line runs off one side and starts again on the other.

/** Which way b is from a, one step, allowing for the edges being joined. */
function towards(a: Point, b: Point): Point {
  const one = (d: number) => (Math.abs(d) > 1 ? -Math.sign(d) : d);
  return { x: one(b.x - a.x), y: one(b.y - a.y) };
}

const r = (n: number) => Math.round(n * 1000) / 1000;
const at = (p: Point) => `${r(p.x + 0.5)} ${r(p.y + 0.5)}`;
const step = (p: Point, d: Point, by: number): Point => ({ x: p.x + d.x * by, y: p.y + d.y * by });

export function snakePath(state: Pick<GameState, "snake" | "wake">, t: number): { d: string; head: Point; tails: [string, string] } {
  const { snake, wake } = state;
  const joints = [...snake, wake ?? snake[snake.length - 1]];

  const line = (from: number): string => {
    const first = towards(joints[from + 1], joints[from]);
    let p = joints[from];
    // Only the head is still on its way.
    let d = `M${at(from === 0 ? step(p, first, t - 1) : p)}`;
    for (let i = from + 1; i < joints.length; i++) {
      const q = joints[i];
      const dir = towards(q, p); // from the tail side to the head side
      const last = i === joints.length - 1;
      const wrapped = Math.abs(p.x - q.x) > 1 || Math.abs(p.y - q.y) > 1;
      if (last) {
        d += `L${at(step(p, dir, t - 1))}`;
      } else if (wrapped) {
        d += `L${at(step(p, dir, -1))}M${at(step(q, dir, 1))}L${at(q)}`;
      } else {
        d += `L${at(q)}`;
      }
      p = q;
    }
    return d;
  };

  const lead = towards(joints[1], joints[0]);
  const c = step(snake[0], lead, t - 1);
  // The body, then the last three joints and the last two, drawn narrower.
  return {
    d: line(0),
    head: { x: r(c.x + 0.5), y: r(c.y + 0.5) },
    tails: [line(Math.max(0, joints.length - 3)), line(Math.max(0, joints.length - 2))],
  };
}
