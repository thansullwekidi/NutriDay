import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans, userProfiles } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition } from "@/lib/nutrition";

const addItemSchema = z.object({
  mealId: z.string().uuid(),
  slotType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  carbScale: z.number().min(0.5).max(2.0).optional().default(1.0),
  proteinScale: z.number().min(0.5).max(2.0).optional().default(1.0),
  isConsumed: z.boolean().optional().default(false),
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
    return NextResponse.json({ error: "Format tanggal tidak valid." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = addItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data makanan tidak valid." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    let [plan] = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, date)))
      .limit(1);

    if (!plan) {
      const [created] = await db
        .insert(dailyPlans)
        .values({
          userId: user.id,
          planDate: date,
          dietMode: profile?.dietMode || "healthy",
          targetKcal: profile?.targetKcal || 2000,
          targetProteinG: profile?.targetProteinG || 90,
          waterMlConsumed: 0,
        })
        .returning();
      plan = created;
    }

    const [saved] = await db
      .insert(dailyPlanItems)
      .values({
        dailyPlanId: plan.id,
        mealId: parsed.data.mealId,
        slotType: parsed.data.slotType,
        carbScale: parsed.data.carbScale.toFixed(2),
        proteinScale: parsed.data.proteinScale.toFixed(2),
        isLocked: false,
        isConsumed: parsed.data.isConsumed,
      })
      .returning();

    const [meal] = await getHydratedMeals({
      includeUnpublished: true,
      mealIds: [saved.mealId],
    });

    return NextResponse.json(
      {
        item: {
          id: saved.id,
          slotType: saved.slotType,
          carbScale: Number(saved.carbScale),
          proteinScale: Number(saved.proteinScale),
          isLocked: saved.isLocked,
          isConsumed: saved.isConsumed,
          meal,
          macros: meal
            ? calculateMealNutrition(
                meal.ingredients,
                Number(saved.carbScale),
                Number(saved.proteinScale)
              )
            : null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/plans/:date/items]", err);
    return NextResponse.json(
      { error: "Gagal menambahkan makanan ke menu hari ini." },
      { status: 500 }
    );
  }
}
