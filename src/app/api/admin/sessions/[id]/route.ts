import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { sessions } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getAuthUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "ID sesi tidak valid." }, { status: 400 });
  }

  try {
    const db = await ensureDbReady();
    const [revoked] = await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.id, id), isNull(sessions.revokedAt)))
      .returning({ id: sessions.id });

    if (!revoked) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau sudah dicabut." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/admin/sessions/:id]", err);
    return NextResponse.json({ error: "Gagal mencabut sesi." }, { status: 500 });
  }
}
