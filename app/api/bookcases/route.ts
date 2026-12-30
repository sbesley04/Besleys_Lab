import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiStaff } from "@/lib/api";
import { MAX_BOOKCASES } from "@/lib/library";

// Bookcase pages (staff).
//   GET  /api/bookcases → all cases (idx + name)
//   POST /api/bookcases → add the next case, or rename one { idx, name }
//   DELETE /api/bookcases?idx=N → take away a case with nothing in it

export async function GET() {
  const auth = await requireApiStaff();
  if (auth instanceof NextResponse) return auth;

  const cases = await prisma.bookcase.findMany({ orderBy: { idx: "asc" } });
  return NextResponse.json(cases);
}

export async function POST(req: NextRequest) {
  const auth = await requireApiStaff();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 40) : "";

  if (body.idx !== undefined && !Number.isInteger(body.idx)) {
    return NextResponse.json({ error: "Bookcase index must be a whole number." }, { status: 400 });
  }

  // Rename an existing case.
  if (Number.isInteger(body.idx)) {
    if (body.idx < 0 || body.idx >= MAX_BOOKCASES) {
      return NextResponse.json(
        { error: `Bookcase must be between 0 and ${MAX_BOOKCASES - 1}.` },
        { status: 400 },
      );
    }
    const bookcase = await prisma.bookcase.upsert({
      where: { idx: body.idx },
      update: { name },
      create: { idx: body.idx, name },
    });
    return NextResponse.json(bookcase);
  }

  // Create the next case.
  // The next one after every case on screen. The first is always there, and a
  // book or a plant can be in one that has no row of its own.
  const by = { orderBy: { bookcase: "desc" }, select: { bookcase: true } } as const;
  const [row, book, decor] = await Promise.all([
    prisma.bookcase.findFirst({ orderBy: { idx: "desc" } }),
    prisma.book.findFirst(by),
    prisma.shelfDecorItem.findFirst(by),
  ]);
  const idx = Math.max(0, row?.idx ?? 0, book?.bookcase ?? 0, decor?.bookcase ?? 0) + 1;
  if (idx >= MAX_BOOKCASES)
    return NextResponse.json({ error: `At most ${MAX_BOOKCASES} bookcases.` }, { status: 400 });

  const bookcase = await prisma.bookcase.create({ data: { idx, name } });
  return NextResponse.json(bookcase, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiStaff();
  if (auth instanceof NextResponse) return auth;

  const idx = Number(req.nextUrl.searchParams.get("idx") ?? NaN);
  if (!Number.isInteger(idx)) return NextResponse.json({ error: "Which bookcase?" }, { status: 400 });

  const [books, decor] = await Promise.all([
    prisma.book.count({ where: { bookcase: idx } }),
    prisma.shelfDecorItem.count({ where: { bookcase: idx } }),
  ]);
  if (books + decor > 0) {
    return NextResponse.json({ error: "Move or remove what's on its shelves first." }, { status: 409 });
  }
  await prisma.bookcase.deleteMany({ where: { idx } });
  return NextResponse.json({ ok: true });
}
