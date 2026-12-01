"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Check,
  Clock,
  TrendingUp,
  TrendingDown,
  HeartPulse,
} from "lucide-react";
import {
  ALLERGEN_OPTIONS,
  DIET_MODE_META,
  SLOT_LABELS,
  type DietMode,
  type HydratedMeal,
  type MacroTotals,
  type SlotType,
} from "@/lib/nutrition";
import { CustomMealModal } from "@/components/planner/CustomMealModal";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

type CatalogMeal = HydratedMeal & { baseMacros: MacroTotals };

const MODE_TAB_STYLES: Record<
  DietMode,
  { active: string; badge: string; icon: typeof TrendingUp }
> = {
  bulking: {
    active: "bg-gradient-to-r from-[#C2410C] to-[#EA580C] text-white shadow-sm",
    badge: "text-[#FFEDD5]",
    icon: TrendingUp,
  },
  cutting: {
    active: "bg-gradient-to-r from-[#0F5C43] to-[#10B981] text-white shadow-sm",
    badge: "text-[#D1FAE5]",
    icon: TrendingDown,
  },
  healthy: {
    active: "bg-gradient-to-r from-[#0E7490] to-[#0D9488] text-white shadow-sm",
    badge: "text-[#CCFBF1]",
    icon: HeartPulse,
  },
};

const SLOT_PILL: Record<SlotType, string> = {
  breakfast: "bg-[#FFFBEB] text-[#B45309]",
  lunch: "bg-[#ECFDF5] text-[#047857]",
  dinner: "bg-[#EEF2FF] text-[#4338CA]",
  snack: "bg-[#FFF1F2] text-[#BE123C]",
};

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function MealsCatalogPage() {
  const [allMeals, setAllMeals] = useState<CatalogMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [customOpen, setCustomOpen] = useState(false);

  const [activeMode, setActiveMode] = useState<DietMode>("bulking");
  const [search, setSearch] = useState("");
  const [slot, setSlot] = useState<SlotType | "">("");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const params = new URLSearchParams();
    if (allergens.length > 0) params.set("excludeAllergens", allergens.join(","));
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/meals?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : { meals: [] }))
      .then((json) => {
        setAllMeals(json.meals || []);
        setLoading(false);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setLoading(false);
      });

    return () => controller.abort();
  }, [allergens, search]);

  const countsByMode = useMemo(
    () => ({
      bulking: allMeals.filter((m) => m.dietModes.includes("bulking")).length,
      cutting: allMeals.filter((m) => m.dietModes.includes("cutting")).length,
      healthy: allMeals.filter((m) => m.dietModes.includes("healthy")).length,
    }),
    [allMeals]
  );

  const visibleMeals = useMemo(
    () =>
      allMeals.filter((m) => {
        if (!m.dietModes.includes(activeMode)) return false;
        if (slot && m.slotType !== slot) return false;
        return true;
      }),
    [allMeals, activeMode, slot]
  );

  async function handleQuickAddToToday(meal: CatalogMeal) {
    const res = await fetch(`/api/plans/${todayIso()}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mealId: meal.id,
        slotType: meal.slotType,
        carbScale: 1.0,
        proteinScale: 1.0,
        isConsumed: false,
      }),
    });
    if (res.ok) {
      setAddedIds((prev) => ({ ...prev, [meal.id]: true }));
      setTimeout(() => {
        setAddedIds((prev) => ({ ...prev, [meal.id]: false }));
      }, 2200);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between pb-20 md:pb-0">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
              Rekomendasi Daftar Makanan
            </h1>
            <p className="mt-0.5 text-sm text-[#52606D]">
              Dipisahkan khusus untuk Bulking, Cutting, dan Harian Sehat — atau
              buat makanan Anda sendiri.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCustomOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Buat Makanan Sendiri
          </button>
        </div>

        {/* 3 Vibrant Separated Category Tabs */}
        <div className="card-fresh mt-6 grid grid-cols-3 gap-2 rounded-3xl p-2">
          {(["bulking", "cutting", "healthy"] as DietMode[]).map((dm) => {
            const active = activeMode === dm;
            const style = MODE_TAB_STYLES[dm];
            const Icon = style.icon;
            return (
              <button
                key={dm}
                type="button"
                onClick={() => setActiveMode(dm)}
                className={`flex flex-col items-center justify-center rounded-2xl px-3 py-3 transition ${
                  active
                    ? style.active
                    : "text-[#52606D] hover:bg-[#F5F8F6] hover:text-[#111827]"
                }`}
              >
                <span className="flex items-center gap-1.5 text-sm font-bold">
                  <Icon className="h-4 w-4" />
                  {DIET_MODE_META[dm].label}
                </span>
                <span
                  className={`mt-0.5 text-[11px] font-medium tabular-nums ${
                    active ? style.badge : "text-[#94A3B8]"
                  }`}
                >
                  {countsByMode[dm]} menu
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Slot & Allergen Filters */}
        <div className="card-fresh mt-4 space-y-3 rounded-3xl p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Cari menu ${DIET_MODE_META[activeMode].label}...`}
                className="w-full rounded-xl border border-[#DCE5DE] bg-[#F8FAF8] py-2 pl-10 pr-3 text-sm focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as SlotType | "")}
              className="rounded-xl border border-[#DCE5DE] bg-[#F8FAF8] px-3 py-2 text-sm sm:col-span-4"
            >
              <option value="">Semua Waktu Makan</option>
              {(Object.keys(SLOT_LABELS) as SlotType[]).map((k) => (
                <option key={k} value={k}>
                  {SLOT_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ALLERGEN_OPTIONS.map((opt) => {
              const active = allergens.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setAllergens((prev) =>
                      prev.includes(opt.id)
                        ? prev.filter((x) => x !== opt.id)
                        : [...prev, opt.id]
                    )
                  }
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-[#0F5C43] text-white shadow-xs"
                      : "bg-[#F1F5F3] text-[#52606D] hover:bg-[#E2ECE6] hover:text-[#111827]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Separated Meal Cards with Visual Macro Ratio Bar */}
        {loading ? (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-40 animate-pulse rounded-3xl border border-[#E5EAE6] bg-white"
              />
            ))}
          </div>
        ) : visibleMeals.length === 0 ? (
          <div className="card-fresh mt-6 rounded-3xl p-10 text-center">
            <p className="text-sm text-[#64748B]">
              Tidak ada menu di kategori ini sesuai filter pantangan Anda.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {visibleMeals.map((meal) => {
              const justAdded = Boolean(addedIds[meal.id]);
              const m = meal.baseMacros;
              const sumG = Math.max(1, m.protein + m.carbs + m.fat);
              const pPct = Math.round((m.protein / sumG) * 100);
              const cPct = Math.round((m.carbs / sumG) * 100);
              const fPct = Math.max(0, 100 - pPct - cPct);

              return (
                <article
                  key={meal.id}
                  className="card-fresh card-fresh-hover flex flex-col justify-between rounded-3xl p-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${SLOT_PILL[meal.slotType]}`}
                      >
                        {SLOT_LABELS[meal.slotType]}
                      </span>
                      <span className="flex items-center gap-1 text-[#64748B]">
                        <Clock className="h-3 w-3" /> {meal.prepTimeMin} mnt
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-3">
                      <h2 className="text-base font-bold text-[#111827]">
                        <Link
                          href={`/meals/${meal.slug}`}
                          className="hover:text-[#0F5C43]"
                        >
                          {meal.title}
                        </Link>
                      </h2>
                      <span className="shrink-0 text-base font-bold tabular-nums text-[#111827]">
                        {m.kcal}
                        <span className="ml-0.5 text-[11px] font-normal text-[#64748B]">
                          kkal
                        </span>
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-medium tabular-nums">
                      <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[#047857]">
                        Protein {m.protein}g
                      </span>
                      <span className="rounded-md bg-[#FFFBEB] px-2 py-0.5 text-[#B45309]">
                        Karbo {m.carbs}g
                      </span>
                      <span className="rounded-md bg-[#F5F3FF] px-2 py-0.5 text-[#6D28D9]">
                        Lemak {m.fat}g
                      </span>
                    </div>

                    <div className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                      <div className="bg-[#10B981]" style={{ width: `${pPct}%` }} />
                      <div className="bg-[#F59E0B]" style={{ width: `${cPct}%` }} />
                      <div className="bg-[#8B5CF6]" style={{ width: `${fPct}%` }} />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-3.5">
                    <Link
                      href={`/meals/${meal.slug}`}
                      className="text-xs font-medium text-[#64748B] hover:text-[#111827]"
                    >
                      Lihat rincian bahan
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleQuickAddToToday(meal)}
                      className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                        justAdded
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#ECFDF5] text-[#0F5C43] hover:bg-[#0F5C43] hover:text-white"
                      }`}
                    >
                      {justAdded ? (
                        <>
                          <Check className="h-3.5 w-3.5" /> Ditambahkan
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" /> Tambah Hari Ini
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <CustomMealModal
        open={customOpen}
        defaultDietMode={activeMode}
        onCreated={(newMeal) => {
          const withMacros = newMeal as CatalogMeal;
          setAllMeals((prev) => [withMacros, ...prev]);
        }}
        onClose={() => setCustomOpen(false)}
      />

      <MedicalDisclaimer />
    </div>
  );
}
