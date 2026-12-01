import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { generateDailyMealPlan } from "@/lib/planner-engine";
import { calculateMealNutrition } from "@/lib/nutrition";

const generateSchema = z.object({
  planDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  dietMode: z.enum(["bulking", "cutting", "healthy"]),
  targetKcal: z.number().int().min(1200).max(6000),
  targetProteinG: z.number().int().min(30).max(400),
  includeSnack: z.boolean().default(false),
  allergens: z.array(z.string()).default([]),
  lockedItems: z
    .array(
      z.object({
        slotType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
        mealId: z.string().uuid(),
        carbScale: z.number().min(0.5).max(2.0),
        proteinScale: z.number().min(0.5).max(2.0),
        isLocked: z.boolean(),
        isConsumed: z.boolean().optional(),
      })
    )
    .optional(),
  avoidMealIds: z.array(z.string()).optional(),
  persist: z.boolean().optional().default(true),
});

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Parameter generate tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const planDate = data.planDate || todayIso();
    const catalog = await getHydratedMeals();

    const generated = generateDailyMealPlan({
      catalog,
      dietMode: data.dietMode,
      targetKcal: data.targetKcal,
      targetProteinG: data.targetProteinG,
      includeSnack: data.includeSnack,
      allergens: data.allergens,
      lockedItems: data.lockedItems,
      avoidMealIds: data.avoidMealIds,
    });

    let planId: string | null = null;
    let waterMlConsumed = 0;

    const responseItems: {
      id: string;
      slotType: string;
      carbScale: number;
      proteinScale: number;
      isLocked: boolean;
      isConsumed: boolean;
      meal: (typeof generated.items)[number]["meal"];
      macros: ReturnType<typeof calculateMealNutrition>;
    }[] = [];

    if (user && data.persist) {
      const db = await ensureDbReady();
      const existing = await db
        .select()
        .from(dailyPlans)
        .where(and(eq(dailyPlans.userId, user.id), eq(dailyPlans.planDate, planDate)))
        .limit(1);

      if (existing.length > 0) {
        planId = existing[0].id;
        waterMlConsumed = existing[0].waterMlConsumed;
        await db
          .update(dailyPlans)
          .set({
            dietMode: data.dietMode,
            targetKcal: data.targetKcal,
            targetProteinG: data.targetProteinG,
          })
          .where(eq(dailyPlans.id, planId));
        await db.delete(dailyPlanItems).where(eq(dailyPlanItems.dailyPlanId, planId));
      } else {
        const [inserted] = await db
          .insert(dailyPlans)
          .values({
            userId: user.id,
            planDate,
            dietMode: data.dietMode,
            targetKcal: data.targetKcal,
            targetProteinG: data.targetProteinG,
            waterMlConsumed: 0,
          })
          .returning();
        planId = inserted.id;
      }

      for (const item of generated.items) {
        const [savedItem] = await db
          .insert(dailyPlanItems)
          .values({
            dailyPlanId: planId,
            mealId: item.meal.id,
            slotType: item.slotType,
            carbScale: item.carbScale.toFixed(2),
            proteinScale: item.proteinScale.toFixed(2),
            isLocked: item.isLocked,
            isConsumed: item.isConsumed,
          })
          .returning();

        responseItems.push({
          id: savedItem.id,
          slotType: item.slotType,
          carbScale: item.carbScale,
          proteinScale: item.proteinScale,
          isLocked: item.isLocked,
          isConsumed: item.isConsumed,
          meal: item.meal,
          macros: calculateMealNutrition(
            item.meal.ingredients,
            item.carbScale,
            item.proteinScale
          ),
        });
      }
    } else {
      for (const item of generated.items) {
        responseItems.push({
          id: `guest-${item.slotType}-${item.meal.id}`,
          slotType: item.slotType,
          carbScale: item.carbScale,
          proteinScale: item.proteinScale,
          isLocked: item.isLocked,
          isConsumed: item.isConsumed,
          meal: item.meal,
          macros: calculateMealNutrition(
            item.meal.ingredients,
            item.carbScale,
            item.proteinScale
          ),
        });
      }
    }

    return NextResponse.json({
      plan: {
        id: planId,
        planDate,
        dietMode: data.dietMode,
        targetKcal: data.targetKcal,
        targetProteinG: data.targetProteinG,
        waterMlConsumed,
        items: responseItems,
        totals: generated.totals,
        kcalPct: generated.kcalPct,
        proteinPct: generated.proteinPct,
        warnings: generated.warnings,
      },
    });
  } catch (err) {
    console.error("[POST /api/plans/generate]", err);
    return NextResponse.json(
      { error: "Gagal merakit rencana menu harian." },
      { status: 500 }
    );
  }
}
