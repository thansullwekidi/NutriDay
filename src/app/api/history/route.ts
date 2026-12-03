import { NextResponse } from "next/server";
import { and, desc, eq, inArray, lte } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition, getProgressStatus, sumMacros } from "@/lib/nutrition";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function shiftIso(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
}

/**
 * Strictly real-time history based ONLY on actual user usage:
 * Only returns days where the user has actually marked at least 1 meal as consumed
 * OR logged water intake > 0. Never reports unconsumed/unstarted or future days.
 */
export async function GET(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const days = Math.min(30, Math.max(7, Number(searchParams.get("days") || 14)));

    // Use client local date when valid (supports WIB/WITA/WIT seamlessly), fallback to WIB (UTC+7)
    const todayParam = searchParams.get("today");
    const todayIso =
      todayParam && ISO_DATE_RE.test(todayParam)
        ? todayParam
        : new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const db = await ensureDbReady();
    // Query up to 365 days up to todayIso so future planned menus or 7-day chart filters never cut off streaks
    const allPlansUpToToday = await db
      .select()
      .from(dailyPlans)
      .where(and(eq(dailyPlans.userId, user.id), lte(dailyPlans.planDate, todayIso)))
      .orderBy(desc(dailyPlans.planDate))
      .limit(365);

    if (allPlansUpToToday.length === 0) {
      return NextResponse.json({
        days,
        history: [],
        summary: {
          avgKcalPct: 0,
          adherenceDays: 0,
          totalDays: 0,
          streakDays: 0,
          recentActiveDates: [],
        },
      });
    }

    const allPlanIds = allPlansUpToToday.map((p) => p.id);
    const allItems = await db
      .select({
        dailyPlanId: dailyPlanItems.dailyPlanId,
        isConsumed: dailyPlanItems.isConsumed,
      })
      .from(dailyPlanItems)
      .where(inArray(dailyPlanItems.dailyPlanId, allPlanIds));

    const consumedPlanIds = new Set<string>();
    for (const it of allItems) {
      if (it.isConsumed) consumedPlanIds.add(it.dailyPlanId);
    }

    // Active dates: at least 1 consumed meal OR logged water > 0
    const activePlans = allPlansUpToToday.filter(
      (p) => consumedPlanIds.has(p.id) || p.waterMlConsumed > 0
    );

    const activeDates = new Set(activePlans.map((p) => p.planDate));
    const yesterdayIso = shiftIso(todayIso, -1);

    // Consecutive daily active streak ending today (or yesterday if user hasn't checked in yet today)
    let streakDays = 0;
    let cursorIso: string | null = activeDates.has(todayIso)
      ? todayIso
      : activeDates.has(yesterdayIso)
      ? yesterdayIso
      : null;

    while (cursorIso && activeDates.has(cursorIso)) {
      streakDays++;
      cursorIso = shiftIso(cursorIso, -1);
    }

    const recentActiveDates = activePlans.slice(0, 14).map((p) => p.planDate);

    // Limit detailed nutrition hydration to the requested window (7 / 14 / 30 active days)
    const windowPlans = activePlans.slice(0, days);
    if (windowPlans.length === 0) {
      return NextResponse.json({
        days,
        history: [],
        summary: {
          avgKcalPct: 0,
          adherenceDays: 0,
          totalDays: 0,
          streakDays,
          recentActiveDates,
        },
      });
    }

    const windowPlanIds = windowPlans.map((p) => p.id);
    const items = await db
      .select()
      .from(dailyPlanItems)
      .where(inArray(dailyPlanItems.dailyPlanId, windowPlanIds));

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

    const history = windowPlans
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
      .reverse();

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
        recentActiveDates,
      },
    });
  } catch (err) {
    console.error("[GET /api/history]", err);
    return NextResponse.json({ error: "Gagal memuat riwayat nutrisi." }, { status: 500 });
  }
}
