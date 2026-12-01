import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlans, userProfiles } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";

const waterSchema = z.object({
  deltaMl: z.number().int().min(-5000).max(5000).optional(),
  waterMlConsumed: z.number().int().min(0).max(15000).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ date: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { date } = await context.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Format tanggal tidak valid." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = waterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Nilai hidrasi tidak valid." }, { status: 400 });
    }

    const db = await ensureDbReady();
    let [plan] = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, date)))
      .limit(1);

    if (!plan) {
      const [profile] = await db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.userId, user.id))
        .limit(1);

      const initialWater = Math.max(
        0,
        Math.min(15000, parsed.data.waterMlConsumed ?? parsed.data.deltaMl ?? 0)
      );

      const [created] = await db
        .insert(dailyPlans)
        .values({
          userId: user.id,
          planDate: date,
          dietMode: profile?.dietMode || "healthy",
          targetKcal: profile?.targetKcal || 2000,
          targetProteinG: profile?.targetProteinG || 90,
          waterMlConsumed: initialWater,
        })
        .returning();

      return NextResponse.json({
        planDate: created.planDate,
        waterMlConsumed: created.waterMlConsumed,
      });
    }

    const nextWater =
      parsed.data.waterMlConsumed !== undefined
        ? parsed.data.waterMlConsumed
        : Math.max(0, Math.min(15000, plan.waterMlConsumed + (parsed.data.deltaMl ?? 0)));

    const [updated] = await db
      .update(dailyPlans)
      .set({ waterMlConsumed: nextWater })
      .where(eq(dailyPlans.id, plan.id))
      .returning();

    return NextResponse.json({
      planDate: updated.planDate,
      waterMlConsumed: updated.waterMlConsumed,
    });
  } catch (err) {
    console.error("[PATCH /api/plans/:date/water]", err);
    return NextResponse.json({ error: "Gagal memperbarui hidrasi." }, { status: 500 });
  }
}
