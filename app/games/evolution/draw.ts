import type { Creature, World } from "./engine";
import type { Inks } from "@/lib/useSheet";

// The field and the animals in it. You can read an animal by looking: a big
// body is size, a long tail is speed, and big eyes are sense.

export const VIEW = 480;
/** Where each one was last time, so it can face the way it's going. */
export type Headings = Map<number, { x: number; y: number; angle: number }>;

const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

export function heading(seen: Headings, c: Creature): number {
  const was = seen.get(c.id);
  const [dx, dy] = was ? [c.x - was.x, c.y - was.y] : [50 - c.x, 50 - c.y];
  // A jump is a new day, not a direction.
  const angle = was && Math.hypot(dx, dy) < 0.05 ? was.angle : Math.hypot(dx, dy) > 12 ? Math.atan2(50 - c.y, 50 - c.x) : Math.atan2(dy, dx);
  const turned = was && Math.hypot(dx, dy) <= 12 ? was.angle + Math.atan2(Math.sin(angle - was.angle), Math.cos(angle - was.angle)) * 0.3 : angle;
  seen.set(c.id, { x: c.x, y: c.y, angle: turned });
  return turned;
}

export function drawAnimal(ctx: CanvasRenderingContext2D, inks: Inks, c: Pick<Creature, "traits" | "eaten">, x: number, y: number, angle: number, k = 1, swing = 0) {
  const { speed, size, sense } = c.traits;
  const r = (3.6 + size * 5) * k;
  const lean = Math.min(1, Math.max(0, (speed - size + 1.5) / 3));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = inks.ink;
  ctx.lineCap = "round";
  ctx.lineWidth = 1.3 * k;
  ctx.globalAlpha = 0.75;
  // tail
  const tail = (2 + speed * 8) * k;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.quadraticCurveTo(-r - tail * 0.5, swing * 5 * k, -r - tail, -swing * 4 * k);
  ctx.stroke();
  // body
  ctx.globalAlpha = 1;
  ctx.fillStyle = inks.grid ? mix([255, 60, 160], [60, 210, 255], lean) : mix([176, 74, 56], [64, 122, 172], lean);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * (1 + speed * 0.12), r * (1 - speed * 0.07), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = (c.eaten >= 2 ? 2 : 1) * k;
  if (c.eaten >= 2) ctx.strokeStyle = inks.grid ? "#ffb020" : "#c9982f";
  ctx.stroke();
  // eyes
  const eye = (0.6 + sense * 1.7) * Math.min(1, 0.55 + size * 0.45) * k;
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#fffdf4";
    ctx.beginPath();
    ctx.arc(r * 0.62, side * r * 0.5, eye, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1c1812";
    ctx.beginPath();
    ctx.arc(r * 0.62 + eye * 0.35, side * r * 0.5, eye * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawField(ctx: CanvasRenderingContext2D, inks: Inks, world: World, seen: Headings, chosen: number | null) {
  const s = VIEW / world.params.fieldSize;
  ctx.fillStyle = inks.paper;
  ctx.fillRect(0, 0, VIEW, VIEW);

  for (const f of world.food) {
    const [x, y] = [f.x * s, f.y * s];
    if (f.eaten) { ctx.globalAlpha = 0.18; ctx.fillStyle = inks.ink; ctx.beginPath(); ctx.arc(x, y, 1, 0, 7); ctx.fill(); ctx.globalAlpha = 1; continue; }
    ctx.fillStyle = inks.grid ? "#a6ff4d" : "#5f8f4a";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * 2.5, y - 1.5, 3.1, 1.6, side * -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(x - 0.5, y - 1, 1, 4);
  }

  for (const c of world.creatures) {
    const [x, y] = [c.x * s, c.y * s];
    if (!c.alive) {
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = inks.ink;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3);
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    if (c.id === chosen) {
      ctx.fillStyle = inks.accent;
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.arc(x, y, c.traits.sense * 22 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = inks.accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    drawAnimal(ctx, inks, c, x, y, heading(seen, c), 1, Math.sin(world.tick * 0.5 * c.traits.speed + c.id));
  }
}
