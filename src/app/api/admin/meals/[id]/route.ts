import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { meals } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const updateMealSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  prepTimeMin: z.number().int().min(1).max(240).optional(),
  budgetTier: z.enum(["economical", "standard", "premium"]).optional(),
  coachTip: z.string().nullable().optional(),
  isPublished: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
  }
  try {
    const body = await req.json();
    const parsed = updateMealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Data update tidak valid." }, { status: 400 });
    }

    const db = await ensureDbReady();
    const [updated] = await db
      .update(meals)
      .set(parsed.data)
      .where(eq(meals.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Menu tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ meal: updated });
  } catch (err) {
    console.error("[PATCH /api/admin/meals/:id]", err);
    return NextResponse.json({ error: "Gagal memperbarui menu." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "ID menu tidak valid." }, { status: 400 });
  }
  try {
    const db = await ensureDbReady();
    await db.delete(meals).where(eq(meals.id, id));
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/admin/meals/:id]", err);
    return NextResponse.json(
      { error: "Menu tidak dapat dihapus karena sedang digunakan pada rencana harian." },
      { status: 409 }
    );
  }
}
