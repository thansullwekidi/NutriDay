import { describe, it, expect } from "vitest";
import {
  calculateBMR,
  calculateNutritionTargets,
  calculateMealNutrition,
  getProgressStatus,
  isMealSafeForAllergens,
  aggregateDailyIngredients,
  type HydratedMeal,
  type ProfileCalculationInput,
} from "../nutrition";
import { generateDailyMealPlan } from "../planner-engine";
import { SEED_INGREDIENTS, SEED_MEALS } from "../../db/seed-data";

function buildHydratedCatalog(): HydratedMeal[] {
  const ingMap = new Map(SEED_INGREDIENTS.map((ing, idx) => [ing.name, { ...ing, id: `ing-${idx}` }]));
  return SEED_MEALS.map((meal, mIdx) => ({
    id: `meal-${mIdx}`,
    slug: meal.slug,
    title: meal.title,
    slotType: meal.slotType,
    dietModes: meal.dietModes,
    prepTimeMin: meal.prepTimeMin,
    budgetTier: meal.budgetTier,
    instructions: meal.instructions,
    coachTip: meal.coachTip,
    imageUrl: meal.imageUrl,
    isPublished: true,
    ingredients: meal.ingredients.map((mi, iIdx) => {
      const base = ingMap.get(mi.ingredientName)!;
      return {
        id: `mi-${mIdx}-${iIdx}`,
        ingredientId: base.id,
        name: base.name,
        category: base.category,
        defaultGrams: mi.defaultGrams,
        urtLabel: mi.urtLabel,
        macroRole: mi.macroRole,
        isScalable: mi.isScalable,
        kcal100g: base.kcal100g,
        protein100g: base.protein100g,
        carbs100g: base.carbs100g,
        fat100g: base.fat100g,
        fiber100g: base.fiber100g,
        stateType: base.stateType,
        allergenTags: base.allergenTags,
        sourceRef: base.sourceRef,
      };
    }),
  }));
}

describe("NutriDay Core Nutrition Engine (PRD Section 2)", () => {
  it("calculates Mifflin-St Jeor BMR accurately for male and female", () => {
    // Male: 70kg, 175cm, 25yo => 700 + 1093.75 - 125 + 5 = 1673.75
    expect(calculateBMR("male", 70, 175, 25)).toBeCloseTo(1673.75, 2);
    // Female: 55kg, 160cm, 28yo => 550 + 1000 - 140 - 161 = 1249
    expect(calculateBMR("female", 55, 160, 28)).toBeCloseTo(1249, 2);
  });

  it("enforces mandatory Cutting safety floor across 15 extreme low-bodyweight/sedentary profiles", () => {
    const extremeProfiles: ProfileCalculationInput[] = [
      { gender: "female", age: 25, weightKg: 42, heightCm: 150, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 35, weightKg: 45, heightCm: 152, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 50, weightKg: 48, heightCm: 155, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 60, weightKg: 44, heightCm: 148, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 22, weightKg: 40, heightCm: 145, activityLevel: "light", dietMode: "cutting" },
      { gender: "female", age: 40, weightKg: 50, heightCm: 156, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 55, weightKg: 52, heightCm: 158, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 30, weightKg: 46, heightCm: 150, activityLevel: "sedentary", dietMode: "cutting", calorieDelta: 500 },
      { gender: "male", age: 65, weightKg: 52, heightCm: 160, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "male", age: 55, weightKg: 55, heightCm: 162, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "male", age: 45, weightKg: 58, heightCm: 165, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "male", age: 30, weightKg: 50, heightCm: 158, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 28, weightKg: 54, heightCm: 160, activityLevel: "sedentary", dietMode: "cutting", calorieDelta: 500 },
      { gender: "male", age: 70, weightKg: 60, heightCm: 168, activityLevel: "sedentary", dietMode: "cutting" },
      { gender: "female", age: 65, weightKg: 58, heightCm: 160, activityLevel: "sedentary", dietMode: "cutting" },
    ];

    expect(extremeProfiles.length).toBe(15);

    for (const profile of extremeProfiles) {
      const res = calculateNutritionTargets(profile);
      const minAllowed = Math.max(1200, res.bmr);
      expect(res.targetKcal).toBeGreaterThanOrEqual(minAllowed);
      expect(res.targetKcal).toBeGreaterThanOrEqual(1200);
      expect(res.targetKcal).toBeGreaterThanOrEqual(res.bmr);
      if (res.tdee - (profile.calorieDelta ?? 400) < minAllowed) {
        expect(res.safetyFloorTriggered).toBe(true);
        expect(res.safetyWarning).toBeTruthy();
      }
    }
  });

  it("enforces Bulking clean surplus guardrail (max +500 kcal)", () => {
    const res = calculateNutritionTargets({
      gender: "male",
      age: 24,
      weightKg: 70,
      heightCm: 175,
      activityLevel: "moderate",
      dietMode: "bulking",
      calorieDelta: 900, // requesting excessive dirty bulk
    });
    expect(res.targetKcal).toBe(res.tdee + 500);
    expect(res.targetProteinG).toBe(Math.round(1.8 * 70));
  });

  it("distributes macros and hydration according to PRD 2.3", () => {
    const res = calculateNutritionTargets({
      gender: "male",
      age: 28,
      weightKg: 70,
      heightCm: 175,
      activityLevel: "moderate",
      dietMode: "healthy",
      includeSnack: false,
    });
    expect(res.targetWaterMl).toBe(35 * 70);
    expect(res.targetProteinG).toBe(Math.round(1.2 * 70));
    expect(res.targetFatG).toBe(Math.round((res.targetKcal * 0.25) / 9));
    expect(res.slotAllocations).toEqual({ breakfast: 0.28, lunch: 0.39, dinner: 0.33 });

    const withSnack = calculateNutritionTargets({
      gender: "male",
      age: 28,
      weightKg: 70,
      heightCm: 175,
      activityLevel: "moderate",
      dietMode: "healthy",
      includeSnack: true,
    });
    expect(withSnack.slotAllocations).toEqual({
      breakfast: 0.25,
      lunch: 0.35,
      dinner: 0.3,
      snack: 0.1,
    });
  });

  it("evaluates real-time progress color zones accurately (PRD 2.4)", () => {
    expect(getProgressStatus(890, 1000).zone).toBe("yellow");
    expect(getProgressStatus(900, 1000).zone).toBe("green");
    expect(getProgressStatus(1000, 1000).zone).toBe("green");
    expect(getProgressStatus(1050, 1000).zone).toBe("green");
    expect(getProgressStatus(1060, 1000).zone).toBe("red");
  });

  it("computes dynamic meal nutrition scaling carbs and protein independently", () => {
    const catalog = buildHydratedCatalog();
    const ayamTumis = catalog.find((m) => m.slug === "ayam-tumis-jamur-brokoli")!;
    const base = calculateMealNutrition(ayamTumis.ingredients, 1, 1);
    const highProtein = calculateMealNutrition(ayamTumis.ingredients, 1, 1.5);
    const lowCarb = calculateMealNutrition(ayamTumis.ingredients, 0.5, 1);

    expect(highProtein.protein).toBeGreaterThan(base.protein);
    expect(lowCarb.carbs).toBeLessThan(base.carbs);
    expect(highProtein.carbs).toBeCloseTo(base.carbs, 0);
  });

  it("enforces 0% allergen leakage including sauces (Saus Tiram -> seafood & gluten)", () => {
    const catalog = buildHydratedCatalog();
    const sapiLadaHitam = catalog.find((m) => m.slug === "sapi-lada-hitam-paprika")!;
    // Contains Saus Tiram (tagged seafood, gluten)
    expect(isMealSafeForAllergens(sapiLadaHitam, ["seafood_free"])).toBe(false);
    expect(isMealSafeForAllergens(sapiLadaHitam, ["gluten_free"])).toBe(false);

    // Multi-allergen full restriction test
    const strictFilters = [
      "halal",
      "vegan",
      "nut_free",
      "seafood_free",
      "dairy_free",
      "egg_free",
      "gluten_free",
    ];
    const generated = generateDailyMealPlan({
      catalog,
      dietMode: "healthy",
      targetKcal: 2000,
      targetProteinG: 85,
      includeSnack: true,
      allergens: strictFilters,
      seedRandom: () => 0.25,
    });

    expect(generated.items.length).toBe(4);
    for (const item of generated.items) {
      expect(isMealSafeForAllergens(item.meal, strictFilters)).toBe(true);
      for (const ing of item.meal.ingredients) {
        expect(ing.allergenTags).not.toContain("meat");
        expect(ing.allergenTags).not.toContain("seafood");
        expect(ing.allergenTags).not.toContain("egg");
        expect(ing.allergenTags).not.toContain("dairy");
        expect(ing.allergenTags).not.toContain("nuts");
        expect(ing.allergenTags).not.toContain("gluten");
      }
    }
  });

  it("auto-scales generated plan into optimal 90%-105% calorie zone & respects locked slots", () => {
    const catalog = buildHydratedCatalog();
    const lockedMeal = catalog.find((m) => m.slug === "roti-panggang-alpukat-telur")!;

    const plan = generateDailyMealPlan({
      catalog,
      dietMode: "healthy",
      targetKcal: 2100,
      targetProteinG: 100,
      includeSnack: true,
      allergens: ["halal"],
      lockedItems: [
        {
          slotType: "breakfast",
          mealId: lockedMeal.id,
          carbScale: 1.0,
          proteinScale: 1.0,
          isLocked: true,
        },
      ],
      seedRandom: () => 0.1,
    });

    const breakfast = plan.items.find((i) => i.slotType === "breakfast")!;
    expect(breakfast.meal.id).toBe(lockedMeal.id);
    expect(breakfast.isLocked).toBe(true);
    expect(plan.kcalPct).toBeGreaterThanOrEqual(90);
    expect(plan.kcalPct).toBeLessThanOrEqual(105);

    const aggregated = aggregateDailyIngredients(plan.items);
    expect(aggregated.length).toBeGreaterThan(0);
    expect(aggregated.every((i) => i.stateLabel === "Mentah" || i.stateLabel === "Matang")).toBe(
      true
    );
  });

  it("calculates realistic target weight diff & estimated weeks for Cutting, Bulking, and Healthy", () => {
    // Cutting: 75kg -> 68kg (-7kg) at -400 kcal/day => ~0.36 kg/week => ~20 weeks
    const cut = calculateNutritionTargets({
      gender: "male",
      age: 28,
      weightKg: 75,
      targetWeightKg: 68,
      heightCm: 175,
      activityLevel: "moderate",
      dietMode: "cutting",
      calorieDelta: 400,
    });
    expect(cut.weightDiffKg).toBe(-7);
    expect(cut.actualDailyDelta).toBe(-400);
    expect(cut.estimatedWeeks).toBeGreaterThanOrEqual(19);
    expect(cut.estimatedWeeks).toBeLessThanOrEqual(21);

    // Bulking: 60kg -> 65kg (+5kg) at +500 kcal/day => ~0.45 kg/week => ~12 weeks
    const bulk = calculateNutritionTargets({
      gender: "male",
      age: 24,
      weightKg: 60,
      targetWeightKg: 65,
      heightCm: 172,
      activityLevel: "moderate",
      dietMode: "bulking",
      calorieDelta: 500,
    });
    expect(bulk.weightDiffKg).toBe(5);
    expect(bulk.actualDailyDelta).toBe(500);
    expect(bulk.estimatedWeeks).toBeGreaterThanOrEqual(11);
    expect(bulk.estimatedWeeks).toBeLessThanOrEqual(12);

    // Healthy maintenance: keeps weight stable & uses habit durationWeeks
    const healthy = calculateNutritionTargets({
      gender: "female",
      age: 26,
      weightKg: 58,
      heightCm: 162,
      activityLevel: "light",
      dietMode: "healthy",
      durationWeeks: 12,
    });
    expect(healthy.targetWeightKg).toBe(58);
    expect(healthy.weightDiffKg).toBe(0);
    expect(healthy.actualDailyDelta).toBe(0);
    expect(healthy.estimatedWeeks).toBe(12);
  });
});
