"use client";

import React, { useState } from "react";
import {
  ChevronUp,
  ChevronDown,
  Droplets,
  Plus,
  Minus,
  AlertTriangle,
  Flame,
} from "lucide-react";
import {
  getProgressStatus,
  type MacroTotals,
  type ProfileCalculationResult,
  type ProgressZone,
} from "@/lib/nutrition";

interface NutritionPanelProps {
  plannedTotals: MacroTotals;
  consumedTotals: MacroTotals;
  calculation: ProfileCalculationResult;
  waterMlConsumed: number;
  consumedCount: number;
  totalSlots: number;
  onAdjustWater: (deltaMl: number) => void;
}

const ZONE_UI: Record<
  ProgressZone,
  { pill: string; stroke: string; label: string }
> = {
  yellow: {
    pill: "bg-[#FEF3C7] text-[#B45309]",
    stroke: "#F59E0B",
    label: "Di bawah target",
  },
  green: {
    pill: "bg-[#DCFCE7] text-[#15803D]",
    stroke: "#10B981",
    label: "Zona ideal",
  },
  red: {
    pill: "bg-[#FEE2E2] text-[#B91C1C]",
    stroke: "#EF4444",
    label: "Melebihi target",
  },
};

function MacroBar({
  label,
  actual,
  target,
  barColor,
  dotColor,
}: {
  label: string;
  actual: number;
  target: number;
  barColor: string;
  dotColor: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium text-[#334155]">
          <span className={`h-2 w-2 rounded-full ${dotColor}`} />
          {label}
        </span>
        <span className="tabular-nums text-[#64748B]">
          <strong className="text-[#111827]">{Math.round(actual)}g</strong> / {target}g
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function NutritionPanel({
  plannedTotals,
  consumedTotals,
  calculation,
  waterMlConsumed,
  consumedCount,
  totalSlots,
  onAdjustWater,
}: NutritionPanelProps) {
  const [expanded, setExpanded] = useState(false);

  const kcalStatus = getProgressStatus(consumedTotals.kcal, calculation.targetKcal);
  const kcalStyle = ZONE_UI[kcalStatus.zone];
  const remainingKcal = Math.max(0, calculation.targetKcal - consumedTotals.kcal);
  const overKcal = Math.max(0, consumedTotals.kcal - calculation.targetKcal);

  const friendlyCalorieMessage =
    consumedTotals.kcal === 0
      ? "Centang makanan setelah makan untuk melihat progres."
      : remainingKcal > 500
      ? `Sisa ${remainingKcal.toLocaleString("id-ID")} kkal lagi — cukup untuk makan utama.`
      : remainingKcal > 0
      ? `Sisa ${remainingKcal.toLocaleString("id-ID")} kkal lagi — pas untuk porsi ringan.`
      : overKcal <= Math.round(calculation.targetKcal * 0.1)
      ? "Pas banget! Target kalori hari ini terpenuhi."
      : `Lewat +${overKcal.toLocaleString("id-ID")} kkal hari ini — santai, besok diseimbangkan.`;

  // Donut Ring Geometry
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const ringOffset =
    circumference * (1 - Math.min(1, Math.max(0, kcalStatus.percentage / 100)));

  const totalGlasses = Math.max(6, Math.min(10, Math.round(calculation.targetWaterMl / 250)));
  const filledGlasses = Math.min(totalGlasses, Math.floor(waterMlConsumed / 250));

  const content = (
    <div className="space-y-5">
      {/* Header + Zone Pill */}
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
          <Flame className="h-4 w-4 text-[#F97316]" />
          Progres Kalori
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${kcalStyle.pill}`}
        >
          {consumedTotals.kcal === 0
            ? "Belum mulai"
            : `${kcalStyle.label} (${kcalStatus.percentage}%)`}
        </span>
      </div>

      {/* Interactive SVG Donut Ring */}
      <div className="flex flex-col items-center">
        <div className="relative h-36 w-36">
          <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              className="stroke-[#F1F5F9] dark:stroke-[#22342C]"
              strokeWidth="10"
            />
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke={consumedTotals.kcal === 0 ? "#E2E8F0" : kcalStyle.stroke}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={ringOffset}
              className="transition-all duration-300 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold tabular-nums text-[#111827]">
              {consumedTotals.kcal.toLocaleString("id-ID")}
            </span>
            <span className="text-[11px] tabular-nums text-[#64748B]">
              / {calculation.targetKcal.toLocaleString("id-ID")} kkal
            </span>
          </div>
        </div>

        <p className="mt-1.5 max-w-[230px] text-center text-xs leading-relaxed text-[#52606D] tabular-nums">
          {friendlyCalorieMessage}
        </p>

        {plannedTotals.kcal > 0 && (
          <div className="mt-2 rounded-full bg-[#F8FAFC] px-3 py-1 text-[11px] tabular-nums text-[#475569]">
            Di daftar menu: <strong>{plannedTotals.kcal.toLocaleString("id-ID")} kkal</strong>
          </div>
        )}
      </div>

      {calculation.safetyFloorTriggered && (
        <div className="flex items-start gap-2 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 text-xs text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
          <span>
            Batas aman Cutting aktif: minimal{" "}
            <strong>{calculation.safetyFloorValue.toLocaleString("id-ID")} kkal</strong>.
          </span>
        </div>
      )}

      {/* Color-Coded Macro Bars */}
      <div className="space-y-3 border-t border-[#F1F5F9] pt-4">
        <MacroBar
          label="Protein"
          actual={consumedTotals.protein}
          target={calculation.targetProteinG}
          barColor="bg-gradient-to-r from-[#059669] to-[#34D399]"
          dotColor="bg-[#10B981]"
        />
        <MacroBar
          label="Karbohidrat"
          actual={consumedTotals.carbs}
          target={calculation.targetCarbsG}
          barColor="bg-gradient-to-r from-[#D97706] to-[#FBBF24]"
          dotColor="bg-[#F59E0B]"
        />
        <MacroBar
          label="Lemak"
          actual={consumedTotals.fat}
          target={calculation.targetFatG}
          barColor="bg-gradient-to-r from-[#7C3AED] to-[#A78BFA]"
          dotColor="bg-[#8B5CF6]"
        />
      </div>

      {/* Fresh Sky-Blue Hydration Card with Visual Glass Segments */}
      <div className="rounded-2xl border border-[#E0F2FE] bg-gradient-to-br from-[#F0F9FF] to-[#E0F2FE]/50 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0284C7] text-white shadow-xs">
              <Droplets className="h-4 w-4" />
            </span>
            <div>
              <span className="block text-xs font-semibold text-[#0C4A6E]">
                Air Minum
              </span>
              <span className="text-xs tabular-nums text-[#0369A1]">
                <strong>{waterMlConsumed.toLocaleString("id-ID")}</strong> /{" "}
                {calculation.targetWaterMl.toLocaleString("id-ID")} ml
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={waterMlConsumed <= 0}
              onClick={() => onAdjustWater(-250)}
              aria-label="Kurangi 250 ml"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#BAE6FD] bg-white text-[#0369A1] transition hover:bg-[#E0F2FE] disabled:opacity-40"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onAdjustWater(250)}
              aria-label="Tambah 250 ml"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0284C7] text-white shadow-xs transition hover:bg-[#0369A1]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div
          className="mt-3 grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${totalGlasses}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: totalGlasses }).map((_, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-full transition-all duration-200 ${
                idx < filledGlasses ? "bg-[#0284C7]" : "bg-[#BAE6FD]/70"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-xs text-[#64748B]">
        <span>Check-in hari ini</span>
        <strong className="tabular-nums text-[#111827]">
          {consumedCount} / {totalSlots} makanan
        </strong>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block">
        <div className="card-fresh sticky top-24 rounded-3xl p-6">{content}</div>
      </aside>

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-[#E5EAE6] bg-white/95 backdrop-blur-md shadow-lg lg:hidden">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3"
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${kcalStyle.pill}`}
            >
              {kcalStatus.percentage}%
            </span>
            <span className="text-sm font-bold tabular-nums text-[#111827]">
              {consumedTotals.kcal} / {calculation.targetKcal} kkal
            </span>
          </div>
          <span className="flex items-center gap-1 text-xs font-semibold text-[#0F5C43]">
            {expanded ? "Tutup" : "Ringkasan"}
            {expanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </span>
        </button>

        {expanded && (
          <div className="max-h-[65vh] overflow-y-auto border-t border-[#F1F5F9] p-4">
            {content}
          </div>
        )}
      </div>
    </>
  );
}
