import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiAdmin } from "@/lib/api";

// Delete an account (ADMIN only). You can't delete your own account, and you
// can't remove the last remaining user — that would lock everyone out.
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireApiAdmin();
  if (auth instanceof NextResponse) return auth;

  if (id === auth.user.id) {
    return NextResponse.json({ error: "You can't delete your own account." }, { status: 400 });
  }

  const count = await prisma.user.count();
  if (count <= 1) {
    return NextResponse.json({ error: "Can't delete the last account." }, { status: 400 });
  }

  try {
    await prisma.user.delete({ where: { id } });
  } catch (err) {
    const code = err instanceof Prisma.PrismaClientKnownRequestError ? err.code : null;
    // Posts and projects outlive their author's account, so they block this.
    if (code === "P2003") {
      return NextResponse.json(
        { error: "This account still owns posts or projects. Delete those first." },
        { status: 409 },
      );
    }
    // P2025: already gone, which is what was asked for.
    if (code !== "P2025") throw err;
  }
  return NextResponse.json({ ok: true });
}
