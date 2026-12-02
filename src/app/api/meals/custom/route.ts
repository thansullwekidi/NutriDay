import { NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, inArray, or } from "drizzle-orm";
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

export function customOwnerTag(userId: string): string {
  return `custom_owner:${userId}`;
}

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const db = await ensureDbReady();
    const ownerTag = customOwnerTag(user.id);

    const userPlans = await db
      .select({ id: dailyPlans.id })
      .from(dailyPlans)
      .where(eq(dailyPlans.userId, user.id))
      .orderBy(desc(dailyPlans.planDate))
      .limit(60);

    let planMealIds: string[] = [];
    if (userPlans.length > 0) {
      const planItems = await db
        .select({ mealId: dailyPlanItems.mealId })
        .from(dailyPlanItems)
        .where(inArray(dailyPlanItems.dailyPlanId, userPlans.map((p) => p.id)));
      planMealIds = Array.from(new Set(planItems.map((i) => i.mealId)));
    }

    const privateMeals = await db
      .select({ id: meals.id })
      .from(meals)
      .where(
        and(
          eq(meals.isPublished, false),
          planMealIds.length > 0
            ? or(eq(meals.coachTip, ownerTag), inArray(meals.id, planMealIds))
            : eq(meals.coachTip, ownerTag)
        )
      )
      .limit(50);

    const privateIds = privateMeals.map((m) => m.id);
    if (privateIds.length === 0) {
      return NextResponse.json({ meals: [] });
    }

    const hydrated = await getHydratedMeals({
      includeUnpublished: true,
      mealIds: privateIds,
    });

    return NextResponse.json({
      meals: hydrated.map((m) => ({
        ...m,
        coachTip: m.coachTip?.startsWith("custom_owner:")
          ? "Menu custom buatan sendiri."
          : m.coachTip,
        baseMacros: calculateMealNutrition(m.ingredients, 1, 1),
      })),
    });
  } catch (err) {
    console.error("[GET /api/meals/custom]", err);
    return NextResponse.json(
      { error: "Gagal memuat riwayat makanan custom." },
      { status: 500 }
    );
  }
}

const customMealSchema = z.object({
  title: z.string().trim().min(2, "Nama makanan minimal 2 karakter").max(160),
  slotType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  dietMode: z.enum(["bulking", "cutting", "healthy"]).optional().default("healthy"),
  kcal: z.number().min(20).max(3000),
  proteinG: z.number().min(0).max(250),
  carbsG: z.number().min(0).max(400),
  fatG: z.number().min(0).max(150),
  portionLabel: z.string().trim().min(1).max(80).default("1 porsi"),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const parsed = customMealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data makanan tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = await ensureDbReady();
    const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const baseSlug = d.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);
    const slug = `${baseSlug || "menu-custom"}-${suffix}`;

    const [createdMeal] = await db
      .insert(meals)
      .values({
        slug,
        title: d.title,
        slotType: d.slotType,
        dietModes: [d.dietMode],
        prepTimeMin: 15,
        budgetTier: "standard",
        instructionsJson: d.notes
          ? [d.notes]
          : ["Menu custom buatan sendiri sesuai selera dan bahan di rumah."],
        coachTip: customOwnerTag(user.id),
        imageUrl: null,
        // Keep custom user meals private so they never leak into other users' catalog
        isPublished: false,
      })
      .returning();

    // Split into clean dynamic ingredients so scaling & shopping list remain accurate
    const carbKcal = Math.min(d.kcal, d.carbsG * 4);
    const baseKcal = Math.max(0, d.kcal - carbKcal);

    const [proteinIng] = await db
      .insert(ingredients)
      .values({
        name:
          d.carbsG > 0
            ? `${d.title} — Lauk/Utama (${suffix})`
            : `${d.title} (${suffix})`,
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
      mealId: createdMeal.id,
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
        mealId: createdMeal.id,
        ingredientId: carbIng.id,
        defaultGrams: "100.00",
        urtLabel: d.portionLabel,
        macroRole: "carb",
        isScalable: true,
      });
    }

    const [hydrated] = await getHydratedMeals({
      includeUnpublished: true,
      mealIds: [createdMeal.id],
    });

    return NextResponse.json(
      {
        meal: {
          ...hydrated,
          coachTip: "Menu custom buatan sendiri.",
          baseMacros: calculateMealNutrition(hydrated.ingredients, 1, 1),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/meals/custom]", err);
    return NextResponse.json(
      { error: "Gagal menyimpan makanan custom." },
      { status: 500 }
    );
  }
}
