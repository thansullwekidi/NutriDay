import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition } from "@/lib/nutrition";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const patchItemSchema = z.object({
  mealId: z.string().uuid().optional(),
  carbScale: z.number().min(0.5).max(2.0).optional(),
  proteinScale: z.number().min(0.5).max(2.0).optional(),
  isLocked: z.boolean().optional(),
  isConsumed: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ date: string; itemId: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { date, itemId } = await context.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !UUID_RE.test(itemId)) {
    return NextResponse.json({ error: "Parameter tanggal atau ID tidak valid." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = patchItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data perubahan tidak valid." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const [plan] = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, date)))
      .limit(1);

    if (!plan) {
      return NextResponse.json({ error: "Rencana harian tidak ditemukan." }, { status: 404 });
    }

    const [existingItem] = await db
      .select()
      .from(dailyPlanItems)
      .where(
        and(eq(dailyPlanItems.id, itemId), eq(dailyPlanItems.dailyPlanId, plan.id))
      )
      .limit(1);

    if (!existingItem) {
      return NextResponse.json({ error: "Slot menu tidak ditemukan." }, { status: 404 });
    }

    const updates: Partial<typeof dailyPlanItems.$inferInsert> = {};
    if (parsed.data.mealId !== undefined) updates.mealId = parsed.data.mealId;
    if (parsed.data.carbScale !== undefined)
      updates.carbScale = parsed.data.carbScale.toFixed(2);
    if (parsed.data.proteinScale !== undefined)
      updates.proteinScale = parsed.data.proteinScale.toFixed(2);
    if (parsed.data.isLocked !== undefined) updates.isLocked = parsed.data.isLocked;
    if (parsed.data.isConsumed !== undefined) updates.isConsumed = parsed.data.isConsumed;

    const [updated] = await db
      .update(dailyPlanItems)
      .set(updates)
      .where(eq(dailyPlanItems.id, itemId))
      .returning();

    const [meal] = await getHydratedMeals({
      includeUnpublished: true,
      mealIds: [updated.mealId],
    });

    return NextResponse.json({
      item: {
        id: updated.id,
        slotType: updated.slotType,
        carbScale: Number(updated.carbScale),
        proteinScale: Number(updated.proteinScale),
        isLocked: updated.isLocked,
        isConsumed: updated.isConsumed,
        meal,
        macros: meal
          ? calculateMealNutrition(
              meal.ingredients,
              Number(updated.carbScale),
              Number(updated.proteinScale)
            )
          : null,
      },
    });
  } catch (err) {
    console.error("[PATCH /api/plans/:date/items/:itemId]", err);
    return NextResponse.json({ error: "Gagal memperbarui slot menu." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ date: string; itemId: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { date, itemId } = await context.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !UUID_RE.test(itemId)) {
    return NextResponse.json({ error: "Parameter tanggal atau ID tidak valid." }, { status: 400 });
  }

  try {
    const db = await ensureDbReady();
    const [plan] = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, date)))
      .limit(1);

    if (!plan) {
      return NextResponse.json({ error: "Rencana harian tidak ditemukan." }, { status: 404 });
    }

    await db
      .delete(dailyPlanItems)
      .where(and(eq(dailyPlanItems.id, itemId), eq(dailyPlanItems.dailyPlanId, plan.id)));

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[DELETE /api/plans/:date/items/:itemId]", err);
    return NextResponse.json({ error: "Gagal menghapus makanan." }, { status: 500 });
  }
}
