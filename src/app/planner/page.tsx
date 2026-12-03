"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";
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
  HelpCircle,
  Copy,
  Flame,
  Check,
  X,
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
import { QuickGuideModal } from "@/components/planner/QuickGuideModal";
import { StreakCelebrationModal } from "@/components/planner/StreakCelebrationModal";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

const ONBOARDING_DISMISSED_KEY = "nutriday_onboarding_done";

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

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
    month: "short",
    timeZone: "UTC",
  }).format(dt);
}

function getGreeting(hour: number | null): string {
  if (hour === null) return "Halo";
  if (hour < 11) return "Selamat Pagi";
  if (hour < 15) return "Selamat Siang";
  if (hour < 18) return "Selamat Sore";
  return "Selamat Malam";
}

function getCurrentMealSlot(hour: number | null, includeSnack: boolean): SlotType | null {
  if (hour === null) return null;
  if (hour < 11) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 18 && includeSnack) return "snack";
  return "dinner";
}

const SLOT_THEME: Record<
  SlotType,
  {
    icon: typeof Sun;
    iconBg: string;
    iconText: string;
    accentBorder: string;
  }
> = {
  breakfast: {
    icon: Sun,
    iconBg: "bg-[#FFFBEB]",
    iconText: "text-[#D97706]",
    accentBorder: "border-l-[#F59E0B]",
  },
  lunch: {
    icon: Utensils,
    iconBg: "bg-[#ECFDF5]",
    iconText: "text-[#059669]",
    accentBorder: "border-l-[#10B981]",
  },
  dinner: {
    icon: Moon,
    iconBg: "bg-[#EEF2FF]",
    iconText: "text-[#4F46E5]",
    accentBorder: "border-l-[#6366F1]",
  },
  snack: {
    icon: Coffee,
    iconBg: "bg-[#FFF1F2]",
    iconText: "text-[#E11D48]",
    accentBorder: "border-l-[#F43F5E]",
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

  const [guideOpen, setGuideOpen] = useState(false);
  const [weighInDue, setWeighInDue] = useState(false);
  const [streakDays, setStreakDays] = useState(0);
  const [streakActiveDates, setStreakActiveDates] = useState<string[]>([]);
  const [streakModal, setStreakModal] = useState<{ open: boolean; justIgnited: boolean }>({
    open: false,
    justIgnited: false,
  });
  const prevActivityRef = useRef<{ date: string; active: boolean } | null>(null);
  const [copying, setCopying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState(true);
  const [clientHour, setClientHour] = useState<number | null>(null);

  useEffect(() => {
    setClientHour(new Date().getHours());
    try {
      const done = localStorage.getItem(ONBOARDING_DISMISSED_KEY);
      setOnboardingDismissed(done === "1");
    } catch {
      setOnboardingDismissed(false);
    }
  }, []);

  function dismissOnboarding() {
    setOnboardingDismissed(true);
    try {
      localStorage.setItem(ONBOARDING_DISMISSED_KEY, "1");
    } catch {}
  }

  function showNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 3500);
  }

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

        const localToday = getLocalTodayIso();
        const [mealsRes, planRes, weightsRes, historyRes] = await Promise.all([
          fetch("/api/meals", { cache: "no-store" }),
          fetch(`/api/plans/${targetDate}`, { cache: "no-store" }),
          fetch("/api/weights", { cache: "no-store" }),
          fetch(`/api/history?days=14&today=${localToday}`, { cache: "no-store" }),
        ]);

        if (weightsRes.ok) {
          const wJson = await weightsRes.json();
          setWeighInDue(Boolean(wJson.summary?.isWeighInDue));
        }

        if (historyRes.ok) {
          const hJson = await historyRes.json();
          setStreakDays(Number(hJson.summary?.streakDays || 0));
          setStreakActiveDates(
            Array.isArray(hJson.summary?.recentActiveDates)
              ? hJson.summary.recentActiveDates
              : []
          );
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
        showNotice("Menu 1 hari penuh sudah disiapkan sesuai target Anda.");
      }
    } finally {
      setGenerating(false);
    }
  }

  async function handleCopyYesterday() {
    setCopying(true);
    try {
      const yesterday = shiftIsoDate(planDate, -1);
      const res = await fetch(`/api/plans/${planDate}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceDate: yesterday }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice(json.error || "Belum ada menu di hari kemarin.");
        return;
      }
      await loadDay(planDate);
      showNotice(json.message || "Menu dari kemarin berhasil disalin!");
    } catch {
      showNotice("Gagal menyalin menu kemarin.");
    } finally {
      setCopying(false);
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

  // Sync streak live & trigger Duolingo-style celebration when today's streak ignites!
  const hasActivityOnPlan = consumedCount > 0 || waterMlConsumed > 0;
  useEffect(() => {
    if (isLoading || !user) return;
    const localToday = getLocalTodayIso();
    const prev = prevActivityRef.current;

    // Detect fresh transition from inactive -> active on TODAY
    const justCompletedFirstToday =
      planDate === localToday &&
      hasActivityOnPlan &&
      prev !== null &&
      prev.date === localToday &&
      !prev.active;

    prevActivityRef.current = { date: planDate, active: hasActivityOnPlan };

    if (justCompletedFirstToday) {
      const celebratedKey = `nutriday_streak_celebrated_${user.id}_${localToday}`;
      let alreadyCelebrated = false;
      try {
        alreadyCelebrated = localStorage.getItem(celebratedKey) === "1";
      } catch {}

      const alreadyActiveTodayInDb = streakActiveDates.includes(localToday);
      const nextStreak = alreadyActiveTodayInDb
        ? Math.max(1, streakDays)
        : Math.max(1, streakDays + 1);
      setStreakDays(nextStreak);
      setStreakActiveDates((dates) =>
        dates.includes(localToday) ? dates : [localToday, ...dates]
      );

      if (!alreadyCelebrated) {
        try {
          localStorage.setItem(celebratedKey, "1");
        } catch {}
        setStreakModal({ open: true, justIgnited: true });
      }
    }

    const timer = setTimeout(() => {
      fetch(`/api/history?days=14&today=${localToday}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((hJson) => {
          if (hJson && typeof hJson.summary?.streakDays === "number") {
            setStreakDays(hJson.summary.streakDays);
            if (Array.isArray(hJson.summary?.recentActiveDates)) {
              setStreakActiveDates(hJson.summary.recentActiveDates);
            }
          }
        })
        .catch(() => {});
    }, 550);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActivityOnPlan, planDate, isLoading, user?.id]);

  const activeSlots: SlotType[] = profile.includeSnack
    ? ["breakfast", "lunch", "dinner", "snack"]
    : ["breakfast", "lunch", "dinner"];

  const currentSlot = getCurrentMealSlot(clientHour, profile.includeSnack);
  const activeModeStyle = MODE_THEME[profile.dietMode] ?? MODE_THEME.healthy;
  const ModeIcon = activeModeStyle.icon;
  const firstName = user?.fullName?.split(" ")[0] || "";

  // First-time 3-step micro-checklist
  const step1Done = items.length > 0;
  const step2Done = consumedCount > 0;
  const step3Done = waterMlConsumed > 0;
  const allOnboardingDone = step1Done && step2Done && step3Done;
  const showOnboardingCard = !onboardingDismissed && !allOnboardingDone && !isLoading;

  useEffect(() => {
    if (allOnboardingDone && !onboardingDismissed) {
      dismissOnboarding();
    }
  }, [allOnboardingDone, onboardingDismissed]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between pb-28 lg:pb-0">
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
        {/* Clean Top Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-semibold text-[#0F5C43]" suppressHydrationWarning>
                {getGreeting(clientHour)}
                {firstName ? `, ${firstName}` : ""} ·{" "}
                {clientHour !== null ? formatDateIndonesian(planDate) : ""}
              </p>
              {streakDays > 0 && (
                <button
                  type="button"
                  onClick={() => setStreakModal({ open: true, justIgnited: false })}
                  title="Lihat progres streak harian Anda"
                  className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-bold text-[#C2410C] transition hover:scale-105 active:scale-95"
                >
                  <Flame className="streak-flicker h-3.5 w-3.5 fill-[#F97316] text-[#F97316]" />
                  {streakDays} hari
                </button>
              )}
            </div>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[#111827]">
              Menu Hari Ini
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div className="flex items-center rounded-2xl border border-[#E5EAE6] bg-white px-1 py-1 shadow-xs">
              <button
                type="button"
                onClick={() => setPlanDate(shiftIsoDate(planDate, -1))}
                aria-label="Hari sebelumnya"
                className="rounded-xl p-1.5 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#111827]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span
                className="px-2.5 text-xs font-semibold tabular-nums text-[#111827]"
                suppressHydrationWarning
              >
                {planDate}
              </span>
              <button
                type="button"
                onClick={() => setPlanDate(shiftIsoDate(planDate, 1))}
                aria-label="Hari berikutnya"
                className="rounded-xl p-1.5 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#111827]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              title="Panduan cara pakai"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E5EAE6] bg-white px-3 py-2 text-xs font-semibold text-[#52606D] shadow-xs transition hover:border-[#10B981] hover:text-[#0F5C43]"
            >
              <HelpCircle className="h-4 w-4" />
              <span>Panduan</span>
            </button>
          </div>
        </div>

        {/* Mobile PWA Install Hint (iOS Safari / Android Chrome only) */}
        <InstallAppBanner />

        {/* Slim, Calm Goal Summary Strip */}
        <div
          className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r ${activeModeStyle.bannerGradient} px-4 py-3.5 text-white shadow-sm sm:px-5`}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ModeIcon className="h-4 w-4 text-white" />
            </span>
            <div className="text-xs sm:text-sm">
              <p className="font-bold">
                {DIET_MODE_META[profile.dietMode].label} ·{" "}
                <span className="tabular-nums">
                  {calculation.targetKcal.toLocaleString("id-ID")} kkal/hari
                </span>
              </p>
              <p className="text-[11px] text-white/85 tabular-nums">
                {profile.dietMode === "healthy"
                  ? `Jaga berat stabil di ${profile.weightKg} kg`
                  : calculation.goalReached
                  ? `Target ${calculation.targetWeightKg} kg tercapai!`
                  : `BB ${profile.weightKg} → ${calculation.targetWeightKg} kg · Est. ± ${calculation.estimatedWeeks} minggu`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {weighInDue && (
              <Link
                href="/history"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#0F5C43] shadow-xs transition hover:bg-[#ECFDF5]"
              >
                <Scale className="h-3.5 w-3.5" />
                Timbang
              </Link>
            )}
            <Link
              href="/setup"
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Ubah
            </Link>
          </div>
        </div>

        {/* First-Time 3-Step Mini Checklist (Auto-hides once user gets started) */}
        {showOnboardingCard && (
          <div className="card-fresh relative mt-4 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4">
            <button
              type="button"
              onClick={dismissOnboarding}
              aria-label="Tutup panduan awal"
              className="absolute right-3 top-3 rounded-lg p-1 text-[#64748B] hover:bg-white/70"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <p className="text-xs font-bold text-[#0F5C43]">
              Mulai Cepat (3 Langkah Ringan)
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { done: step1Done, text: "1. Tambah 1 makanan" },
                { done: step2Done, text: "2. Centang 'Sudah Dimakan'" },
                { done: step3Done, text: "3. Catat 1 gelas air" },
              ].map((s) => (
                <div
                  key={s.text}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                    s.done
                      ? "bg-[#DCFCE7] text-[#15803D] line-through"
                      : "bg-white/90 text-[#334155]"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                      s.done ? "bg-[#10B981] text-white" : "border border-[#CBD5E1]"
                    }`}
                  >
                    {s.done && <Check className="h-2.5 w-2.5" />}
                  </span>
                  <span>{s.text}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Single Streamlined Quick-Action Row */}
        <div className="card-fresh mt-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["cutting", "bulking", "healthy"] as DietMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => changeDietMode(mode)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  profile.dietMode === mode
                    ? MODE_THEME[mode].activePill
                    : "bg-[#F3F6F4] text-[#52606D] hover:bg-[#E7EFEA] hover:text-[#111827]"
                }`}
              >
                {DIET_MODE_META[mode].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={copying}
              onClick={handleCopyYesterday}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DE] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#10B981] hover:text-[#0F5C43] disabled:opacity-60"
            >
              <Copy className="h-3.5 w-3.5" />
              {copying ? "Menyalin..." : "Salin Kemarin"}
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleExplicitAutoFill}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C43] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B4633] disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isGenerating ? "Mengisi..." : "Isi Otomatis"}
            </button>
          </div>
        </div>

        {notice && (
          <div className="mt-3 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#047857]">
            {notice}
          </div>
        )}

        {/* Main 2-Column Workspace */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Clean Meal Time Sections */}
          <div className="space-y-3.5 lg:col-span-8">
            {isLoading ? (
              <div className="space-y-3.5">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-28 animate-pulse rounded-3xl border border-[#E5EAE6] bg-white"
                  />
                ))}
              </div>
            ) : (
              activeSlots.map((slot) => {
                const slotItems = items.filter((it) => it.slotType === slot);
                const theme = SLOT_THEME[slot];
                const SlotIcon = theme.icon;
                const isNow = slot === currentSlot;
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
                    className={`card-fresh rounded-3xl border-l-4 ${theme.accentBorder} p-4 sm:p-5`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${theme.iconBg} ${theme.iconText}`}
                        >
                          <SlotIcon className="h-4 w-4" />
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-bold text-[#111827]">
                            {SLOT_LABELS[slot]}
                          </h2>
                          {isNow && (
                            <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                              Sekarang
                            </span>
                          )}
                          {slotKcal > 0 && (
                            <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#475569]">
                              {slotKcal} kkal
                            </span>
                          )}
                        </div>
                      </div>

                      {slotItems.length > 0 && (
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
                            className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#10B981] hover:text-[#0F5C43]"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Menu
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCustomModal({ open: true, slotType: slot })
                            }
                            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${theme.iconBg} ${theme.iconText} hover:opacity-90`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Tulis
                          </button>
                        </div>
                      )}
                    </div>

                    {slotItems.length === 0 ? (
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-[#DCE3DD] bg-[#F9FBFA] px-3 py-4">
                        <button
                          type="button"
                          onClick={() =>
                            setCustomModal({ open: true, slotType: slot })
                          }
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${theme.iconBg} ${theme.iconText} hover:opacity-90`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Tulis Makanan Sendiri
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPickerState({
                              open: true,
                              mode: "add",
                              slotType: slot,
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5DE] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] transition hover:border-[#10B981] hover:text-[#0F5C43]"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Pilih Rekomendasi
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3.5 space-y-2.5">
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

      {/* Quick / Custom Food Modal */}
      <CustomMealModal
        open={customModal.open}
        defaultSlot={customModal.slotType}
        defaultDietMode={profile.dietMode}
        onCreated={async (newMeal, targetSlot) => {
          if (customModal.swapItemId) {
            swapMeal(customModal.swapItemId, newMeal);
          } else {
            await addMealToSlot(newMeal, targetSlot);
          }
        }}
        onReuseExisting={async (existingMeal, targetSlot) => {
          if (customModal.swapItemId) {
            swapMeal(customModal.swapItemId, existingMeal);
          } else {
            await addMealToSlot(existingMeal, targetSlot);
          }
        }}
        onCustomMealChanged={() => {
          void loadDay(planDate);
        }}
        onClose={() => setCustomModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Plain-Indonesian Quick Guide & Glossary Modal */}
      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Duolingo-Style Daily Streak Celebration Modal */}
      <StreakCelebrationModal
        open={streakModal.open}
        streakDays={streakDays}
        todayIso={getLocalTodayIso()}
        activeDates={streakActiveDates}
        justIgnited={streakModal.justIgnited}
        onClose={() => setStreakModal({ open: false, justIgnited: false })}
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
