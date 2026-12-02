import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans, userProfiles } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";

const copySchema = z.object({
  sourceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ date: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { date } = await context.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Format tanggal tujuan tidak valid." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = copySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Tanggal sumber tidak valid." }, { status: 400 });
    }

    const { sourceDate } = parsed.data;
    if (sourceDate === date) {
      return NextResponse.json(
        { error: "Tanggal sumber tidak boleh sama dengan tanggal tujuan." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const [sourcePlan] = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, sourceDate)))
      .limit(1);

    if (!sourcePlan) {
      return NextResponse.json(
        { error: "Belum ada menu di hari kemarin untuk disalin." },
        { status: 404 }
      );
    }

    const sourceItems = await db
      .select()
      .from(dailyPlanItems)
      .where(eq(dailyPlanItems.dailyPlanId, sourcePlan.id));

    if (sourceItems.length === 0) {
      return NextResponse.json(
        { error: "Menu hari kemarin masih kosong." },
        { status: 404 }
      );
    }

    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    let [targetPlan] = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, date)))
      .limit(1);

    if (!targetPlan) {
      const [created] = await db
        .insert(dailyPlans)
        .values({
          userId: user.id,
          planDate: date,
          dietMode: profile?.dietMode || sourcePlan.dietMode,
          targetKcal: profile?.targetKcal || sourcePlan.targetKcal,
          targetProteinG: profile?.targetProteinG || sourcePlan.targetProteinG,
          waterMlConsumed: 0,
        })
        .returning();
      targetPlan = created;
    }

    for (const item of sourceItems) {
      await db.insert(dailyPlanItems).values({
        dailyPlanId: targetPlan.id,
        mealId: item.mealId,
        slotType: item.slotType,
        carbScale: item.carbScale,
        proteinScale: item.proteinScale,
        isLocked: false,
        isConsumed: false,
      });
    }

    return NextResponse.json(
      {
        success: true,
        copiedCount: sourceItems.length,
        message: `${sourceItems.length} menu dari kemarin berhasil disalin ke hari ini.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/plans/:date/copy]", err);
    return NextResponse.json(
      { error: "Gagal menyalin menu dari kemarin." },
      { status: 500 }
    );
  }
}
