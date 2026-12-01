export type Gender = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active";
export type DietMode = "bulking" | "cutting" | "healthy";
export type SlotType = "breakfast" | "lunch" | "dinner" | "snack";
export type MacroRole = "carb" | "protein" | "veggie" | "fat_sauce";
export type ProgressZone = "yellow" | "green" | "red";

export type AllergenFilter =
  | "halal"
  | "vegetarian"
  | "vegan"
  | "nut_free"
  | "seafood_free"
  | "dairy_free"
  | "egg_free"
  | "gluten_free";

export const ALLERGEN_OPTIONS: {
  id: AllergenFilter;
  label: string;
  description: string;
}[] = [
  { id: "halal", label: "Halal", description: "Bebas bahan non-halal & alkohol masak" },
  { id: "vegetarian", label: "Vegetarian", description: "Tanpa daging, unggas, & ikan" },
  { id: "vegan", label: "Vegan", description: "100% nabati tanpa telur & susu" },
  { id: "nut_free", label: "Bebas Kacang", description: "Tanpa kacang tanah, almond, & mede" },
  { id: "seafood_free", label: "Bebas Seafood", description: "Tanpa ikan, udang, & saus tiram" },
  { id: "dairy_free", label: "Bebas Laktosa", description: "Tanpa susu sapi, yogurt, & keju" },
  { id: "egg_free", label: "Bebas Telur", description: "Tanpa telur utuh, putih telur, & mayo" },
  { id: "gluten_free", label: "Bebas Gluten", description: "Tanpa gandum, roti terigu, & saus gandum" },
];

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export const ACTIVITY_LABELS: Record<
  ActivityLevel,
  { label: string; detail: string; factor: number }
> = {
  sedentary: {
    label: "Sedentari",
    detail: "Sangat jarang olahraga, aktivitas dominan duduk",
    factor: 1.2,
  },
  light: {
    label: "Ringan",
    detail: "Olahraga ringan 1–3 hari per minggu",
    factor: 1.375,
  },
  moderate: {
    label: "Moderat",
    detail: "Latihan terstruktur 3–5 hari per minggu",
    factor: 1.55,
  },
  active: {
    label: "Aktif",
    detail: "Latihan intensitas tinggi 6–7 hari per minggu",
    factor: 1.725,
  },
};

export const DIET_MODE_META: Record<
  DietMode,
  {
    label: string;
    subtitle: string;
    calorieNote: string;
    proteinFactor: number;
    accentHex: string;
  }
> = {
  bulking: {
    label: "Bulking",
    subtitle: "Surplus kalori bersih untuk membangun massa otot",
    calorieNote: "TDEE + 400 kkal (maks. +500 kkal)",
    proteinFactor: 1.8,
    accentHex: "#C45D3E",
  },
  cutting: {
    label: "Cutting",
    subtitle: "Defisit terkontrol sambil menjaga massa otot & keamanan metabolik",
    calorieNote: "TDEE − 400 kkal (aman ≥ 1.200 kkal / BMR)",
    proteinFactor: 2.0,
    accentHex: "#1E4D3B",
  },
  healthy: {
    label: "Harian Sehat",
    subtitle: "Keseimbangan energi, protein, serat, dan lemak sehat untuk performa harian",
    calorieNote: "Setara TDEE (acuan AKG seimbang)",
    proteinFactor: 1.2,
    accentHex: "#4B6B52",
  },
};

export const SLOT_LABELS: Record<SlotType, string> = {
  breakfast: "Sarapan",
  lunch: "Makan Siang",
  dinner: "Makan Malam",
  snack: "Camilan",
};

export const MIN_SAFE_CALORIES = 1200;
export const MAX_BULKING_SURPLUS = 500;

export const KCAL_PER_KG = 7700;

export const PACE_OPTIONS = [
  {
    delta: 300,
    label: "Santai",
    weeklyKg: 0.27,
    detail: "±300 kkal/hari · Lebih mudah dijalani",
  },
  {
    delta: 400,
    label: "Ideal",
    weeklyKg: 0.36,
    detail: "±400 kkal/hari · Seimbang & stabil",
  },
  {
    delta: 500,
    label: "Cepat (Aman)",
    weeklyKg: 0.45,
    detail: "±500 kkal/hari · Batas maksimal aman",
  },
] as const;

export const HEALTHY_DURATION_OPTIONS = [
  { weeks: 2, label: "2 Minggu (14 hari)", detail: "Mulai bangun kebiasaan" },
  { weeks: 4, label: "1 Bulan (30 hari)", detail: "Standar pola makan rutin" },
  { weeks: 12, label: "3 Bulan (90 hari)", detail: "Transformasi gaya hidup" },
] as const;

export interface ProfileCalculationInput {
  gender: Gender;
  age: number;
  weightKg: number;
  targetWeightKg?: number | null;
  heightCm: number;
  activityLevel: ActivityLevel;
  dietMode: DietMode;
  includeSnack?: boolean;
  /** Optional custom calorie adjustment within safe range (300..500) */
  calorieDelta?: number;
  /** For healthy mode: chosen consistency duration in weeks */
  durationWeeks?: number | null;
}

export interface SlotAllocation {
  breakfast: number;
  lunch: number;
  dinner: number;
  snack?: number;
}

export interface ProfileCalculationResult {
  bmr: number;
  tdee: number;
  targetKcal: number;
  actualDailyDelta: number;
  targetWeightKg: number;
  weightDiffKg: number;
  goalReached: boolean;
  weeklyRateKg: number;
  estimatedWeeks: number;
  estimatedTargetDate: string;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetWaterMl: number;
  safetyFloorTriggered: boolean;
  safetyFloorValue: number;
  safetyWarning: string | null;
  slotAllocations: SlotAllocation;
  slotTargetKcal: Record<SlotType, number>;
}

/**
 * Mifflin-St Jeor BMR formula
 */
export function calculateBMR(
  gender: Gender,
  weightKg: number,
  heightCm: number,
  age: number
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return gender === "male" ? base + 5 : base - 161;
}

/**
 * TDEE = BMR * ActivityFactor
 */
export function calculateTDEE(bmr: number, activityLevel: ActivityLevel): number {
  return bmr * ACTIVITY_FACTORS[activityLevel];
}

/**
 * Slot calorie allocation percentages per PRD 2.3
 */
export function getSlotAllocations(includeSnack: boolean): SlotAllocation {
  if (includeSnack) {
    return {
      breakfast: 0.25,
      lunch: 0.35,
      dinner: 0.3,
      snack: 0.1,
    };
  }
  return {
    breakfast: 0.28,
    lunch: 0.39,
    dinner: 0.33,
  };
}

/**
 * Full daily nutrition target calculation with mandatory Cutting safety floor
 * and Bulking clean-surplus cap (PRD Section 2).
 */
export function calculateNutritionTargets(
  input: ProfileCalculationInput
): ProfileCalculationResult {
  const bmrRaw = calculateBMR(input.gender, input.weightKg, input.heightCm, input.age);
  const bmr = Math.round(bmrRaw);
  const tdee = Math.round(calculateTDEE(bmrRaw, input.activityLevel));
  const includeSnack = Boolean(input.includeSnack);

  const safetyFloorValue = Math.max(MIN_SAFE_CALORIES, bmr);
  let safetyFloorTriggered = false;
  let safetyWarning: string | null = null;
  let targetKcal = tdee;

  if (input.dietMode === "bulking") {
    const requestedSurplus = input.calorieDelta ?? 400;
    const clampedSurplus = Math.min(
      MAX_BULKING_SURPLUS,
      Math.max(300, Math.round(requestedSurplus))
    );
    targetKcal = tdee + clampedSurplus;
  } else if (input.dietMode === "cutting") {
    const requestedDeficit = input.calorieDelta ?? 400;
    const clampedDeficit = Math.min(500, Math.max(300, Math.round(requestedDeficit)));
    const rawCuttingTarget = tdee - clampedDeficit;

    if (rawCuttingTarget < safetyFloorValue) {
      targetKcal = safetyFloorValue;
      safetyFloorTriggered = true;
      safetyWarning = `Target kalori dikunci di batas aman minimal ${safetyFloorValue.toLocaleString("id-ID")} kkal (≥ 1.200 kkal dan ≥ BMR Anda ${bmr.toLocaleString("id-ID")} kkal) untuk melindungi metabolisme, massa otot, dan kecukupan mikronutrien.`;
    } else {
      targetKcal = rawCuttingTarget;
    }
  } else {
    targetKcal = tdee;
  }

  // Protein calculated first (1g = 4 kcal)
  const proteinMultiplier = DIET_MODE_META[input.dietMode].proteinFactor;
  const targetProteinG = Math.round(proteinMultiplier * input.weightKg);

  // Fat = 25% of target calories (1g = 9 kcal)
  const targetFatG = Math.round((targetKcal * 0.25) / 9);

  // Carbs = remaining calories after protein & fat (1g = 4 kcal)
  const remainingKcal = Math.max(0, targetKcal - targetProteinG * 4 - targetFatG * 9);
  const targetCarbsG = Math.round(remainingKcal / 4);

  // Hydration: 35 ml * weight_kg
  const targetWaterMl = Math.round(35 * input.weightKg);

  const slotAllocations = getSlotAllocations(includeSnack);
  const slotTargetKcal: Record<SlotType, number> = {
    breakfast: Math.round(targetKcal * slotAllocations.breakfast),
    lunch: Math.round(targetKcal * slotAllocations.lunch),
    dinner: Math.round(targetKcal * slotAllocations.dinner),
    snack: includeSnack ? Math.round(targetKcal * (slotAllocations.snack ?? 0)) : 0,
  };

  // Real-world Goal & Timeline projection (1 kg body weight ≈ 7,700 kcal)
  const actualDailyDelta = targetKcal - tdee;
  const hasExplicitTarget =
    typeof input.targetWeightKg === "number" &&
    Number.isFinite(input.targetWeightKg) &&
    input.targetWeightKg > 0;

  let resolvedTargetWeight = input.weightKg;
  if (input.dietMode === "bulking") {
    resolvedTargetWeight = hasExplicitTarget
      ? input.targetWeightKg!
      : Math.round((input.weightKg + 5) * 10) / 10;
  } else if (input.dietMode === "cutting") {
    resolvedTargetWeight = hasExplicitTarget
      ? input.targetWeightKg!
      : Math.max(35, Math.round((input.weightKg - 5) * 10) / 10);
  }

  const weightDiffKg =
    Math.round((resolvedTargetWeight - input.weightKg) * 10) / 10;
  const goalReached =
    (input.dietMode === "cutting" && input.weightKg <= resolvedTargetWeight) ||
    (input.dietMode === "bulking" && input.weightKg >= resolvedTargetWeight);

  const weeklyRateKg =
    Math.round(((Math.abs(actualDailyDelta) * 7) / KCAL_PER_KG) * 100) / 100;

  let estimatedWeeks =
    input.durationWeeks && input.durationWeeks > 0 ? input.durationWeeks : 4;
  if (input.dietMode === "bulking" || input.dietMode === "cutting") {
    const absDiff = Math.abs(weightDiffKg);
    if (!goalReached && absDiff > 0 && weeklyRateKg > 0.01) {
      estimatedWeeks = Math.max(1, Math.ceil(absDiff / weeklyRateKg));
    } else {
      estimatedWeeks = 0;
    }
  }

  const targetDateObj = new Date();
  targetDateObj.setDate(targetDateObj.getDate() + estimatedWeeks * 7);
  const estimatedTargetDate = targetDateObj.toISOString().slice(0, 10);

  return {
    bmr,
    tdee,
    targetKcal,
    actualDailyDelta,
    targetWeightKg: resolvedTargetWeight,
    weightDiffKg,
    goalReached,
    weeklyRateKg,
    estimatedWeeks,
    estimatedTargetDate,
    targetProteinG,
    targetCarbsG,
    targetFatG,
    targetWaterMl,
    safetyFloorTriggered,
    safetyFloorValue,
    safetyWarning,
    slotAllocations,
    slotTargetKcal,
  };
}

/**
 * Real-time progress color indicator (PRD 2.4)
 * Yellow: < 90%
 * Green:  90% .. 105%
 * Red:    > 105%
 */
export function getProgressStatus(actual: number, target: number): {
  percentage: number;
  zone: ProgressZone;
  label: string;
} {
  if (target <= 0) {
    return { percentage: 0, zone: "yellow", label: "Belum terukur" };
  }
  const percentage = Math.round((actual / target) * 100);
  if (percentage < 90) {
    return { percentage, zone: "yellow", label: "Di bawah target" };
  }
  if (percentage <= 105) {
    return { percentage, zone: "green", label: "Zona optimal" };
  }
  return { percentage, zone: "red", label: "Melebihi target" };
}

// =========================================================
// DYNAMIC MEAL NUTRITION & INGREDIENT AGGREGATION
// =========================================================

export interface HydratedMealIngredient {
  id: string;
  ingredientId: string;
  name: string;
  category: string;
  defaultGrams: number;
  urtLabel: string;
  macroRole: MacroRole;
  isScalable: boolean;
  kcal100g: number;
  protein100g: number;
  carbs100g: number;
  fat100g: number;
  fiber100g: number;
  stateType: "raw" | "cooked";
  allergenTags: string[];
  sourceRef: string;
}

export interface HydratedMeal {
  id: string;
  slug: string;
  title: string;
  slotType: SlotType;
  dietModes: DietMode[];
  prepTimeMin: number;
  budgetTier: "economical" | "standard" | "premium";
  instructions: string[];
  coachTip: string | null;
  imageUrl: string | null;
  isPublished: boolean;
  ingredients: HydratedMealIngredient[];
}

export interface MacroTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export function getEffectiveIngredientGrams(
  ing: Pick<HydratedMealIngredient, "defaultGrams" | "macroRole" | "isScalable">,
  carbScale: number,
  proteinScale: number
): number {
  let scale = 1;
  if (ing.isScalable) {
    if (ing.macroRole === "carb") {
      scale = carbScale;
    } else if (ing.macroRole === "protein") {
      scale = proteinScale;
    }
  }
  return Math.round(ing.defaultGrams * scale * 10) / 10;
}

/**
 * Computes meal macros dynamically from meal_ingredients x ingredients (never static).
 */
export function calculateMealNutrition(
  ingredientsList: HydratedMealIngredient[],
  carbScale = 1,
  proteinScale = 1
): MacroTotals {
  let kcal = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;

  for (const ing of ingredientsList) {
    const grams = getEffectiveIngredientGrams(ing, carbScale, proteinScale);
    const factor = grams / 100;
    kcal += ing.kcal100g * factor;
    protein += ing.protein100g * factor;
    carbs += ing.carbs100g * factor;
    fat += ing.fat100g * factor;
    fiber += ing.fiber100g * factor;
  }

  return {
    kcal: Math.round(kcal),
    protein: Math.round(protein * 10) / 10,
    carbs: Math.round(carbs * 10) / 10,
    fat: Math.round(fat * 10) / 10,
    fiber: Math.round(fiber * 10) / 10,
  };
}

export function sumMacros(list: MacroTotals[]): MacroTotals {
  const total = list.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.kcal,
      protein: acc.protein + m.protein,
      carbs: acc.carbs + m.carbs,
      fat: acc.fat + m.fat,
      fiber: acc.fiber + m.fiber,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );

  return {
    kcal: Math.round(total.kcal),
    protein: Math.round(total.protein * 10) / 10,
    carbs: Math.round(total.carbs * 10) / 10,
    fat: Math.round(total.fat * 10) / 10,
    fiber: Math.round(total.fiber * 10) / 10,
  };
}

/**
 * Hard allergen / dietary restriction filter checked down to every sub-ingredient & sauce.
 * Returns true if the meal is 100% safe for all requested restrictions.
 */
const FORBIDDEN_TAGS_BY_FILTER: Record<AllergenFilter, string[]> = {
  halal: ["non_halal", "pork", "alcohol"],
  vegetarian: ["meat", "poultry", "seafood", "non_vegetarian"],
  vegan: ["meat", "poultry", "seafood", "egg", "dairy", "honey", "non_vegetarian", "non_vegan"],
  nut_free: ["nuts", "peanut", "tree_nut"],
  seafood_free: ["seafood", "fish", "shellfish"],
  dairy_free: ["dairy", "lactose", "milk"],
  egg_free: ["egg"],
  gluten_free: ["gluten", "wheat"],
};

export function isMealSafeForAllergens(
  meal: Pick<HydratedMeal, "ingredients">,
  activeFilters: string[]
): boolean {
  if (!activeFilters || activeFilters.length === 0) return true;

  const forbidden = new Set<string>();
  for (const filter of activeFilters) {
    const tags = FORBIDDEN_TAGS_BY_FILTER[filter as AllergenFilter];
    if (tags) {
      for (const t of tags) forbidden.add(t);
    } else {
      forbidden.add(filter.toLowerCase());
    }
  }

  for (const ing of meal.ingredients) {
    for (const tag of ing.allergenTags) {
      if (forbidden.has(tag.toLowerCase())) {
        return false;
      }
    }
  }
  return true;
}

export interface AggregatedIngredientItem {
  ingredientId: string;
  name: string;
  category: string;
  totalGrams: number;
  stateType: "raw" | "cooked";
  stateLabel: string;
  urtLabels: string[];
  slots: SlotType[];
}

export interface PlanItemForAggregation {
  slotType: SlotType;
  carbScale: number;
  proteinScale: number;
  meal: HydratedMeal;
}

/**
 * Aggregates duplicate ingredients across all meals of a day respecting active portion scales.
 */
export function aggregateDailyIngredients(
  items: PlanItemForAggregation[]
): AggregatedIngredientItem[] {
  const map = new Map<string, AggregatedIngredientItem>();

  for (const item of items) {
    for (const ing of item.meal.ingredients) {
      const grams = getEffectiveIngredientGrams(ing, item.carbScale, item.proteinScale);
      const existing = map.get(ing.ingredientId);
      if (existing) {
        existing.totalGrams = Math.round((existing.totalGrams + grams) * 10) / 10;
        if (!existing.slots.includes(item.slotType)) {
          existing.slots.push(item.slotType);
        }
        if (!existing.urtLabels.includes(ing.urtLabel)) {
          existing.urtLabels.push(ing.urtLabel);
        }
      } else {
        map.set(ing.ingredientId, {
          ingredientId: ing.ingredientId,
          name: ing.name,
          category: ing.category,
          totalGrams: grams,
          stateType: ing.stateType,
          stateLabel: ing.stateType === "raw" ? "Mentah" : "Matang",
          urtLabels: [ing.urtLabel],
          slots: [item.slotType],
        });
      }
    }
  }

  const categoryOrder: Record<string, number> = {
    protein: 1,
    carb: 2,
    veggie: 3,
    fruit: 4,
    dairy: 5,
    seasoning: 6,
  };

  return Array.from(map.values()).sort((a, b) => {
    const diff = (categoryOrder[a.category] ?? 99) - (categoryOrder[b.category] ?? 99);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name, "id");
  });
}

export function formatShoppingListText(
  items: AggregatedIngredientItem[],
  planDate: string
): string {
  const lines: string[] = [`Daftar Belanja NutriDay — ${planDate}`, ""];
  const categoryNames: Record<string, string> = {
    protein: "Sumber Protein",
    carb: "Karbohidrat",
    veggie: "Sayuran",
    fruit: "Buah-buahan",
    dairy: "Susu & Olahan",
    seasoning: "Bumbu, Lemak Sehat & Topping",
  };

  const grouped = new Map<string, AggregatedIngredientItem[]>();
  for (const item of items) {
    const group = grouped.get(item.category) ?? [];
    group.push(item);
    grouped.set(item.category, group);
  }

  for (const [cat, catItems] of grouped.entries()) {
    lines.push(`[${categoryNames[cat] ?? cat}]`);
    for (const item of catItems) {
      lines.push(`- ${item.name}: ${Math.round(item.totalGrams)} g (${item.stateLabel})`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}
