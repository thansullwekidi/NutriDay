"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Scale, CheckCircle2, CalendarClock } from "lucide-react";
import type { DietMode } from "@/lib/nutrition";

interface WeightLogItem {
  id: string;
  logDate: string;
  weightKg: number;
  note: string | null;
}

interface WeightSummary {
  dietMode: DietMode;
  initialWeightKg: number;
  currentWeightKg: number;
  targetWeightKg: number;
  totalChangeKg: number;
  remainingKg: number;
  progressPct: number;
  lastLogDate: string | null;
  nextWeighInDate: string;
  isWeighInDue: boolean;
  daysUntilNextWeighIn: number;
}

function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function WeeklyWeightCard({
  onWeightUpdated,
}: {
  onWeightUpdated?: () => void;
}) {
  const [logs, setLogs] = useState<WeightLogItem[]>([]);
  const [summary, setSummary] = useState<WeightSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [weightInput, setWeightInput] = useState<string>("");
  const [noteInput, setNoteInput] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWeights = useCallback(async () => {
    try {
      const res = await fetch("/api/weights", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setLogs(json.logs || []);
      setSummary(json.summary || null);
      if (json.summary && !weightInput) {
        setWeightInput(String(json.summary.currentWeightKg));
      }
    } finally {
      setLoading(false);
    }
  }, [weightInput]);

  useEffect(() => {
    void loadWeights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    const val = Number(weightInput);
    if (!Number.isFinite(val) || val < 30 || val > 250) {
      setError("Masukkan berat badan yang valid (30–250 kg).");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/weights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weightKg: val,
          note: noteInput.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan timbangan.");
        return;
      }

      setNoteInput("");
      setSavedMsg(
        `Berat ${val} kg tercatat! Target kalori harian diperbarui ke ${json.calculation.targetKcal.toLocaleString("id-ID")} kkal/hari.`
      );
      await loadWeights();
      onWeightUpdated?.();
    } catch {
      setError("Koneksi gagal.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mt-5 h-44 animate-pulse rounded-2xl border border-[#E6E6E2] bg-white" />
    );
  }

  if (!summary) return null;

  // Mini SVG line chart metrics when >= 2 logs
  const chartWeights = logs.map((l) => l.weightKg);
  const minW = chartWeights.length > 0 ? Math.min(...chartWeights) - 1 : 50;
  const maxW = chartWeights.length > 0 ? Math.max(...chartWeights) + 1 : 80;
  const spanW = Math.max(1, maxW - minW);

  return (
    <section className="mt-5 rounded-2xl border border-[#E6E6E2] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-[#1B5E3F]" />
          <h2 className="text-sm font-bold text-[#18181B]">
            Progres Berat Badan (Catat 1× Seminggu)
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            summary.isWeighInDue
              ? "bg-[#EDF5F0] text-[#1B5E3F]"
              : "bg-[#F4F4F2] text-[#62646A]"
          }`}
        >
          <CalendarClock className="h-3 w-3" />
          {summary.isWeighInDue
            ? "Waktunya timbang mingguan"
            : `Jadwal berikutnya: ${summary.daysUntilNextWeighIn} hari lagi (${formatShortDate(
                summary.nextWeighInDate
              )})`}
        </span>
      </div>

      {/* 3-Point Weight Progress: Awal -> Sekarang -> Target */}
      <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-[#F8F8F6] p-3.5 text-center tabular-nums">
        <div>
          <span className="block text-[11px] text-[#62646A]">Berat Awal</span>
          <strong className="text-base text-[#18181B]">
            {summary.initialWeightKg} kg
          </strong>
        </div>
        <div>
          <span className="block text-[11px] text-[#62646A]">Sekarang</span>
          <strong className="text-base text-[#1B5E3F]">
            {summary.currentWeightKg} kg
          </strong>
          {summary.totalChangeKg !== 0 && (
            <span className="ml-1 text-[11px] font-medium text-[#1B5E3F]">
              ({summary.totalChangeKg > 0 ? "+" : ""}
              {summary.totalChangeKg} kg)
            </span>
          )}
        </div>
        <div>
          <span className="block text-[11px] text-[#62646A]">Target</span>
          <strong className="text-base text-[#18181B]">
            {summary.targetWeightKg} kg
          </strong>
        </div>
      </div>

      {/* Progress bar toward target weight */}
      {summary.dietMode !== "healthy" && (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-xs text-[#62646A]">
            <span>Progres menuju target berat</span>
            <strong className="tabular-nums text-[#1B5E3F]">
              {summary.progressPct}%
            </strong>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEFEA]">
            <div
              className="h-full rounded-full bg-[#1B5E3F] transition-all duration-200"
              style={{ width: `${summary.progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Quick Weekly Weigh-In Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center"
      >
        <div className="flex items-center gap-2">
          <input
            type="number"
            step={0.1}
            min={30}
            max={250}
            required
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder="Berat (kg)"
            className="w-28 rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm font-semibold tabular-nums focus:border-[#1B5E3F] focus:outline-none"
          />
          <span className="text-xs text-[#62646A]">kg</span>
        </div>

        <input
          type="text"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder="Catatan opsional (mis. timbang pagi)"
          className="flex-1 rounded-xl border border-[#D4D4D8] px-3 py-2 text-xs focus:border-[#1B5E3F] focus:outline-none"
        />

        <button
          type="submit"
          disabled={saving}
          className="shrink-0 rounded-xl bg-[#1B5E3F] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#14472F] disabled:opacity-60"
        >
          {saving ? "Menyimpan..." : "Catat Berat"}
        </button>
      </form>

      {error && (
        <p className="mt-2.5 text-xs font-medium text-[#B91C1C]">{error}</p>
      )}
      {savedMsg && (
        <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#1B5E3F]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> {savedMsg}
        </p>
      )}

      {/* Trend Line when >= 2 weekly weigh-ins */}
      {logs.length >= 2 && (
        <div className="mt-5 border-t border-[#EFEFEA] pt-4">
          <p className="mb-2 text-xs font-medium text-[#62646A]">
            Tren Berat Mingguan
          </p>
          <svg viewBox="0 0 480 120" className="h-28 w-full">
            <polyline
              fill="none"
              stroke="#1B5E3F"
              strokeWidth="2.5"
              strokeLinejoin="round"
              points={logs
                .map((l, idx) => {
                  const x =
                    30 + (idx / Math.max(1, logs.length - 1)) * 420;
                  const y = 95 - ((l.weightKg - minW) / spanW) * 70;
                  return `${x},${y}`;
                })
                .join(" ")}
            />
            {logs.map((l, idx) => {
              const x = 30 + (idx / Math.max(1, logs.length - 1)) * 420;
              const y = 95 - ((l.weightKg - minW) / spanW) * 70;
              return (
                <g key={l.id}>
                  <circle cx={x} cy={y} r="4" fill="#1B5E3F" />
                  <text
                    x={x}
                    y={y - 8}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#18181B"
                  >
                    {l.weightKg}
                  </text>
                  <text
                    x={x}
                    y="114"
                    textAnchor="middle"
                    fontSize="9"
                    fill="#71717A"
                  >
                    {l.logDate.slice(5)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Compact Recent Logs */}
      {logs.length > 0 && (
        <div className="mt-4 border-t border-[#EFEFEA] pt-3">
          <ul className="divide-y divide-[#EFEFEA] text-xs">
            {[...logs]
              .reverse()
              .slice(0, 6)
              .map((l) => (
                <li
                  key={l.id}
                  className="flex items-center justify-between py-2"
                >
                  <span className="text-[#62646A]">
                    {formatShortDate(l.logDate)}
                    {l.note ? ` · ${l.note}` : ""}
                  </span>
                  <strong className="tabular-nums text-[#18181B]">
                    {l.weightKg} kg
                  </strong>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}
