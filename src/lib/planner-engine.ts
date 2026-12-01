import {
  calculateMealNutrition,
  isMealSafeForAllergens,
  sumMacros,
  type DietMode,
  type HydratedMeal,
  type SlotType,
} from "./nutrition";

export const VALID_SCALES = [0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0] as const;

export interface LockedSlotInput {
  slotType: SlotType;
  mealId: string;
  carbScale: number;
  proteinScale: number;
  isLocked: boolean;
  isConsumed?: boolean;
}

export interface GeneratedSlotItem {
  slotType: SlotType;
  meal: HydratedMeal;
  carbScale: number;
  proteinScale: number;
  isLocked: boolean;
  isConsumed: boolean;
}

export interface GeneratePlanInput {
  catalog: HydratedMeal[];
  dietMode: DietMode;
  targetKcal: number;
  targetProteinG: number;
  includeSnack: boolean;
  allergens: string[];
  lockedItems?: LockedSlotInput[];
  /** Optional exclude meal IDs to encourage variety on re-shuffle */
  avoidMealIds?: string[];
  seedRandom?: () => number;
}

export interface GeneratePlanResult {
  items: GeneratedSlotItem[];
  totals: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  kcalPct: number;
  proteinPct: number;
  warnings: string[];
}

function clampScale(val: number): number {
  let closest: number = VALID_SCALES[0];
  let bestDiff = Math.abs(val - closest);
  for (const s of VALID_SCALES) {
    const diff = Math.abs(val - s);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = s;
    }
  }
  return closest;
}

/**
 * Generates a daily meal plan applying:
 * 1) 100% hard allergen filtering (including sauces/sub-ingredients)
 * 2) Respecting locked slots
 * 3) Auto-scaling carb_scale & protein_scale (0.5x..2.0x) to land inside 95%-105% Green Zone
 */
export function generateDailyMealPlan(input: GeneratePlanInput): GeneratePlanResult {
  const rng = input.seedRandom ?? Math.random;
  const slots: SlotType[] = input.includeSnack
    ? ["breakfast", "lunch", "dinner", "snack"]
    : ["breakfast", "lunch", "dinner"];

  const lockedMap = new Map<SlotType, LockedSlotInput>();
  for (const locked of input.lockedItems ?? []) {
    if (locked.isLocked) {
      lockedMap.set(locked.slotType, locked);
    }
  }

  const safeCatalog = input.catalog.filter(
    (m) => m.isPublished && isMealSafeForAllergens(m, input.allergens)
  );
  const avoidSet = new Set(input.avoidMealIds ?? []);
  const warnings: string[] = [];

  const selected: GeneratedSlotItem[] = [];

  for (const slot of slots) {
    const locked = lockedMap.get(slot);
    if (locked) {
      const lockedMeal = input.catalog.find((m) => m.id === locked.mealId);
      if (lockedMeal && isMealSafeForAllergens(lockedMeal, input.allergens)) {
        selected.push({
          slotType: slot,
          meal: lockedMeal,
          carbScale: clampScale(locked.carbScale),
          proteinScale: clampScale(locked.proteinScale),
          isLocked: true,
          isConsumed: Boolean(locked.isConsumed),
        });
        continue;
      }
    }

    // Candidates matching slot & diet mode
    let candidates = safeCatalog.filter(
      (m) => m.slotType === slot && m.dietModes.includes(input.dietMode)
    );
    // Fallback to any allergen-safe meal in the same slot
    if (candidates.length === 0) {
      candidates = safeCatalog.filter((m) => m.slotType === slot);
    }

    if (candidates.length === 0) {
      warnings.push(
        `Tidak ada menu tersedia untuk slot ${slot} dengan kombinasi pantangan saat ini.`
      );
      continue;
    }

    // Encourage variety when user clicks "Acak Ulang"
    const freshCandidates = candidates.filter((m) => !avoidSet.has(m.id));
    const pool = freshCandidates.length > 0 ? freshCandidates : candidates;

    const picked = pool[Math.floor(rng() * pool.length)];
    selected.push({
      slotType: slot,
      meal: picked,
      carbScale: 1.0,
      proteinScale: 1.0,
      isLocked: false,
      isConsumed: false,
    });
  }

  // Auto-scaling coordinate descent on unlocked items to hit 95%..105% kcal & close protein
  const unlockedIndices = selected
    .map((item, idx) => (item.isLocked ? -1 : idx))
    .filter((idx) => idx >= 0);

  const scorePlan = (items: GeneratedSlotItem[]) => {
    const totals = sumMacros(
      items.map((it) => calculateMealNutrition(it.meal.ingredients, it.carbScale, it.proteinScale))
    );
    const kcalRatio = input.targetKcal > 0 ? totals.kcal / input.targetKcal : 1;
    const proteinRatio = input.targetProteinG > 0 ? totals.protein / input.targetProteinG : 1;

    // Heavily penalize being outside [0.95, 1.05] for kcal and [0.90, 1.08] for protein
    let kcalPenalty = Math.abs(kcalRatio - 1.0) * 100;
    if (kcalRatio < 0.95 || kcalRatio > 1.05) {
      kcalPenalty += 40;
    }
    let proteinPenalty = Math.abs(proteinRatio - 1.0) * 70;
    if (proteinRatio < 0.9 || proteinRatio > 1.1) {
      proteinPenalty += 25;
    }

    // Small smoothness penalty so scales don't look extreme unnecessarily
    const scaleVariancePenalty = items.reduce(
      (acc, it) => acc + Math.abs(it.carbScale - 1) * 1.5 + Math.abs(it.proteinScale - 1) * 1.5,
      0
    );

    return kcalPenalty + proteinPenalty + scaleVariancePenalty;
  };

  if (unlockedIndices.length > 0) {
    // First pass: uniform initial scale estimation for faster convergence
    const baseTotals = sumMacros(
      selected.map((it) => calculateMealNutrition(it.meal.ingredients, it.carbScale, it.proteinScale))
    );
    if (baseTotals.kcal > 0) {
      const roughKcalScale = clampScale(input.targetKcal / baseTotals.kcal);
      const roughProteinScale =
        baseTotals.protein > 0 ? clampScale(input.targetProteinG / baseTotals.protein) : 1.0;

      for (const idx of unlockedIndices) {
        selected[idx].carbScale = roughKcalScale;
        selected[idx].proteinScale = roughProteinScale;
      }
    }

    // Iterative coordinate refinement (up to 4 passes)
    for (let pass = 0; pass < 4; pass++) {
      let improved = false;
      for (const idx of unlockedIndices) {
        const item = selected[idx];
        let bestScore = scorePlan(selected);
        let bestCarb = item.carbScale;
        let bestProt = item.proteinScale;

        for (const cScale of VALID_SCALES) {
          for (const pScale of VALID_SCALES) {
            item.carbScale = cScale;
            item.proteinScale = pScale;
            const s = scorePlan(selected);
            if (s < bestScore - 0.01) {
              bestScore = s;
              bestCarb = cScale;
              bestProt = pScale;
              improved = true;
            }
          }
        }
        item.carbScale = bestCarb;
        item.proteinScale = bestProt;
      }
      if (!improved) break;
    }
  }

  const finalTotals = sumMacros(
    selected.map((it) => calculateMealNutrition(it.meal.ingredients, it.carbScale, it.proteinScale))
  );
  const kcalPct = input.targetKcal > 0 ? Math.round((finalTotals.kcal / input.targetKcal) * 100) : 0;
  const proteinPct =
    input.targetProteinG > 0 ? Math.round((finalTotals.protein / input.targetProteinG) * 100) : 0;

  return {
    items: selected,
    totals: finalTotals,
    kcalPct,
    proteinPct,
    warnings,
  };
}

/**
 * Returns up to `limit` (default 5) alternative meals for the same slot,
 * 100% filtered by allergens, sorted by closest kcal & protein match.
 */
export function getSwapAlternatives(params: {
  catalog: HydratedMeal[];
  slotType: SlotType;
  currentMealId: string;
  allergens: string[];
  targetSlotKcal: number;
  targetSlotProtein: number;
  limit?: number;
}): (HydratedMeal & { baseMacros: ReturnType<typeof calculateMealNutrition> })[] {
  const limit = params.limit ?? 5;
  const candidates = params.catalog
    .filter(
      (m) =>
        m.isPublished &&
        m.slotType === params.slotType &&
        m.id !== params.currentMealId &&
        isMealSafeForAllergens(m, params.allergens)
    )
    .map((m) => {
      const baseMacros = calculateMealNutrition(m.ingredients, 1, 1);
      const kcalDiff = Math.abs(baseMacros.kcal - params.targetSlotKcal);
      const proteinDiff = Math.abs(baseMacros.protein - params.targetSlotProtein) * 5;
      return {
        ...m,
        baseMacros,
        _dist: kcalDiff + proteinDiff,
      };
    })
    .sort((a, b) => a._dist - b._dist)
    .slice(0, limit);

  return candidates.map(({ _dist: _ignored, ...rest }) => rest);
}
