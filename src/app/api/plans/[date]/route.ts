import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition, sumMacros, type SlotType } from "@/lib/nutrition";

const SLOT_ORDER: Record<string, number> = {
  breakfast: 1,
  lunch: 2,
  dinner: 3,
  snack: 4,
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ date: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const { date } = await context.params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Format tanggal harus YYYY-MM-DD." }, { status: 400 });
  }

  const db = await ensureDbReady();
  const [plan] = await db
    .select()
    .from(dailyPlans)
    .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, date)))
    .limit(1);

  if (!plan) {
    return NextResponse.json({ plan: null });
  }

  const rawItems = await db
    .select()
    .from(dailyPlanItems)
    .where(eq(dailyPlanItems.dailyPlanId, plan.id));

  const hydratedMeals = await getHydratedMeals({
    includeUnpublished: true,
    mealIds: rawItems.map((i) => i.mealId),
  });
  const mealMap = new Map(hydratedMeals.map((m) => [m.id, m]));

  const items = rawItems
    .map((row) => {
      const meal = mealMap.get(row.mealId);
      if (!meal) return null;
      const carbScale = Number(row.carbScale);
      const proteinScale = Number(row.proteinScale);
      return {
        id: row.id,
        slotType: row.slotType as SlotType,
        carbScale,
        proteinScale,
        isLocked: row.isLocked,
        isConsumed: row.isConsumed,
        meal,
        macros: calculateMealNutrition(meal.ingredients, carbScale, proteinScale),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => (SLOT_ORDER[a.slotType] ?? 99) - (SLOT_ORDER[b.slotType] ?? 99));

  const totals = sumMacros(items.map((i) => i.macros));

  return NextResponse.json({
    plan: {
      id: plan.id,
      planDate: plan.planDate,
      dietMode: plan.dietMode,
      targetKcal: plan.targetKcal,
      targetProteinG: plan.targetProteinG,
      waterMlConsumed: plan.waterMlConsumed,
      items,
      totals,
    },
  });
}
