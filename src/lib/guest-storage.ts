import type {
  ActivityLevel,
  DietMode,
  Gender,
  HydratedMeal,
  SlotType,
} from "./nutrition";

/**
 * LocalStorage helper strictly for Guest nutrition profile & daily plan.
 * Authentication tokens are NEVER stored here (HTTP-only cookies only, PRD 3.2).
 */
const GUEST_STORAGE_KEY = "nutriday_guest_v1";

export interface GuestProfileState {
  gender: Gender;
  age: number;
  weightKg: number;
  targetWeightKg?: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  dietMode: DietMode;
  calorieDelta?: number;
  durationWeeks?: number;
  includeSnack: boolean;
  allergens: string[];
}

export interface PlannerItemState {
  id: string;
  slotType: SlotType;
  carbScale: number;
  proteinScale: number;
  isLocked: boolean;
  isConsumed: boolean;
  meal: HydratedMeal;
}

export interface GuestPlanState {
  planDate: string;
  dietMode: DietMode;
  targetKcal: number;
  targetProteinG: number;
  waterMlConsumed: number;
  items: PlannerItemState[];
}

export interface StoredGuestBundle {
  profile?: GuestProfileState;
  plan?: GuestPlanState;
  updatedAt: string;
}

export function loadGuestData(): StoredGuestBundle | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredGuestBundle;
  } catch {
    return null;
  }
}

export function saveGuestProfile(profile: GuestProfileState): void {
  if (typeof window === "undefined") return;
  const existing = loadGuestData() ?? { updatedAt: new Date().toISOString() };
  const next: StoredGuestBundle = {
    ...existing,
    profile,
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
}

export function saveGuestPlan(plan: GuestPlanState): void {
  if (typeof window === "undefined") return;
  const existing = loadGuestData() ?? { updatedAt: new Date().toISOString() };
  const next: StoredGuestBundle = {
    ...existing,
    plan,
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
}

export function buildGuestSyncPayload() {
  const data = loadGuestData();
  if (!data) return undefined;
  return {
    profile: data.profile,
    plan: data.plan
      ? {
          planDate: data.plan.planDate,
          dietMode: data.plan.dietMode,
          targetKcal: data.plan.targetKcal,
          targetProteinG: data.plan.targetProteinG,
          waterMlConsumed: data.plan.waterMlConsumed,
          items: data.plan.items.map((it) => ({
            mealId: it.meal.id,
            slotType: it.slotType,
            carbScale: it.carbScale,
            proteinScale: it.proteinScale,
            isLocked: it.isLocked,
            isConsumed: it.isConsumed,
          })),
        }
      : undefined,
  };
}

export function clearGuestData(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(GUEST_STORAGE_KEY);
}
