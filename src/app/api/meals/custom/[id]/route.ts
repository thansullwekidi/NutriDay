import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, inArray } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import {
  dailyPlanItems,
  dailyPlans,
  ingredients,
  mealIngredients,
  meals,
} from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition } from "@/lib/nutrition";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const updateCustomMealSchema = z.object({
  title: z.string().trim().min(2, "Nama makanan minimal 2 karakter").max(160),
  kcal: z.number().min(20).max(3000),
  proteinG: z.number().min(0).max(250),
  carbsG: z.number().min(0).max(400),
  fatG: z.number().min(0).max(150),
  portionLabel: z.string().trim().min(1).max(80).default("1 porsi"),
});

async function assertCustomMealOwnership(mealId: string, userId: string) {
  const db = await ensureDbReady();
  const [meal] = await db
    .select()
    .from(meals)
    .where(eq(meals.id, mealId))
    .limit(1);

  if (!meal || meal.isPublished) {
    return { ok: false as const, status: 404, error: "Makanan custom tidak ditemukan." };
  }

  const ownerTag = `custom_owner:${userId}`;
  const isDirectOwner = meal.coachTip === ownerTag;

  // Ensure this custom meal is owned by this user and NOT referenced by another user
  const linkedPlans = await db
    .select({ userId: dailyPlans.userId, dailyPlanId: dailyPlans.id })
    .from(dailyPlanItems)
    .innerJoin(dailyPlans, eq(dailyPlanItems.dailyPlanId, dailyPlans.id))
    .where(eq(dailyPlanItems.mealId, mealId));

  const belongsToOther = linkedPlans.some((p) => p.userId !== userId);
  const belongsToUser = isDirectOwner || linkedPlans.some((p) => p.userId === userId);
  if (belongsToOther || !belongsToUser) {
    return {
      ok: false as const,
      status: 403,
      error: "Anda tidak memiliki izin mengubah makanan ini.",
    };
  }

  return { ok: true as const, meal };
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "ID makanan tidak valid." }, { status: 400 });
  }

  try {
    const ownership = await assertCustomMealOwnership(id, user.id);
    if (!ownership.ok) {
      return NextResponse.json({ error: ownership.error }, { status: ownership.status });
    }

    const body = await req.json();
    const parsed = updateCustomMealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data makanan tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = await ensureDbReady();
    const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    // Update meal title
    await db
      .update(meals)
      .set({ title: d.title })
      .where(eq(meals.id, id));

    // Find old custom ingredients so we can replace cleanly without leaving orphans
    const oldLinks = await db
      .select({ ingredientId: mealIngredients.ingredientId })
      .from(mealIngredients)
      .where(eq(mealIngredients.mealId, id));
    const oldIngredientIds = oldLinks.map((l) => l.ingredientId);

    await db.delete(mealIngredients).where(eq(mealIngredients.mealId, id));

    const carbKcal = Math.min(d.kcal, d.carbsG * 4);
    const baseKcal = Math.max(0, d.kcal - carbKcal);

    const [proteinIng] = await db
      .insert(ingredients)
      .values({
        name: d.carbsG > 0 ? `${d.title} — Lauk/Utama (${suffix})` : `${d.title} (${suffix})`,
        category: "protein",
        kcal100g: baseKcal.toFixed(2),
        protein100g: d.proteinG.toFixed(2),
        carbs100g: "0.00",
        fat100g: d.fatG.toFixed(2),
        fiber100g: "2.00",
        stateType: "cooked",
        allergenTags: [],
        sourceRef: "Custom",
      })
      .returning();

    await db.insert(mealIngredients).values({
      mealId: id,
      ingredientId: proteinIng.id,
      defaultGrams: "100.00",
      urtLabel: d.portionLabel,
      macroRole: "protein",
      isScalable: true,
    });

    if (d.carbsG > 0) {
      const [carbIng] = await db
        .insert(ingredients)
        .values({
          name: `${d.title} — Karbo (${suffix})`,
          category: "carb",
          kcal100g: carbKcal.toFixed(2),
          protein100g: "0.00",
          carbs100g: d.carbsG.toFixed(2),
          fat100g: "0.00",
          fiber100g: "2.00",
          stateType: "cooked",
          allergenTags: [],
          sourceRef: "Custom",
        })
        .returning();

      await db.insert(mealIngredients).values({
        mealId: id,
        ingredientId: carbIng.id,
        defaultGrams: "100.00",
        urtLabel: d.portionLabel,
        macroRole: "carb",
        isScalable: true,
      });
    }

    // Remove old orphaned custom ingredients
    if (oldIngredientIds.length > 0) {
      await db
        .delete(ingredients)
        .where(
          and(
            inArray(ingredients.id, oldIngredientIds),
            eq(ingredients.sourceRef, "Custom")
          )
        );
    }

    const [hydrated] = await getHydratedMeals({
      includeUnpublished: true,
      mealIds: [id],
    });

    return NextResponse.json({
      meal: hydrated
        ? {
            ...hydrated,
            baseMacros: calculateMealNutrition(hydrated.ingredients, 1, 1),
          }
        : null,
    });
  } catch (err) {
    console.error("[PATCH /api/meals/custom/:id]", err);
    return NextResponse.json(
      { error: "Gagal memperbarui makanan custom." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "ID makanan tidak valid." }, { status: 400 });
  }

  try {
    const ownership = await assertCustomMealOwnership(id, user.id);
    if (!ownership.ok) {
      return NextResponse.json({ error: ownership.error }, { status: ownership.status });
    }

    const db = await ensureDbReady();

    // Collect custom ingredient IDs before deleting meal
    const linkedIngs = await db
      .select({ ingredientId: mealIngredients.ingredientId })
      .from(mealIngredients)
      .where(eq(mealIngredients.mealId, id));
    const ingIds = linkedIngs.map((i) => i.ingredientId);

    // Delete referencing daily_plan_items for this user's plans
    const userPlans = await db
      .select({ id: dailyPlans.id })
      .from(dailyPlans)
      .where(eq(dailyPlans.userId, user.id));
    const userPlanIds = userPlans.map((p) => p.id);

    if (userPlanIds.length > 0) {
      await db
        .delete(dailyPlanItems)
        .where(
          and(
            eq(dailyPlanItems.mealId, id),
            inArray(dailyPlanItems.dailyPlanId, userPlanIds)
          )
        );
    }

    // Safety check: only delete meal row if no other plan items still reference it
    const remainingRefs = await db
      .select({ id: dailyPlanItems.id })
      .from(dailyPlanItems)
      .where(eq(dailyPlanItems.mealId, id))
      .limit(1);

    if (remainingRefs.length === 0) {
      await db.delete(meals).where(eq(meals.id, id));
      if (ingIds.length > 0) {
        await db
          .delete(ingredients)
          .where(
            and(
              inArray(ingredients.id, ingIds),
              eq(ingredients.sourceRef, "Custom")
            )
          );
      }
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    console.error("[DELETE /api/meals/custom/:id]", err);
    return NextResponse.json(
      { error: "Gagal menghapus makanan custom." },
      { status: 500 }
    );
  }
}
