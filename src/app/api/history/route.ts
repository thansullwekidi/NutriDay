import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition, getProgressStatus, sumMacros } from "@/lib/nutrition";

/**
 * Strictly real-time history based ONLY on actual user usage:
 * Only returns days where the user has actually marked at least 1 meal as consumed
 * OR logged water intake > 0. Never reports unconsumed/unstarted days.
 */
export async function GET(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const days = Math.min(30, Math.max(7, Number(searchParams.get("days") || 14)));

    const db = await ensureDbReady();
    const plans = await db
      .select()
      .from(dailyPlans)
      .where(eq(dailyPlans.userId, user.id))
      .orderBy(desc(dailyPlans.planDate))
      .limit(days);

    if (plans.length === 0) {
      return NextResponse.json({
        days,
        history: [],
        summary: { avgKcalPct: 0, adherenceDays: 0, totalDays: 0, streakDays: 0 },
      });
    }

    const planIds = plans.map((p) => p.id);
    const items = await db
      .select()
      .from(dailyPlanItems)
      .where(inArray(dailyPlanItems.dailyPlanId, planIds));

    const mealIds = Array.from(new Set(items.map((i) => i.mealId)));
    const hydratedMeals =
      mealIds.length > 0
        ? await getHydratedMeals({ includeUnpublished: true, mealIds })
        : [];
    const mealMap = new Map(hydratedMeals.map((m) => [m.id, m]));

    const itemsByPlan = new Map<string, typeof items>();
    for (const it of items) {
      const list = itemsByPlan.get(it.dailyPlanId) ?? [];
      list.push(it);
      itemsByPlan.set(it.dailyPlanId, list);
    }

    const history = plans
      .map((plan) => {
        const planItems = itemsByPlan.get(plan.id) ?? [];
        const allMacros = [];
        const consumedMacros = [];
        let consumedCount = 0;

        for (const it of planItems) {
          const meal = mealMap.get(it.mealId);
          if (!meal) continue;
          const m = calculateMealNutrition(
            meal.ingredients,
            Number(it.carbScale),
            Number(it.proteinScale)
          );
          allMacros.push(m);
          if (it.isConsumed) {
            consumedMacros.push(m);
            consumedCount++;
          }
        }

        // Strict real-time filter: skip days with zero actual consumption AND zero logged water
        if (consumedCount === 0 && plan.waterMlConsumed === 0) {
          return null;
        }

        const plannedTotals = sumMacros(allMacros);
        const consumedTotals = sumMacros(consumedMacros);
        const kcalStatus = getProgressStatus(consumedTotals.kcal, plan.targetKcal);

        return {
          planDate: plan.planDate,
          dietMode: plan.dietMode,
          targetKcal: plan.targetKcal,
          targetProteinG: plan.targetProteinG,
          waterMlConsumed: plan.waterMlConsumed,
          plannedKcal: plannedTotals.kcal,
          plannedProteinG: plannedTotals.protein,
          consumedKcal: consumedTotals.kcal,
          consumedProteinG: consumedTotals.protein,
          consumedSlots: consumedCount,
          totalSlots: planItems.length,
          kcalPct: kcalStatus.percentage,
          zone: kcalStatus.zone,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .reverse();

    // Compute consecutive daily active streak (ending today or yesterday in UTC+7/WIB tolerance)
    const activeDates = new Set(history.map((h) => h.planDate));
    const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const toIso = (d: Date) => d.toISOString().slice(0, 10);
    const todayIso = toIso(nowWib);
    const yesterdayIso = toIso(new Date(nowWib.getTime() - 24 * 60 * 60 * 1000));

    let streakDays = 0;
    let cursor = activeDates.has(todayIso)
      ? new Date(nowWib.getTime())
      : activeDates.has(yesterdayIso)
      ? new Date(nowWib.getTime() - 24 * 60 * 60 * 1000)
      : null;

    while (cursor && activeDates.has(toIso(cursor))) {
      streakDays++;
      cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
    }

    const adherenceDays = history.filter((h) => h.zone === "green").length;
    const avgKcalPct =
      history.length > 0
        ? Math.round(history.reduce((s, h) => s + h.kcalPct, 0) / history.length)
        : 0;

    return NextResponse.json({
      days,
      history,
      summary: {
        avgKcalPct,
        adherenceDays,
        totalDays: history.length,
        streakDays,
      },
    });
  } catch (err) {
    console.error("[GET /api/history]", err);
    return NextResponse.json({ error: "Gagal memuat riwayat nutrisi." }, { status: 500 });
  }
}
