"use client";

import React, { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Plus,
  BookOpen,
  Sun,
  Utensils,
  Moon,
  Coffee,
  TrendingDown,
  TrendingUp,
  HeartPulse,
  Scale,
} from "lucide-react";
import {
  calculateMealNutrition,
  DIET_MODE_META,
  SLOT_LABELS,
  sumMacros,
  type DietMode,
  type HydratedMeal,
  type SlotType,
} from "@/lib/nutrition";
import type { GuestProfileState, PlannerItemState } from "@/lib/guest-storage";
import { usePlannerStore } from "@/store/planner-store";
import { MealSlotCard } from "@/components/planner/MealSlotCard";
import { NutritionPanel } from "@/components/planner/NutritionPanel";
import { SwapModal } from "@/components/planner/SwapModal";
import { CustomMealModal } from "@/components/planner/CustomMealModal";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatDateIndonesian(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(dt);
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 11) return "Selamat Pagi";
  if (h < 15) return "Selamat Siang";
  if (h < 18) return "Selamat Sore";
  return "Selamat Malam";
}

const SLOT_THEME: Record<
  SlotType,
  {
    icon: typeof Sun;
    iconBg: string;
    iconText: string;
    accentBorder: string;
    hint: string;
  }
> = {
  breakfast: {
    icon: Sun,
    iconBg: "bg-[#FFFBEB]",
    iconText: "text-[#D97706]",
    accentBorder: "border-l-[#F59E0B]",
    hint: "Awali hari dengan energi & protein seimbang",
  },
  lunch: {
    icon: Utensils,
    iconBg: "bg-[#ECFDF5]",
    iconText: "text-[#059669]",
    accentBorder: "border-l-[#10B981]",
    hint: "Porsi utama siang untuk menjaga fokus & tenaga",
  },
  dinner: {
    icon: Moon,
    iconBg: "bg-[#EEF2FF]",
    iconText: "text-[#4F46E5]",
    accentBorder: "border-l-[#6366F1]",
    hint: "Pilihan makan malam nyaman sebelum istirahat",
  },
  snack: {
    icon: Coffee,
    iconBg: "bg-[#FFF1F2]",
    iconText: "text-[#E11D48]",
    accentBorder: "border-l-[#F43F5E]",
    hint: "Camilan ringan pengisi energi di sela aktivitas",
  },
};

const MODE_THEME: Record<
  DietMode,
  {
    bannerGradient: string;
    activePill: string;
    icon: typeof TrendingDown;
  }
> = {
  cutting: {
    bannerGradient: "from-[#065F46] via-[#0F5C43] to-[#0D9488]",
    activePill: "bg-[#059669] text-white shadow-xs",
    icon: TrendingDown,
  },
  bulking: {
    bannerGradient: "from-[#9A3412] via-[#C2410C] to-[#EA580C]",
    activePill: "bg-[#EA580C] text-white shadow-xs",
    icon: TrendingUp,
  },
  healthy: {
    bannerGradient: "from-[#0F4C5C] via-[#0E7490] to-[#0D9488]",
    activePill: "bg-[#0D9488] text-white shadow-xs",
    icon: HeartPulse,
  },
};

function PlannerWorkspace() {
  const router = useRouter();
  const user = usePlannerStore((s) => s.user);
  const profile = usePlannerStore((s) => s.profile);
  const calculation = usePlannerStore((s) => s.calculation);
  const planDate = usePlannerStore((s) => s.planDate);
  const items = usePlannerStore((s) => s.items);
  const waterMlConsumed = usePlannerStore((s) => s.waterMlConsumed);
  const catalog = usePlannerStore((s) => s.catalog);
  const isLoading = usePlannerStore((s) => s.isLoading);
  const isGenerating = usePlannerStore((s) => s.isGenerating);

  const setUser = usePlannerStore((s) => s.setUser);
  const setCatalog = usePlannerStore((s) => s.setCatalog);
  const setProfile = usePlannerStore((s) => s.setProfile);
  const setPlanDate = usePlannerStore((s) => s.setPlanDate);
  const setPlanState = usePlannerStore((s) => s.setPlanState);
  const setLoading = usePlannerStore((s) => s.setLoading);
  const setGenerating = usePlannerStore((s) => s.setGenerating);
  const addItem = usePlannerStore((s) => s.addItem);
  const removeItem = usePlannerStore((s) => s.removeItem);
  const adjustScale = usePlannerStore((s) => s.adjustScale);
  const toggleConsumed = usePlannerStore((s) => s.toggleConsumed);
  const swapMeal = usePlannerStore((s) => s.swapMeal);
  const adjustWater = usePlannerStore((s) => s.adjustWater);
  const changeDietMode = usePlannerStore((s) => s.changeDietMode);

  const [pickerState, setPickerState] = useState<{
    open: boolean;
    mode: "add" | "swap";
    slotType: SlotType;
    swapItem?: PlannerItemState;
  }>({ open: false, mode: "add", slotType: "breakfast" });

  const [customModal, setCustomModal] = useState<{
    open: boolean;
    slotType: SlotType;
    swapItemId?: string;
  }>({ open: false, slotType: "breakfast" });

  const [weighInDue, setWeighInDue] = useState(false);

  const loadDay = useCallback(
    async (targetDate: string) => {
      setLoading(true);
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        const meJson = meRes.ok ? await meRes.json() : { user: null, profile: null };

        if (!meJson.user) {
          router.replace("/login?next=/planner");
          return;
        }
        setUser(meJson.user);

        if (!meJson.profile) {
          router.replace("/setup");
          return;
        }

        const activeProfile: GuestProfileState = {
          gender: meJson.profile.gender,
          age: meJson.profile.age,
          weightKg: meJson.profile.weightKg,
          targetWeightKg: meJson.profile.targetWeightKg ?? meJson.profile.weightKg,
          heightCm: meJson.profile.heightCm,
          activityLevel: meJson.profile.activityLevel,
          dietMode: meJson.profile.dietMode,
          calorieDelta: meJson.profile.calorieDelta ?? 400,
          durationWeeks: meJson.profile.durationWeeks ?? 4,
          includeSnack: meJson.profile.includeSnack,
          allergens: meJson.profile.allergens ?? [],
        };
        setProfile(activeProfile, false);

        const [mealsRes, planRes, weightsRes] = await Promise.all([
          fetch("/api/meals", { cache: "no-store" }),
          fetch(`/api/plans/${targetDate}`, { cache: "no-store" }),
          fetch("/api/weights", { cache: "no-store" }),
        ]);

        if (weightsRes.ok) {
          const wJson = await weightsRes.json();
          setWeighInDue(Boolean(wJson.summary?.isWeighInDue));
        }

        if (mealsRes.ok) {
          const mealsJson = await mealsRes.json();
          setCatalog(mealsJson.meals || []);
        }

        const planJson = planRes.ok ? await planRes.json() : { plan: null };
        if (planJson.plan) {
          setPlanState({
            planDate: planJson.plan.planDate,
            items: planJson.plan.items || [],
            waterMlConsumed: planJson.plan.waterMlConsumed ?? 0,
          });
        } else {
          setPlanState({
            planDate: targetDate,
            items: [],
            waterMlConsumed: 0,
          });
        }
      } finally {
        setLoading(false);
      }
    },
    [router, setCatalog, setLoading, setPlanState, setProfile, setUser]
  );

  useEffect(() => {
    void loadDay(planDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planDate]);

  async function handleExplicitAutoFill() {
    setGenerating(true);
    try {
      const calc = usePlannerStore.getState().calculation;
      const res = await fetch("/api/plans/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planDate,
          dietMode: profile.dietMode,
          targetKcal: calc.targetKcal,
          targetProteinG: calc.targetProteinG,
          includeSnack: profile.includeSnack,
          allergens: profile.allergens,
          persist: true,
        }),
      });
      const json = await res.json();
      if (res.ok && json.plan) {
        setPlanState({
          planDate: json.plan.planDate,
          items: json.plan.items,
          waterMlConsumed: json.plan.waterMlConsumed ?? waterMlConsumed,
        });
      }
    } finally {
      setGenerating(false);
    }
  }

  async function addMealToSlot(meal: HydratedMeal, slotType: SlotType) {
    const res = await fetch(`/api/plans/${planDate}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mealId: meal.id,
        slotType,
        carbScale: 1.0,
        proteinScale: 1.0,
        isConsumed: false,
      }),
    });
    const json = await res.json();
    if (res.ok && json.item) {
      addItem({
        id: json.item.id,
        slotType: json.item.slotType,
        carbScale: json.item.carbScale,
        proteinScale: json.item.proteinScale,
        isLocked: json.item.isLocked,
        isConsumed: json.item.isConsumed,
        meal: json.item.meal,
      });
    }
  }

  const plannedTotals = useMemo(
    () =>
      sumMacros(
        items.map((it) =>
          calculateMealNutrition(it.meal.ingredients, it.carbScale, it.proteinScale)
        )
      ),
    [items]
  );

  const consumedTotals = useMemo(
    () =>
      sumMacros(
        items
          .filter((it) => it.isConsumed)
          .map((it) =>
            calculateMealNutrition(it.meal.ingredients, it.carbScale, it.proteinScale)
          )
      ),
    [items]
  );

  const consumedCount = useMemo(
    () => items.filter((i) => i.isConsumed).length,
    [items]
  );

  const activeSlots: SlotType[] = profile.includeSnack
    ? ["breakfast", "lunch", "dinner", "snack"]
    : ["breakfast", "lunch", "dinner"];

  const activeModeStyle = MODE_THEME[profile.dietMode] ?? MODE_THEME.healthy;
  const ModeIcon = activeModeStyle.icon;
  const firstName = user?.fullName?.split(" ")[0] || "";

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between pb-28 lg:pb-0">
      <div className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-6">
        {/* Top Greeting & Date Switcher */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-[#0F5C43]">
              {getGreeting()}
              {firstName ? `, ${firstName}` : ""} · {formatDateIndonesian(planDate)}
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[#111827]">
              Menu Hari Ini
            </h1>
          </div>

          <div className="flex items-center self-start rounded-2xl border border-[#E5EAE6] bg-white px-1 py-1 shadow-xs">
            <button
              type="button"
              onClick={() => setPlanDate(shiftIsoDate(planDate, -1))}
              aria-label="Hari sebelumnya"
              className="rounded-xl p-2 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#111827]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-semibold tabular-nums text-[#111827]">
              {planDate}
            </span>
            <button
              type="button"
              onClick={() => setPlanDate(shiftIsoDate(planDate, 1))}
              aria-label="Hari berikutnya"
              className="rounded-xl p-2 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#111827]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Vibrant Goal Spotlight Banner (Adapts color to Bulking / Cutting / Healthy!) */}
        <div
          className={`mt-5 rounded-3xl bg-gradient-to-r ${activeModeStyle.bannerGradient} p-5 text-white shadow-md sm:p-6`}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
                <ModeIcon className="h-5 w-5 text-white" />
              </span>
              <div>
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
                  Mode {DIET_MODE_META[profile.dietMode].label}
                </span>
                <p className="mt-1.5 text-base font-bold sm:text-lg">
                  {profile.dietMode === "healthy"
                    ? `Jaga berat stabil di ${profile.weightKg} kg · Program ${calculation.estimatedWeeks} minggu`
                    : calculation.goalReached
                    ? `Target berat ${calculation.targetWeightKg} kg tercapai!`
                    : `${profile.weightKg} kg → ${calculation.targetWeightKg} kg (${
                        profile.dietMode === "cutting" ? "Turun" : "Naik"
                      } ${Math.abs(calculation.weightDiffKg)} kg · Est. ± ${
                        calculation.estimatedWeeks
                      } minggu)`}
                </p>
                <p className="mt-0.5 text-xs text-white/85 tabular-nums">
                  Energi tubuh (TDEE) {calculation.tdee.toLocaleString("id-ID")} kkal →
                  Target harian{" "}
                  <strong>{calculation.targetKcal.toLocaleString("id-ID")} kkal</strong>{" "}
                  · Protein <strong>{calculation.targetProteinG}g</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {weighInDue && (
                <Link
                  href="/history"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#0F5C43] shadow-xs transition hover:bg-[#ECFDF5]"
                >
                  <Scale className="h-3.5 w-3.5" />
                  Timbang Mingguan
                </Link>
              )}
              <Link
                href="/setup"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Ubah Target
              </Link>
            </div>
          </div>
        </div>

        {/* Clean Action Toolbar */}
        <div className="card-fresh mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["cutting", "bulking", "healthy"] as DietMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => changeDietMode(mode)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  profile.dietMode === mode
                    ? MODE_THEME[mode].activePill
                    : "bg-[#F3F6F4] text-[#52606D] hover:bg-[#E7EFEA] hover:text-[#111827]"
                }`}
              >
                {DIET_MODE_META[mode].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setCustomModal({ open: true, slotType: "breakfast" })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C43] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B4633]"
            >
              <Plus className="h-3.5 w-3.5" />
              Makanan Sendiri
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleExplicitAutoFill}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DE] bg-[#F6FAF7] px-3.5 py-2 text-xs font-semibold text-[#0F5C43] transition hover:bg-[#ECFDF5] disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isGenerating ? "Mengisi..." : "Isi Otomatis"}
            </button>
          </div>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Color-Coded Meal Time Sections */}
          <div className="space-y-4 lg:col-span-8">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-32 animate-pulse rounded-3xl border border-[#E5EAE6] bg-white"
                  />
                ))}
              </div>
            ) : (
              activeSlots.map((slot) => {
                const slotItems = items.filter((it) => it.slotType === slot);
                const theme = SLOT_THEME[slot];
                const SlotIcon = theme.icon;
                const slotKcal = slotItems.reduce(
                  (sum, it) =>
                    sum +
                    calculateMealNutrition(
                      it.meal.ingredients,
                      it.carbScale,
                      it.proteinScale
                    ).kcal,
                  0
                );

                return (
                  <section
                    key={slot}
                    className={`card-fresh rounded-3xl border-l-4 ${theme.accentBorder} p-5`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${theme.iconBg} ${theme.iconText}`}
                        >
                          <SlotIcon className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-sm font-bold text-[#111827]">
                              {SLOT_LABELS[slot]}
                            </h2>
                            {slotKcal > 0 && (
                              <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#475569]">
                                {slotKcal} kkal
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#64748B]">{theme.hint}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPickerState({
                              open: true,
                              mode: "add",
                              slotType: slot,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#10B981] hover:text-[#0F5C43]"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Rekomendasi
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomModal({ open: true, slotType: slot })
                          }
                          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${theme.iconBg} ${theme.iconText} hover:opacity-90`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tambah Sendiri
                        </button>
                      </div>
                    </div>

                    {slotItems.length === 0 ? (
                      <div className="mt-3.5 rounded-2xl border border-dashed border-[#DCE3DD] bg-[#F9FBFA] px-4 py-5 text-center">
                        <p className="text-xs text-[#64748B]">
                          Belum ada makanan untuk {SLOT_LABELS[slot].toLowerCase()}.
                          Pilih rekomendasi atau ketik makanan Anda sendiri.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {slotItems.map((item) => (
                          <MealSlotCard
                            key={item.id}
                            item={item}
                            onAdjustScale={(kind, delta) =>
                              adjustScale(item.id, kind, delta)
                            }
                            onToggleConsumed={() => toggleConsumed(item.id)}
                            onOpenSwap={() =>
                              setPickerState({
                                open: true,
                                mode: "swap",
                                slotType: slot,
                                swapItem: item,
                              })
                            }
                            onRemove={() => removeItem(item.id)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>

          {/* Right: Visual Calorie Donut Ring + Macro Bars + Water Glasses */}
          <div className="lg:col-span-4">
            <NutritionPanel
              plannedTotals={plannedTotals}
              consumedTotals={consumedTotals}
              calculation={calculation}
              waterMlConsumed={waterMlConsumed}
              consumedCount={consumedCount}
              totalSlots={items.length}
              onAdjustWater={adjustWater}
            />
          </div>
        </div>
      </div>

      {/* Recommendation Picker / Swap Modal */}
      <SwapModal
        open={pickerState.open}
        mode={pickerState.mode}
        slotType={pickerState.slotType}
        defaultDietMode={profile.dietMode}
        catalog={catalog}
        allergens={profile.allergens}
        currentMealTitle={pickerState.swapItem?.meal.title}
        onSelect={async (meal) => {
          if (pickerState.mode === "swap" && pickerState.swapItem) {
            swapMeal(pickerState.swapItem.id, meal);
          } else {
            await addMealToSlot(meal, pickerState.slotType);
          }
          setPickerState((prev) => ({ ...prev, open: false }));
        }}
        onCreateCustom={() => {
          const slot = pickerState.slotType;
          const swapId = pickerState.swapItem?.id;
          setPickerState((prev) => ({ ...prev, open: false }));
          setCustomModal({ open: true, slotType: slot, swapItemId: swapId });
        }}
        onClose={() => setPickerState((prev) => ({ ...prev, open: false }))}
      />

      {/* Custom Food Builder Modal */}
      <CustomMealModal
        open={customModal.open}
        defaultSlot={customModal.slotType}
        defaultDietMode={profile.dietMode}
        onCreated={async (newMeal) => {
          setCatalog([newMeal, ...catalog]);
          if (customModal.swapItemId) {
            swapMeal(customModal.swapItemId, newMeal);
          } else {
            await addMealToSlot(newMeal, newMeal.slotType);
          }
        }}
        onClose={() => setCustomModal((prev) => ({ ...prev, open: false }))}
      />

      <MedicalDisclaimer />
    </div>
  );
}

export default function PlannerPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-[#64748B]">
          Memuat menu harian...
        </div>
      }
    >
      <PlannerWorkspace />
    </Suspense>
  );
}
