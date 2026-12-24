import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession } from "@/lib/api";
import { MAX_SIM_RUNS } from "@/lib/saves";
import { giftsProblem, rosterProblems, type RosterPlayer } from "@/app/games/hunger-games/roster";

const MAX_DB_INT = 2_147_483_647;

// Recorded Hunger Games runs. The engine is deterministic, so a run is just
// its seed, its cast, and anything sent in, plus a summary. Replaying works the
// same game out again. The `roster` column holds the cast alone, or
// { players, gifts } when there were gifts.
//   GET  /api/simulations → my recent runs (summaries)
//   POST /api/simulations → record a run { seed, players, gifts?, winner, turns }

export async function GET() {
  const auth = await requireApiSession();
  if (auth instanceof NextResponse) return auth;

  const runs = await prisma.simulationRun.findMany({
    where: { userId: auth.user.id },
    select: { id: true, seed: true, winner: true, turns: true, players: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: MAX_SIM_RUNS,
  });
  return NextResponse.json(runs);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiSession();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });

  const seed = Number(body.seed);
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_DB_INT)
    return NextResponse.json({ error: "Invalid seed." }, { status: 400 });

  const players = body.players as RosterPlayer[];
  const errors = rosterProblems(players);
  if (errors.length)
    return NextResponse.json({ error: errors.slice(0, 3).join(" ") }, { status: 400 });

  const gifts = body.gifts ?? [];
  if (giftsProblem(gifts, players)) return NextResponse.json({ error: "Those gifts don't make sense." }, { status: 400 });

  const winner = typeof body.winner === "string" ? body.winner.slice(0, 60) : null;
  const turns = Number.isInteger(body.turns)
    ? Math.min(MAX_DB_INT, Math.max(0, body.turns as number))
    : 0;

  const run = await prisma.simulationRun.create({
    data: {
      userId: auth.user.id,
      seed,
      roster: JSON.stringify(gifts.length ? { players, gifts } : players),
      winner,
      turns,
      players: players.length,
    },
  });

  // Prune old runs beyond the cap so the table can't grow unbounded.
  const excess = await prisma.simulationRun.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: "desc" },
    skip: MAX_SIM_RUNS,
    select: { id: true },
  });
  if (excess.length) {
    await prisma.simulationRun.deleteMany({ where: { id: { in: excess.map((r) => r.id) } } });
  }

  return NextResponse.json({ id: run.id, createdAt: run.createdAt });
}
