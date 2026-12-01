"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  CheckCircle2,
  Circle,
  Minus,
  Plus,
  ChevronDown,
  ChevronUp,
  Trash2,
} from "lucide-react";
import {
  calculateMealNutrition,
  getEffectiveIngredientGrams,
} from "@/lib/nutrition";
import type { PlannerItemState } from "@/lib/guest-storage";

interface MealSlotCardProps {
  item: PlannerItemState;
  onAdjustScale: (kind: "carb" | "protein", delta: number) => void;
  onToggleConsumed: () => void;
  onOpenSwap: () => void;
  onRemove: () => void;
}

export function MealSlotCard({
  item,
  onAdjustScale,
  onToggleConsumed,
  onOpenSwap,
  onRemove,
}: MealSlotCardProps) {
  const [showIngredients, setShowIngredients] = useState(false);

  const macros = calculateMealNutrition(
    item.meal.ingredients,
    item.carbScale,
    item.proteinScale
  );

  const hasScalableCarb = item.meal.ingredients.some(
    (i) => i.isScalable && i.macroRole === "carb"
  );
  const hasScalableProtein = item.meal.ingredients.some(
    (i) => i.isScalable && i.macroRole === "protein"
  );

  const totalMacroG = Math.max(1, macros.protein + macros.carbs + macros.fat);
  const pPct = Math.round((macros.protein / totalMacroG) * 100);
  const cPct = Math.round((macros.carbs / totalMacroG) * 100);
  const fPct = Math.max(0, 100 - pPct - cPct);

  return (
    <article
      className={`rounded-2xl border p-4 transition-all duration-200 ${
        item.isConsumed
          ? "border-[#6EE7B7] bg-gradient-to-br from-[#ECFDF5]/80 to-white shadow-xs"
          : "border-[#E5EAE6] bg-[#FBFCFB] hover:border-[#CBD5E1] hover:bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-[#111827]">
            <Link href={`/meals/${item.meal.slug}`} className="hover:text-[#0F5C43]">
              {item.meal.title}
            </Link>
          </h3>

          {/* Color-coded Macro Chips */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-medium tabular-nums">
            <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[#047857]">
              P {macros.protein}g
            </span>
            <span className="rounded-md bg-[#FFFBEB] px-2 py-0.5 text-[#B45309]">
              K {macros.carbs}g
            </span>
            <span className="rounded-md bg-[#F5F3FF] px-2 py-0.5 text-[#6D28D9]">
              L {macros.fat}g
            </span>
          </div>

          {/* Mini Proportional Macro Ratio Bar */}
          <div className="mt-2 flex h-1.5 w-36 overflow-hidden rounded-full bg-[#E2E8F0]">
            <div className="bg-[#10B981]" style={{ width: `${pPct}%` }} />
            <div className="bg-[#F59E0B]" style={{ width: `${cPct}%` }} />
            <div className="bg-[#8B5CF6]" style={{ width: `${fPct}%` }} />
          </div>
        </div>

        <div className="shrink-0 text-right">
          <span className="text-xl font-bold tabular-nums text-[#111827]">
            {macros.kcal}
          </span>
          <span className="ml-1 text-xs font-medium text-[#64748B]">kkal</span>
        </div>
      </div>

      {/* Portion Steppers */}
      <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-[#FEF3C7] bg-[#FFFBEB]/60 px-3 py-1.5">
          <span className="text-xs font-medium text-[#92400E]">
            Karbo <strong className="ml-1 tabular-nums">{item.carbScale}×</strong>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!hasScalableCarb || item.carbScale <= 0.5}
              onClick={() => onAdjustScale("carb", -0.25)}
              aria-label="Kurangi karbohidrat"
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#FDE68A] bg-white text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-35"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={!hasScalableCarb || item.carbScale >= 2.0}
              onClick={() => onAdjustScale("carb", 0.25)}
              aria-label="Tambah karbohidrat"
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#FDE68A] bg-white text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-35"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-[#D1FAE5] bg-[#ECFDF5]/60 px-3 py-1.5">
          <span className="text-xs font-medium text-[#065F46]">
            Protein <strong className="ml-1 tabular-nums">{item.proteinScale}×</strong>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!hasScalableProtein || item.proteinScale <= 0.5}
              onClick={() => onAdjustScale("protein", -0.25)}
              aria-label="Kurangi protein"
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#A7F3D0] bg-white text-[#065F46] hover:bg-[#D1FAE5] disabled:opacity-35"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={!hasScalableProtein || item.proteinScale >= 2.0}
              onClick={() => onAdjustScale("protein", 0.25)}
              aria-label="Tambah protein"
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#A7F3D0] bg-white text-[#065F46] hover:bg-[#D1FAE5] disabled:opacity-35"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSwap}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] transition hover:border-[#10B981] hover:text-[#0F5C43]"
          >
            <ArrowRightLeft className="h-3 w-3" />
            Ganti
          </button>

          <button
            type="button"
            onClick={() => setShowIngredients((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#111827]"
          >
            Bahan
            {showIngredients ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>

          <button
            type="button"
            onClick={onRemove}
            title="Hapus makanan"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-[#94A3B8] transition hover:bg-[#FEF2F2] hover:text-[#DC2626]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleConsumed}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
            item.isConsumed
              ? "bg-gradient-to-r from-[#0F5C43] to-[#10B981] text-white shadow-xs"
              : "border border-[#10B981] bg-white text-[#0F5C43] hover:bg-[#ECFDF5]"
          }`}
        >
          {item.isConsumed ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Circle className="h-3.5 w-3.5" />
          )}
          {item.isConsumed ? "Sudah Dimakan" : "Tandai Dimakan"}
        </button>
      </div>

      {showIngredients && (
        <ul className="mt-3 space-y-1.5 rounded-xl bg-[#F8FAFC] p-3 text-xs">
          {item.meal.ingredients.map((ing) => {
            const grams = getEffectiveIngredientGrams(
              ing,
              item.carbScale,
              item.proteinScale
            );
            return (
              <li key={ing.id} className="flex items-center justify-between">
                <span className="text-[#334155]">{ing.name}</span>
                <span className="font-semibold tabular-nums text-[#111827]">
                  {Math.round(grams)} g
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}
