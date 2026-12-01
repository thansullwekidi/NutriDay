import { eq, inArray } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { ingredients, mealIngredients, meals } from "@/db/schema";
import type {
  DietMode,
  HydratedMeal,
  HydratedMealIngredient,
  MacroRole,
  SlotType,
} from "./nutrition";

export async function getHydratedMeals(options?: {
  includeUnpublished?: boolean;
  slug?: string;
  mealIds?: string[];
}): Promise<HydratedMeal[]> {
  const db = await ensureDbReady();

  let mealRows = await db.select().from(meals);

  if (!options?.includeUnpublished) {
    mealRows = mealRows.filter((m) => m.isPublished);
  }
  if (options?.slug) {
    mealRows = mealRows.filter((m) => m.slug === options.slug);
  }
  if (options?.mealIds && options.mealIds.length > 0) {
    const idSet = new Set(options.mealIds);
    mealRows = mealRows.filter((m) => idSet.has(m.id));
  }

  if (mealRows.length === 0) return [];

  const mealIdList = mealRows.map((m) => m.id);
  const miRows = await db
    .select({
      id: mealIngredients.id,
      mealId: mealIngredients.mealId,
      ingredientId: mealIngredients.ingredientId,
      defaultGrams: mealIngredients.defaultGrams,
      urtLabel: mealIngredients.urtLabel,
      macroRole: mealIngredients.macroRole,
      isScalable: mealIngredients.isScalable,
      name: ingredients.name,
      category: ingredients.category,
      kcal100g: ingredients.kcal100g,
      protein100g: ingredients.protein100g,
      carbs100g: ingredients.carbs100g,
      fat100g: ingredients.fat100g,
      fiber100g: ingredients.fiber100g,
      stateType: ingredients.stateType,
      allergenTags: ingredients.allergenTags,
      sourceRef: ingredients.sourceRef,
    })
    .from(mealIngredients)
    .innerJoin(ingredients, eq(mealIngredients.ingredientId, ingredients.id))
    .where(inArray(mealIngredients.mealId, mealIdList));

  const groupedIngredients = new Map<string, HydratedMealIngredient[]>();
  for (const row of miRows) {
    const list = groupedIngredients.get(row.mealId) ?? [];
    list.push({
      id: row.id,
      ingredientId: row.ingredientId,
      name: row.name,
      category: row.category,
      defaultGrams: Number(row.defaultGrams),
      urtLabel: row.urtLabel,
      macroRole: row.macroRole as MacroRole,
      isScalable: row.isScalable,
      kcal100g: Number(row.kcal100g),
      protein100g: Number(row.protein100g),
      carbs100g: Number(row.carbs100g),
      fat100g: Number(row.fat100g),
      fiber100g: Number(row.fiber100g),
      stateType: row.stateType === "cooked" ? "cooked" : "raw",
      allergenTags: row.allergenTags ?? [],
      sourceRef: row.sourceRef,
    });
    groupedIngredients.set(row.mealId, list);
  }

  return mealRows.map((m) => ({
    id: m.id,
    slug: m.slug,
    title: m.title,
    slotType: m.slotType as SlotType,
    dietModes: (m.dietModes ?? []) as DietMode[],
    prepTimeMin: m.prepTimeMin,
    budgetTier: (m.budgetTier as "economical" | "standard" | "premium") ?? "standard",
    instructions: Array.isArray(m.instructionsJson) ? m.instructionsJson : [],
    coachTip: m.coachTip,
    imageUrl: m.imageUrl,
    isPublished: m.isPublished,
    ingredients: groupedIngredients.get(m.id) ?? [],
  }));
}
