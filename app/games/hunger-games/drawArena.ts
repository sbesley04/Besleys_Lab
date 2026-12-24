import type { Inks } from "@/lib/useSheet";
import { GRID, radiusAt, type Biome, type GameParams, type TurnSnapshot } from "./engine";

// The arena as a mapmaker would ink it: a wash of color for the ground, a
// double line along the water, and a small drawing for each kind of country.
// The land never changes during a run, so it's drawn once and kept.

export const VIEW = 640;
const CELL = VIEW / GRID;

type Rgb = readonly [number, number, number];
const WASH: Record<Biome, { color: Rgb; strength: number }> = {
  water: { color: [88, 134, 164], strength: 0.5 },
  toxic_bog: { color: [122, 132, 52], strength: 0.5 },
  swamp: { color: [104, 130, 92], strength: 0.42 },
  plains: { color: [206, 184, 112], strength: 0.26 },
  forest: { color: [82, 124, 72], strength: 0.42 },
  hills: { color: [176, 142, 86], strength: 0.36 },
  mountain: { color: [128, 110, 94], strength: 0.44 },
  desert: { color: [226, 186, 104], strength: 0.44 },
  ruins: { color: [140, 122, 118], strength: 0.4 },
  cornucopia: { color: [206, 184, 112], strength: 0.26 },
};

/** The same number for the same spot every time, so the trees stay put. */
function chance(x: number, y: number, salt = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function wash(arena: Biome[][], night: boolean): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = tile.height = GRID;
  const ctx = tile.getContext("2d")!;
  const px = ctx.createImageData(GRID, GRID);
  // Each spot takes a little of its neighbors, the way wet color runs.
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const sum = [0, 0, 0, 0];
    let parts = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const near = arena[y + dy]?.[x + dx];
      if (!near) continue;
      const part = (dx ? 1 : 2) * (dy ? 1 : 2);
      parts += part;
      [...WASH[near].color, WASH[near].strength].forEach((v, i) => { sum[i] += v * part; });
    }
    const [r, g, b, strength] = sum.map((v) => v / parts);
    px.data.set([r, g, b, 255 * strength * (0.92 + chance(x, y, 5) * 0.16) * (night ? 0.45 : 1)], (y * GRID + x) * 4);
  }
  ctx.putImageData(px, 0, 0);
  return tile;
}

/** The paper with a biome's wash over it, as one solid color to fill shapes with. */
function washed(paper: string, { color, strength }: (typeof WASH)[Biome]): string {
  const dot = document.createElement("canvas");
  dot.width = dot.height = 1;
  const ctx = dot.getContext("2d")!;
  ctx.fillStyle = paper; ctx.fillRect(0, 0, 1, 1);
  ctx.globalAlpha = strength * 0.6; ctx.fillStyle = `rgb(${color.join()})`; ctx.fillRect(0, 0, 1, 1);
  return `rgb(${[...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].join()})`;
}

/** The line where `inside` stops being true, smoothed over the cells. */
function shoreline(arena: Biome[][], level: number): Path2D {
  const wet = (x: number, y: number) => {
    let sum = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      sum += arena[Math.max(0, Math.min(GRID - 1, y + dy))][Math.max(0, Math.min(GRID - 1, x + dx))] === "water" ? 1 : 0;
    }
    return sum / 9;
  };
  const field = arena.map((row, y) => row.map((_, x) => wet(x, y)));
  const path = new Path2D();
  const at = (n: number) => (n + 0.5) * CELL;
  for (let y = 0; y < GRID - 1; y++) for (let x = 0; x < GRID - 1; x++) {
    const [a, b, c, d] = [field[y][x], field[y][x + 1], field[y + 1][x + 1], field[y + 1][x]];
    const cut = (p: number, q: number) => (level - p) / (q - p);
    const hits: [number, number][] = [];
    if (a > level !== b > level) hits.push([at(x + cut(a, b)), at(y)]);
    if (b > level !== c > level) hits.push([at(x + 1), at(y + cut(b, c))]);
    if (d > level !== c > level) hits.push([at(x + cut(d, c)), at(y + 1)]);
    if (a > level !== d > level) hits.push([at(x), at(y + cut(a, d))]);
    for (let i = 0; i + 1 < hits.length; i += 2) { path.moveTo(...hits[i]); path.lineTo(...hits[i + 1]); }
  }
  return path;
}

type Glyph = (ctx: CanvasRenderingContext2D, r: (salt: number) => number, paper: string) => void;
const line = (ctx: CanvasRenderingContext2D, ...pts: number[]) => {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
};
const tuft: Glyph = (ctx) => { line(ctx, -4, -5, -1, 1); line(ctx, 0, -7, 0, 1); line(ctx, 4, -5, 1, 1); line(ctx, -7, 2.5, 7, 2.5); };

const GLYPH: Record<Biome, { every: number; often: number; draw: Glyph }> = {
  mountain: { every: 2, often: 0.75, draw: (ctx, r, paper) => {
    const h = 13 + r(1) * 9; const w = 8 + r(2) * 3;
    ctx.beginPath();
    ctx.moveTo(-w, 4); ctx.lineTo(-w * 0.35, -h * 0.55); ctx.lineTo(0, -h); ctx.lineTo(w * 0.45, -h * 0.42); ctx.lineTo(w, 4);
    ctx.fillStyle = paper; ctx.fill(); ctx.stroke();
    for (let i = 1; i < 5; i++) line(ctx, (w * i) / 5, -h + (h + 4) * (i / 5) * 0.96, (w * i) / 5 - 1.6, 1 - i * 0.4);
  } },
  hills: { every: 3, often: 0.7, draw: (ctx, r, paper) => {
    const w = 8 + r(1) * 4;
    ctx.beginPath(); ctx.moveTo(-w, 3); ctx.quadraticCurveTo(0, -13, w, 3);
    ctx.fillStyle = paper; ctx.fill(); ctx.stroke();
    for (let i = 1; i < 4; i++) line(ctx, i * 2.4, -4 + i * 1.5, i * 2.4 + 0.8, 0.6 + i * 0.4);
  } },
  forest: { every: 2, often: 0.68, draw: (ctx, r, paper) => {
    const s = 4 + r(1) * 1.8;
    line(ctx, 0, 0, 0, 4.4);
    ctx.beginPath();
    ctx.arc(-s * 0.55, -1.5, s * 0.62, Math.PI * 0.4, Math.PI * 1.45);
    ctx.arc(0, -s, s * 0.72, Math.PI * 1.1, Math.PI * 1.95);
    ctx.arc(s * 0.6, -1.5, s * 0.62, Math.PI * 1.55, Math.PI * 0.6);
    ctx.closePath();
    ctx.fillStyle = paper; ctx.fill(); ctx.stroke();
    line(ctx, s * 0.3, -s * 0.5, s * 0.9, 0); line(ctx, 0.2, -s * 0.2, s * 0.6, 1);
  } },
  swamp: { every: 3, often: 0.6, draw: tuft },
  toxic_bog: { every: 3, often: 0.72, draw: (ctx, r, paper) => {
    tuft(ctx, r, paper);
    for (const [x, y, s] of [[-7, -7, 1.6], [6, -9, 2.2], [9, -4, 1.2]]) { ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.stroke(); }
  } },
  plains: { every: 4, often: 0.45, draw: (ctx) => { line(ctx, -3, -2, -1.2, 1); line(ctx, 0, -3.6, 0, 1); line(ctx, 3, -2, 1.2, 1); } },
  desert: { every: 2, often: 0.75, draw: (ctx, r) => {
    for (let i = 0; i < 4; i++) ctx.fillRect(r(i) * 18 - 9, r(i + 9) * 12 - 6, 1.3, 1.3);
    if (r(20) > 0.8) { ctx.beginPath(); ctx.moveTo(-9, 2); ctx.quadraticCurveTo(-3, -5, 9, 2); ctx.stroke(); }
  } },
  water: { every: 4, often: 0.5, draw: (ctx) => {
    for (const [x, y] of [[-4, 0], [3, 4]]) { ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.quadraticCurveTo(x - 2.5, y - 2.6, x, y); ctx.quadraticCurveTo(x + 2.5, y + 2.6, x + 5, y); ctx.stroke(); }
  } },
  ruins: { every: 3, often: 0.8, draw: (ctx, r, paper) => {
    ctx.fillStyle = paper;
    if (r(3) > 0.5) { ctx.fillRect(-5, -6, 10, 9); line(ctx, -5, 3, -5, -6, -1.5, -6, -1.5, -3, 2, -3, 2, -6, 5, -4, 5, 3); }
    else for (const x of [-5, 0, 5]) { const h = 5 + r(x + 9) * 6; ctx.fillRect(x - 1.4, 3 - h, 2.8, h); ctx.strokeRect(x - 1.4, 3 - h, 2.8, h); }
  } },
  cornucopia: { every: 1, often: 0, draw: () => {} },
};

/** The horn in the middle, where they all start. */
function horn(ctx: CanvasRenderingContext2D, inks: Inks) {
  ctx.save();
  ctx.translate(VIEW / 2, VIEW / 2);
  ctx.fillStyle = inks.warm;
  ctx.strokeStyle = inks.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(9, -8);
  ctx.quadraticCurveTo(-4, -9, -9, 0);
  ctx.quadraticCurveTo(-13, 6, -8, 9);
  ctx.quadraticCurveTo(-8, 5, -3, 5);
  ctx.quadraticCurveTo(4, 5, 9, 6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(9, -1, 3.2, 7, 0, 0, 7);
  ctx.fillStyle = inks.grid ? "#03060a" : inks.ink; ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** Everything that stays put, at `scale` canvas pixels to the unit. */
export function drawLand(arena: Biome[][], inks: Inks, scale: number): HTMLCanvasElement {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = Math.round(VIEW * scale);
  const ctx = sheet.getContext("2d")!;
  ctx.scale(scale, scale);
  const paper = inks.grid ? "#050c12" : inks.paper;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, VIEW, VIEW);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(wash(arena, inks.grid), 0, 0, VIEW, VIEW);

  ctx.strokeStyle = ctx.fillStyle = inks.grid ? inks.accent : inks.ink;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.globalAlpha = 0.75; ctx.lineWidth = 1.3;
  ctx.stroke(shoreline(arena, 0.45));
  ctx.globalAlpha = 0.35; ctx.lineWidth = 0.8;
  ctx.stroke(shoreline(arena, 0.8));

  const flesh = new Map((Object.keys(WASH) as Biome[]).map((b) => [b, washed(paper, WASH[b])]));
  ctx.lineWidth = 0.9;
  for (let y = 1; y < GRID - 1; y++) for (let x = 1; x < GRID - 1; x++) {
    const biome = arena[y][x];
    const { every, often, draw } = GLYPH[biome];
    if (y % every !== 0 || (x + (y / every) % 2) % every !== 0 || chance(x, y) > often) continue;
    if (Math.hypot(x - GRID / 2, y - GRID / 2) < 2.6) continue;
    ctx.save();
    ctx.translate((x + 0.2 + chance(x, y, 1) * 0.6) * CELL, (y + 0.2 + chance(x, y, 2) * 0.6) * CELL);
    ctx.globalAlpha = 0.62;
    ctx.strokeStyle = inks.grid ? inks.accent : inks.ink;
    ctx.fillStyle = inks.grid ? inks.accent : inks.ink;
    draw(ctx, (salt) => chance(x, y, salt + 3), flesh.get(biome)!);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  horn(ctx, inks);
  return sheet;
}

// --- what changes -----------------------------------------------------------

function safePath(params: GameParams, radius: number): Path2D {
  const path = new Path2D();
  const c = VIEW / 2;
  const r = radius * CELL;
  if (params.borderShape === "circle") path.arc(c, c, r, 0, Math.PI * 2);
  else if (params.borderShape === "north_south") path.rect(0, c - r, VIEW, r * 2);
  else path.rect(c - r, c - r, r * 2, r * 2);
  return path;
}

export interface Piece { name: string; mark: string; x: number; y: number; alive: boolean; fell: boolean; yours: boolean; picked: boolean; named: boolean; health: number }

/** Where each piece goes, nudged so that no two cover each other. */
export function spread<T extends { x: number; y: number }>(pieces: T[], gap: number): T[] {
  const out = pieces.map((p) => ({ ...p, x: (p.x + 0.5) * CELL, y: (p.y + 0.5) * CELL }));
  for (let pass = 0; pass < 12; pass++) for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
    const [a, b] = [out[i], out[j]];
    let [dx, dy] = [b.x - a.x, b.y - a.y];
    const d = Math.hypot(dx, dy);
    if (d >= gap) continue;
    if (d < 0.01) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j); }
    const push = (gap - d) / 2 / (Math.hypot(dx, dy) || 1);
    a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
  }
  for (const p of out) { p.x = Math.max(12, Math.min(VIEW - 12, p.x)); p.y = Math.max(12, Math.min(VIEW - 12, p.y)); }
  return out;
}

export interface Scene {
  snapshot: TurnSnapshot;
  params: GameParams;
  pieces: Piece[];
  /** Pairs of names: who is with whom, and who fought this turn. */
  bonds: [string, string][];
  fights: [string, string][];
  graves: { x: number; y: number }[];
  /** How much bigger to draw the people, for a map the size of a phone. */
  big: number;
}

export function drawScene(ctx: CanvasRenderingContext2D, inks: Inks, land: HTMLCanvasElement, { snapshot, params, pieces, bonds, fights, graves, big }: Scene) {
  ctx.drawImage(land, 0, 0, VIEW, VIEW);
  if (snapshot.isNight) { ctx.fillStyle = "rgba(16, 24, 52, 0.36)"; ctx.fillRect(0, 0, VIEW, VIEW); }

  const cross = (x: number, y: number, s: number) => { ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke(); };

  // The ground you can't stand on, and a dashed line for where it stops next.
  if (snapshot.safeRadius < GRID) {
    const outside = new Path2D();
    outside.rect(0, 0, VIEW, VIEW);
    outside.addPath(safePath(params, snapshot.safeRadius));
    ctx.save();
    ctx.clip(outside, "evenodd");
    ctx.globalAlpha = 0.24; ctx.fillStyle = inks.danger; ctx.fillRect(0, 0, VIEW, VIEW);
    ctx.globalAlpha = 0.42; ctx.strokeStyle = inks.danger; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let d = -VIEW; d < VIEW; d += 9) { ctx.moveTo(d, VIEW); ctx.lineTo(d + VIEW, 0); }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = inks.danger; ctx.lineWidth = 2.2;
    ctx.stroke(safePath(params, snapshot.safeRadius));
  }
  const next = radiusAt(params, snapshot.turn + 1);
  if (next < snapshot.safeRadius && snapshot.aliveCount > 1) {
    ctx.save();
    ctx.setLineDash([6, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = inks.danger;
    ctx.stroke(safePath(params, next));
    ctx.restore();
  }

  if (snapshot.hazard) {
    const { x, y, radius } = snapshot.hazard;
    const [cx, cy, r] = [(x + 0.5) * CELL, (y + 0.5) * CELL, (radius + 0.5) * CELL];
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - r, cy - r, r * 2, r * 2);
    ctx.globalAlpha = 0.3; ctx.fillStyle = inks.warm; ctx.fill();
    ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.strokeStyle = inks.warm; ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = inks.grid ? inks.danger : inks.ink;
  ctx.globalAlpha = 0.5; ctx.lineWidth = 1.6;
  for (const g of graves) cross((g.x + 0.5) * CELL, (g.y + 0.5) * CELL, 4);
  ctx.globalAlpha = 1;

  const at = new Map(pieces.map((p) => [p.name, p]));
  const join = (pairs: [string, string][]) => { ctx.beginPath(); for (const [a, b] of pairs) { const [p, q] = [at.get(a), at.get(b)]; if (p && q) { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); } } ctx.stroke(); };
  ctx.strokeStyle = inks.grid ? inks.accent : inks.ink; ctx.lineWidth = 1.6; ctx.setLineDash([2, 4]);
  join(bonds);
  ctx.setLineDash([]); ctx.strokeStyle = inks.danger; ctx.lineWidth = 3;
  join(fights);

  ctx.textAlign = "center";
  const order = [...pieces].sort((a, b) => Number(a.yours) - Number(b.yours) || Number(a.picked) - Number(b.picked));
  const face = getComputedStyle(ctx.canvas).fontFamily;
  for (const p of order) {
    const r = (p.yours ? 13 : 11) * big;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = p.yours ? inks.accent : p.fell ? inks.danger : inks.grid ? "#03060a" : inks.paper;
    ctx.fill();
    ctx.lineWidth = p.picked ? 3 : 1.6;
    ctx.strokeStyle = p.picked && !p.yours ? inks.accent : inks.grid ? inks.accent : inks.ink;
    ctx.stroke();
    // How much of the rim is left is how much of them is left.
    if (p.alive && p.health < 100) {
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 3.2, -Math.PI / 2, -Math.PI / 2 + (p.health / 100) * Math.PI * 2);
      ctx.lineWidth = 2.4; ctx.strokeStyle = p.health < 35 ? inks.danger : inks.grid ? inks.accent : inks.ink;
      ctx.stroke();
    }
    ctx.fillStyle = p.yours || p.fell ? (inks.grid ? "#03060a" : inks.paper) : inks.grid ? inks.accent : inks.ink;
    ctx.font = `700 ${(p.yours ? 13 : 11.5) * big}px ${face}`;
    ctx.textBaseline = "middle";
    ctx.fillText(p.mark, p.x, p.y + 0.5);
    if (p.named || p.yours || p.picked || p.fell) {
      ctx.font = `600 ${13 * big}px ${face}`;
      const below = p.y < VIEW - 40;
      const w = ctx.measureText(p.name).width / 2;
      const x = Math.max(w + 5, Math.min(VIEW - w - 5, p.x));
      const y = p.y + (below ? r + 13 * big : -r - 12 * big);
      ctx.lineWidth = 4; ctx.lineJoin = "round";
      ctx.strokeStyle = inks.grid ? "#03060a" : inks.paper; ctx.strokeText(p.name, x, y);
      ctx.fillStyle = p.fell ? inks.danger : inks.grid ? inks.accent : inks.ink; ctx.fillText(p.name, x, y);
    }
  }
}

/** Two letters for each name, and no two alike. */
export function marksFor(names: string[]): Map<string, string> {
  const used = new Set<string>();
  const marks = new Map<string, string>();
  for (const name of names) {
    const letters = name.replace(/[^\p{L}\p{N}]/gu, "") || "?";
    const tries = [...letters.slice(1)].map((l) => letters[0].toUpperCase() + l.toLowerCase());
    const mark = tries.find((t) => !used.has(t)) ?? Array.from({ length: 24 }, (_, i) => `${letters[0].toUpperCase()}${i + 1}`).find((t) => !used.has(t))!;
    used.add(mark);
    marks.set(name, mark);
  }
  return marks;
}
