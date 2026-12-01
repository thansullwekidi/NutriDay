"use client";

import { create } from "zustand";
import {
  calculateNutritionTargets,
  type DietMode,
  type HydratedMeal,
  type ProfileCalculationResult,
} from "@/lib/nutrition";
import {
  saveGuestPlan,
  saveGuestProfile,
  type GuestProfileState,
  type PlannerItemState,
} from "@/lib/guest-storage";

export interface ClientUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  role: "user" | "admin";
  emailVerifiedAt?: string | null;
}

interface PlannerStoreState {
  user: ClientUser | null;
  profile: GuestProfileState;
  calculation: ProfileCalculationResult;
  planDate: string;
  items: PlannerItemState[];
  waterMlConsumed: number;
  catalog: HydratedMeal[];
  isLoading: boolean;
  isGenerating: boolean;
  lastSavedAt: string | null;
  authModalOpen: boolean;
  authModalReason: "save" | "checkin" | "general";

  setUser: (user: ClientUser | null) => void;
  setCatalog: (meals: HydratedMeal[]) => void;
  setProfile: (profile: GuestProfileState, persistToGuest?: boolean) => void;
  setPlanDate: (date: string) => void;
  setPlanState: (params: {
    planDate: string;
    items: PlannerItemState[];
    waterMlConsumed: number;
  }) => void;
  setLoading: (loading: boolean) => void;
  setGenerating: (generating: boolean) => void;
  openAuthModal: (reason?: "save" | "checkin" | "general") => void;
  closeAuthModal: () => void;

  // Instant (<100ms) real-time mutations
  addItem: (item: PlannerItemState) => void;
  removeItem: (itemId: string) => void;
  adjustScale: (itemId: string, kind: "carb" | "protein", delta: number) => void;
  toggleLock: (itemId: string) => void;
  toggleConsumed: (itemId: string) => void;
  swapMeal: (itemId: string, newMeal: HydratedMeal) => void;
  adjustWater: (deltaMl: number) => void;
  changeDietMode: (mode: DietMode) => void;
}

export const DEFAULT_PROFILE: GuestProfileState = {
  gender: "male",
  age: 26,
  weightKg: 68,
  targetWeightKg: 68,
  heightCm: 172,
  activityLevel: "moderate",
  dietMode: "healthy",
  calorieDelta: 400,
  durationWeeks: 4,
  includeSnack: true,
  allergens: ["halal"],
};

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function clampScaleStep(val: number): number {
  const rounded = Math.round(val * 4) / 4;
  return Math.min(2.0, Math.max(0.5, rounded));
}

function persistIfGuest(state: {
  user: ClientUser | null;
  profile: GuestProfileState;
  calculation: ProfileCalculationResult;
  planDate: string;
  items: PlannerItemState[];
  waterMlConsumed: number;
}) {
  if (!state.user) {
    saveGuestPlan({
      planDate: state.planDate,
      dietMode: state.profile.dietMode,
      targetKcal: state.calculation.targetKcal,
      targetProteinG: state.calculation.targetProteinG,
      waterMlConsumed: state.waterMlConsumed,
      items: state.items,
    });
  }
}

export const usePlannerStore = create<PlannerStoreState>((set, get) => ({
  user: null,
  profile: DEFAULT_PROFILE,
  calculation: calculateNutritionTargets(DEFAULT_PROFILE),
  planDate: todayIso(),
  items: [],
  waterMlConsumed: 0,
  catalog: [],
  isLoading: true,
  isGenerating: false,
  lastSavedAt: null,
  authModalOpen: false,
  authModalReason: "general",

  setUser: (user) => set({ user }),
  setCatalog: (catalog) => set({ catalog }),

  setProfile: (profile, persistToGuest = true) => {
    const calculation = calculateNutritionTargets(profile);
    set({ profile, calculation });
    if (persistToGuest && !get().user) {
      saveGuestProfile(profile);
    }
  },

  setPlanDate: (planDate) => set({ planDate }),

  setPlanState: ({ planDate, items, waterMlConsumed }) => {
    set({ planDate, items, waterMlConsumed, lastSavedAt: new Date().toISOString() });
    const s = get();
    persistIfGuest(s);
  },

  setLoading: (isLoading) => set({ isLoading }),
  setGenerating: (isGenerating) => set({ isGenerating }),

  openAuthModal: (reason = "general") =>
    set({ authModalOpen: true, authModalReason: reason }),
  closeAuthModal: () => set({ authModalOpen: false }),

  addItem: (item) => {
    const state = get();
    set({ items: [...state.items, item] });
  },

  removeItem: (itemId) => {
    const state = get();
    const nextItems = state.items.filter((i) => i.id !== itemId);
    set({ items: nextItems });

    if (state.user && !itemId.startsWith("guest-")) {
      void fetch(`/api/plans/${state.planDate}/items/${itemId}`, {
        method: "DELETE",
      });
    }
  },

  adjustScale: (itemId, kind, delta) => {
    const state = get();
    let updatedItem: PlannerItemState | null = null;
    const nextItems = state.items.map((item) => {
      if (item.id !== itemId) return item;
      const next =
        kind === "carb"
          ? { ...item, carbScale: clampScaleStep(item.carbScale + delta) }
          : { ...item, proteinScale: clampScaleStep(item.proteinScale + delta) };
      updatedItem = next;
      return next;
    });

    set({ items: nextItems });
    persistIfGuest({ ...state, items: nextItems });

    if (state.user && updatedItem && !itemId.startsWith("guest-")) {
      const target = updatedItem as PlannerItemState;
      void fetch(`/api/plans/${state.planDate}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carbScale: target.carbScale,
          proteinScale: target.proteinScale,
        }),
      });
    }
  },

  toggleLock: (itemId) => {
    const state = get();
    let nextLocked = false;
    const nextItems = state.items.map((item) => {
      if (item.id !== itemId) return item;
      nextLocked = !item.isLocked;
      return { ...item, isLocked: nextLocked };
    });

    set({ items: nextItems });
    persistIfGuest({ ...state, items: nextItems });

    if (state.user && !itemId.startsWith("guest-")) {
      void fetch(`/api/plans/${state.planDate}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLocked: nextLocked }),
      });
    }
  },

  toggleConsumed: (itemId) => {
    const state = get();
    // PRD 3.1: Daily Check-In requires account -> open Auth Gate Modal for Guest
    if (!state.user) {
      set({ authModalOpen: true, authModalReason: "checkin" });
      return;
    }

    let nextConsumed = false;
    const nextItems = state.items.map((item) => {
      if (item.id !== itemId) return item;
      nextConsumed = !item.isConsumed;
      return { ...item, isConsumed: nextConsumed };
    });

    set({ items: nextItems });
    if (!itemId.startsWith("guest-")) {
      void fetch(`/api/plans/${state.planDate}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isConsumed: nextConsumed }),
      });
    }
  },

  swapMeal: (itemId, newMeal) => {
    const state = get();
    const nextItems = state.items.map((item) => {
      if (item.id !== itemId) return item;
      return {
        ...item,
        meal: newMeal,
        carbScale: 1.0,
        proteinScale: 1.0,
        isConsumed: false,
      };
    });

    set({ items: nextItems });
    persistIfGuest({ ...state, items: nextItems });

    if (state.user && !itemId.startsWith("guest-")) {
      void fetch(`/api/plans/${state.planDate}/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mealId: newMeal.id,
          carbScale: 1.0,
          proteinScale: 1.0,
          isConsumed: false,
        }),
      });
    }
  },

  adjustWater: (deltaMl) => {
    const state = get();
    const nextWater = Math.max(0, Math.min(10000, state.waterMlConsumed + deltaMl));
    set({ waterMlConsumed: nextWater });
    persistIfGuest({ ...state, waterMlConsumed: nextWater });

    if (state.user) {
      void fetch(`/api/plans/${state.planDate}/water`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ waterMlConsumed: nextWater }),
      });
    }
  },

  changeDietMode: (dietMode) => {
    const state = get();
    const w = state.profile.weightKg;
    let nextTargetWeight = state.profile.targetWeightKg ?? w;
    if (dietMode === "cutting" && nextTargetWeight >= w) {
      nextTargetWeight = Math.max(40, Math.round((w - 5) * 10) / 10);
    } else if (dietMode === "bulking" && nextTargetWeight <= w) {
      nextTargetWeight = Math.round((w + 5) * 10) / 10;
    } else if (dietMode === "healthy") {
      nextTargetWeight = w;
    }

    const nextProfile: GuestProfileState = {
      ...state.profile,
      dietMode,
      targetWeightKg: nextTargetWeight,
    };
    const calculation = calculateNutritionTargets(nextProfile);
    set({ profile: nextProfile, calculation });
    if (!state.user) {
      saveGuestProfile(nextProfile);
    } else {
      void fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextProfile),
      });
    }
  },
}));
