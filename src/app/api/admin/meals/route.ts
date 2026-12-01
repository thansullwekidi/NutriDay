import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureDbReady } from "@/db";
import { mealIngredients, meals } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition } from "@/lib/nutrition";

const createMealSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(200)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung"),
  slotType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  dietModes: z.array(z.enum(["bulking", "cutting", "healthy"])).min(1),
  prepTimeMin: z.number().int().min(1).max(240),
  budgetTier: z.enum(["economical", "standard", "premium"]).default("standard"),
  instructions: z.array(z.string().min(3)).min(1),
  coachTip: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  isPublished: z.boolean().default(true),
  ingredients: z
    .array(
      z.object({
        ingredientId: z.string().uuid(),
        defaultGrams: z.number().min(1).max(1500),
        urtLabel: z.string().min(1).max(120),
        macroRole: z.enum(["carb", "protein", "veggie", "fat_sauce"]),
        isScalable: z.boolean().default(true),
      })
    )
    .min(1),
});

export async function GET() {
  const user = await getAuthUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const allMeals = await getHydratedMeals({ includeUnpublished: true });
  return NextResponse.json({
    meals: allMeals.map((m) => ({
      ...m,
      baseMacros: calculateMealNutrition(m.ingredients, 1, 1),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createMealSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data menu tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = await ensureDbReady();
    const [created] = await db
      .insert(meals)
      .values({
        title: d.title,
        slug: d.slug,
        slotType: d.slotType,
        dietModes: d.dietModes,
        prepTimeMin: d.prepTimeMin,
        budgetTier: d.budgetTier,
        instructionsJson: d.instructions,
        coachTip: d.coachTip ?? null,
        imageUrl: d.imageUrl ?? null,
        isPublished: d.isPublished,
      })
      .returning();

    for (const mi of d.ingredients) {
      await db.insert(mealIngredients).values({
        mealId: created.id,
        ingredientId: mi.ingredientId,
        defaultGrams: mi.defaultGrams.toFixed(2),
        urtLabel: mi.urtLabel,
        macroRole: mi.macroRole,
        isScalable: mi.isScalable,
      });
    }

    const [hydrated] = await getHydratedMeals({
      includeUnpublished: true,
      mealIds: [created.id],
    });

    return NextResponse.json(
      {
        meal: hydrated
          ? {
              ...hydrated,
              baseMacros: calculateMealNutrition(hydrated.ingredients, 1, 1),
            }
          : created,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/admin/meals]", err);
    return NextResponse.json(
      { error: "Gagal membuat resep (pastikan slug unik dan bahan valid)." },
      { status: 400 }
    );
  }
}
