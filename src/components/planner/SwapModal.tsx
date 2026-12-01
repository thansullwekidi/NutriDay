"use client";

import React, { useMemo, useState } from "react";
import { X, Plus, Search } from "lucide-react";
import {
  calculateMealNutrition,
  DIET_MODE_META,
  isMealSafeForAllergens,
  SLOT_LABELS,
  type DietMode,
  type HydratedMeal,
  type SlotType,
} from "@/lib/nutrition";

interface SwapModalProps {
  open: boolean;
  mode: "add" | "swap";
  slotType: SlotType;
  defaultDietMode: DietMode;
  catalog: HydratedMeal[];
  allergens: string[];
  currentMealTitle?: string;
  onSelect: (meal: HydratedMeal) => void;
  onCreateCustom: () => void;
  onClose: () => void;
}

export function SwapModal({
  open,
  mode,
  slotType,
  defaultDietMode,
  catalog,
  allergens,
  currentMealTitle,
  onSelect,
  onCreateCustom,
  onClose,
}: SwapModalProps) {
  const [selectedDiet, setSelectedDiet] = useState<DietMode>(defaultDietMode);
  const [onlySlot, setOnlySlot] = useState(true);
  const [search, setSearch] = useState("");

  React.useEffect(() => {
    if (open) {
      setSelectedDiet(defaultDietMode);
      setSearch("");
    }
  }, [open, defaultDietMode]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog
      .filter((m) => {
        if (!m.isPublished) return false;
        if (!isMealSafeForAllergens(m, allergens)) return false;
        if (!m.dietModes.includes(selectedDiet)) return false;
        if (onlySlot && m.slotType !== slotType) return false;
        if (q && !m.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((m) => ({
        ...m,
        baseMacros: calculateMealNutrition(m.ingredients, 1, 1),
      }));
  }, [catalog, allergens, selectedDiet, onlySlot, slotType, search]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-2xl border border-[#E6E6E2] bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-[#EFEFEA] p-5">
          <div>
            <span className="text-xs font-semibold text-[#1B5E3F]">
              {mode === "add" ? "Pilih Rekomendasi" : "Ganti Menu"} ·{" "}
              {SLOT_LABELS[slotType]}
            </span>
            <h2 className="mt-0.5 text-lg font-bold text-[#18181B]">
              {mode === "swap" && currentMealTitle
                ? `Ganti ${currentMealTitle}`
                : `Tambah Makanan ke ${SLOT_LABELS[slotType]}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Custom Food Shortcut + Diet Category Tabs */}
        <div className="space-y-3 border-b border-[#EFEFEA] bg-[#F8F8F6] px-5 py-3.5">
          <button
            type="button"
            onClick={onCreateCustom}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#1B5E3F] bg-white py-2.5 text-sm font-semibold text-[#1B5E3F] transition hover:bg-[#EDF5F0]"
          >
            <Plus className="h-4 w-4" />
            Atau Input Makanan Sendiri
          </button>

          {/* Separated Category Tabs: Bulking | Cutting | Harian Sehat */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#E6E6E2] bg-white p-1">
            {(["bulking", "cutting", "healthy"] as DietMode[]).map((dm) => (
              <button
                key={dm}
                type="button"
                onClick={() => setSelectedDiet(dm)}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  selectedDiet === dm
                    ? "bg-[#1B5E3F] text-white"
                    : "text-[#62646A] hover:text-[#18181B]"
                }`}
              >
                {DIET_MODE_META[dm].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A1A1AA]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari makanan..."
                className="w-full rounded-xl border border-[#D4D4D8] bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#1B5E3F] focus:outline-none"
              />
            </div>
            <label className="flex shrink-0 items-center gap-1.5 text-xs text-[#62646A]">
              <input
                type="checkbox"
                checked={onlySlot}
                onChange={(e) => setOnlySlot(e.target.checked)}
                className="accent-[#1B5E3F]"
              />
              Khusus {SLOT_LABELS[slotType]}
            </label>
          </div>
        </div>

        <div className="overflow-y-auto divide-y divide-[#EFEFEA] p-5">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#62646A]">
              Tidak ada menu di filter ini. Coba matikan centang slot atau klik
              &ldquo;Input Makanan Sendiri&rdquo;.
            </p>
          ) : (
            filtered.map((meal) => (
              <div
                key={meal.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-[#18181B]">
                    {meal.title}
                  </h3>
                  <p className="mt-0.5 text-xs tabular-nums text-[#62646A]">
                    {meal.baseMacros.kcal} kkal · Protein{" "}
                    <strong className="text-[#1B5E3F]">
                      {meal.baseMacros.protein}g
                    </strong>{" "}
                    · Karbo {meal.baseMacros.carbs}g
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelect(meal)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#1B5E3F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#14472F]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {mode === "add" ? "Tambah" : "Pilih"}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
