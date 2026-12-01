import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlanItems, dailyPlans, meals, userProfiles } from "@/db/schema";
import { calculateNutritionTargets } from "./nutrition";

export const guestProfileSchema = z.object({
  gender: z.enum(["male", "female"]),
  age: z.number().int().min(13).max(100),
  weightKg: z.number().min(30).max(250),
  heightCm: z.number().min(120).max(230),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active"]),
  dietMode: z.enum(["bulking", "cutting", "healthy"]),
  includeSnack: z.boolean().default(false),
  allergens: z.array(z.string()).default([]),
});

export const guestPlanItemSchema = z.object({
  mealId: z.string().uuid(),
  slotType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  carbScale: z.number().min(0.5).max(2.0).default(1.0),
  proteinScale: z.number().min(0.5).max(2.0).default(1.0),
  isLocked: z.boolean().default(false),
  isConsumed: z.boolean().default(false),
});

export const guestDataSchema = z.object({
  profile: guestProfileSchema.optional(),
  plan: z
    .object({
      planDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      dietMode: z.enum(["bulking", "cutting", "healthy"]),
      targetKcal: z.number().int().min(1200),
      targetProteinG: z.number().int().min(20),
      waterMlConsumed: z.number().int().min(0).max(15000).default(0),
      items: z.array(guestPlanItemSchema),
    })
    .optional(),
});

export type GuestDataPayload = z.infer<typeof guestDataSchema>;

/**
 * Migrates Guest profile and daily plan from localStorage into PostgreSQL
 * immediately after registration or login (PRD 3.1 Guest-to-Account Auto-Sync).
 */
export async function syncGuestDataToUser(
  userId: string,
  rawGuestData: unknown
): Promise<{ syncedProfile: boolean; syncedPlan: boolean }> {
  const parsed = guestDataSchema.safeParse(rawGuestData);
  if (!parsed.success) {
    return { syncedProfile: false, syncedPlan: false };
  }

  const data = parsed.data;
  const db = await ensureDbReady();
  let syncedProfile = false;
  let syncedPlan = false;

  if (data.profile) {
    const calc = calculateNutritionTargets({
      gender: data.profile.gender,
      age: data.profile.age,
      weightKg: data.profile.weightKg,
      heightCm: data.profile.heightCm,
      activityLevel: data.profile.activityLevel,
      dietMode: data.profile.dietMode,
      includeSnack: data.profile.includeSnack,
    });

    await db
      .insert(userProfiles)
      .values({
        userId,
        gender: data.profile.gender,
        age: data.profile.age,
        weightKg: data.profile.weightKg.toFixed(2),
        heightCm: data.profile.heightCm.toFixed(2),
        activityLevel: data.profile.activityLevel,
        dietMode: data.profile.dietMode,
        targetKcal: calc.targetKcal,
        targetProteinG: calc.targetProteinG,
        targetCarbsG: calc.targetCarbsG,
        targetFatG: calc.targetFatG,
        includeSnack: data.profile.includeSnack,
        allergens: data.profile.allergens,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          gender: data.profile.gender,
          age: data.profile.age,
          weightKg: data.profile.weightKg.toFixed(2),
          heightCm: data.profile.heightCm.toFixed(2),
          activityLevel: data.profile.activityLevel,
          dietMode: data.profile.dietMode,
          targetKcal: calc.targetKcal,
          targetProteinG: calc.targetProteinG,
          targetCarbsG: calc.targetCarbsG,
          targetFatG: calc.targetFatG,
          includeSnack: data.profile.includeSnack,
          allergens: data.profile.allergens,
          updatedAt: new Date(),
        },
      });
    syncedProfile = true;
  }

  if (data.plan && data.plan.items.length > 0) {
    // Verify mealIds exist in DB before inserting
    const allMealRows = await db.select({ id: meals.id }).from(meals);
    const validMealIds = new Set(allMealRows.map((m) => m.id));
    const validItems = data.plan.items.filter((i) => validMealIds.has(i.mealId));

    if (validItems.length > 0) {
      const existingPlans = await db
        .select()
        .from(dailyPlans)
        .where(
          and(eq(dailyPlans.userId, userId), eq(dailyPlans.planDate, data.plan.planDate))
        )
        .limit(1);

      let planId: string;
      if (existingPlans.length > 0) {
        planId = existingPlans[0].id;
        await db
          .update(dailyPlans)
          .set({
            dietMode: data.plan.dietMode,
            targetKcal: data.plan.targetKcal,
            targetProteinG: data.plan.targetProteinG,
            waterMlConsumed: data.plan.waterMlConsumed,
          })
          .where(eq(dailyPlans.id, planId));
        await db.delete(dailyPlanItems).where(eq(dailyPlanItems.dailyPlanId, planId));
      } else {
        const [inserted] = await db
          .insert(dailyPlans)
          .values({
            userId,
            planDate: data.plan.planDate,
            dietMode: data.plan.dietMode,
            targetKcal: data.plan.targetKcal,
            targetProteinG: data.plan.targetProteinG,
            waterMlConsumed: data.plan.waterMlConsumed,
          })
          .returning({ id: dailyPlans.id });
        planId = inserted.id;
      }

      for (const item of validItems) {
        await db.insert(dailyPlanItems).values({
          dailyPlanId: planId,
          mealId: item.mealId,
          slotType: item.slotType,
          carbScale: item.carbScale.toFixed(2),
          proteinScale: item.proteinScale.toFixed(2),
          isLocked: item.isLocked,
          isConsumed: item.isConsumed,
        });
      }
      syncedPlan = true;
    }
  }

  return { syncedProfile, syncedPlan };
}
