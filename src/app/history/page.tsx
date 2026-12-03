"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Droplets,
  CheckCircle2,
  ArrowRight,
  Flame,
  CalendarCheck,
  Target,
} from "lucide-react";
import { DIET_MODE_META, type DietMode, type ProgressZone } from "@/lib/nutrition";
import { WeeklyWeightCard } from "@/components/history/WeeklyWeightCard";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

interface HistoryEntry {
  planDate: string;
  dietMode: DietMode;
  targetKcal: number;
  targetProteinG: number;
  waterMlConsumed: number;
  consumedKcal: number;
  consumedProteinG: number;
  consumedSlots: number;
  totalSlots: number;
  kcalPct: number;
  zone: ProgressZone;
}

const BAR_COLORS: Record<ProgressZone, string> = {
  yellow: "#F59E0B",
  green: "#10B981",
  red: "#EF4444",
};

export default function HistoryPage() {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [summary, setSummary] = useState({
    avgKcalPct: 0,
    adherenceDays: 0,
    totalDays: 0,
    streakDays: 0,
  });
  const [goalBanner, setGoalBanner] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const now = new Date();
    const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;
    Promise.all([
      fetch(`/api/history?days=${days}&today=${localToday}`, { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
      fetch("/api/auth/me", { cache: "no-store" }).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([json, me]) => {
        if (!mounted) return;
        if (json) {
          setHistory(json.history || []);
          setSummary(
            json.summary || {
              avgKcalPct: 0,
              adherenceDays: 0,
              totalDays: 0,
              streakDays: 0,
            }
          );
        }
        if (me?.profile) {
          const p = me.profile;
          if (p.dietMode === "healthy") {
            setGoalBanner(
              `Program Harian Sehat: jaga berat ${p.weightKg} kg · Target ${
                (p.durationWeeks ?? 4) * 7
              } hari (${p.targetKcal} kkal/hari)`
            );
          } else {
            const label = p.dietMode === "cutting" ? "Cutting" : "Bulking";
            setGoalBanner(
              `Program ${label}: ${p.weightKg} kg → ${
                p.targetWeightKg ?? p.weightKg
              } kg · Estimasi ± ${p.durationWeeks ?? 12} minggu (${
                p.targetKcal
              } kkal/hari)`
            );
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [days, refreshTick]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between pb-20 md:pb-0">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
                Riwayat &amp; Progres Anda
              </h1>
              {summary.streakDays > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-bold text-[#C2410C]">
                  <Flame className="streak-flicker h-3.5 w-3.5 fill-[#F97316] text-[#F97316]" />
                  {summary.streakDays} hari beruntun
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-[#52606D]">
              Konsumsi harian dicatat real-time, berat badan cukup ditimbang 1× seminggu.
            </p>
          </div>

          <div className="flex rounded-2xl border border-[#E5EAE6] bg-white p-1 shadow-xs">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  days === d
                    ? "bg-[#0F5C43] text-white shadow-xs"
                    : "text-[#64748B] hover:text-[#111827]"
                }`}
              >
                {d} Hari
              </button>
            ))}
          </div>
        </div>

        {goalBanner && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#0D9488] px-5 py-3.5 text-xs font-medium text-white shadow-sm">
            <span className="flex items-center gap-2">
              <Target className="h-4 w-4 shrink-0 text-[#A7F3D0]" />
              {goalBanner}
            </span>
            <Link
              href="/profile"
              className="shrink-0 rounded-lg bg-white/15 px-3 py-1 font-semibold text-white hover:bg-white/25"
            >
              Ubah Target
            </Link>
          </div>
        )}

        {/* Weekly Weigh-In Card */}
        <WeeklyWeightCard onWeightUpdated={() => setRefreshTick((t) => t + 1)} />

        {/* Colorful KPI Strip */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="card-fresh rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFF7ED] text-[#EA580C]">
                <Flame className="h-4 w-4" />
              </span>
              Rata-rata Capaian
            </div>
            <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#111827]">
              {summary.totalDays > 0 ? `${summary.avgKcalPct}%` : "0%"}
            </p>
          </div>
          <div className="card-fresh rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              Hari di Zona Ideal
            </div>
            <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#059669]">
              {summary.adherenceDays} / {summary.totalDays}
            </p>
          </div>
          <div className="card-fresh rounded-3xl p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F0F9FF] text-[#0284C7]">
                <CalendarCheck className="h-4 w-4" />
              </span>
              Hari Aktif Tercatat
            </div>
            <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#111827]">
              {summary.totalDays} hari
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-6 h-56 animate-pulse rounded-3xl border border-[#E5EAE6] bg-white" />
        ) : history.length === 0 ? (
          <div className="card-fresh mt-6 rounded-3xl p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
              <BarChart3 className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[#111827]">
              Belum ada riwayat makan
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52606D]">
              Riwayat akan terisi otomatis secara real-time begitu Anda menambahkan
              makanan dan menekan &ldquo;Tandai Dimakan&rdquo; atau mencatat air minum
              di Menu Hari Ini.
            </p>
            <Link
              href="/planner"
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-5 py-2.5 text-xs font-semibold text-white shadow-xs"
            >
              Buka Menu Hari Ini <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <section className="card-fresh mt-6 rounded-3xl p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#111827]">
                  Grafik Kalori Terkonsumsi (% terhadap Target)
                </h2>
                <div className="flex items-center gap-3 text-xs text-[#64748B]">
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" /> Kurang
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Ideal
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" /> Berlebih
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <svg
                  viewBox={`0 0 ${Math.max(520, history.length * 54)} 200`}
                  className="h-52 w-full min-w-[480px]"
                >
                  <rect
                    x="32"
                    y={165 - (105 / 130) * 140}
                    width={Math.max(480, history.length * 54) - 40}
                    height={((105 - 90) / 130) * 140}
                    rx={6}
                    fill="#ECFDF5"
                  />
                  {history.map((h, idx) => {
                    const barW = 26;
                    const x = 44 + idx * 50;
                    const clampedPct = Math.min(130, Math.max(4, h.kcalPct));
                    const barH = (clampedPct / 130) * 140;
                    const y = 165 - barH;
                    return (
                      <g key={h.planDate}>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          rx={8}
                          fill={BAR_COLORS[h.zone]}
                        />
                        <text
                          x={x + barW / 2}
                          y={y - 6}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill="#334155"
                        >
                          {h.kcalPct}%
                        </text>
                        <text
                          x={x + barW / 2}
                          y="185"
                          textAnchor="middle"
                          fontSize="10"
                          fill="#64748B"
                        >
                          {h.planDate.slice(5)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </section>

            <section className="card-fresh mt-5 overflow-hidden rounded-3xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F1F5F9] bg-[#F8FAF8] text-[#64748B]">
                      <th className="px-4 py-3.5 font-semibold">Tanggal</th>
                      <th className="px-4 py-3.5 font-semibold">Mode</th>
                      <th className="px-4 py-3.5 font-semibold">Kalori Dimakan</th>
                      <th className="px-4 py-3.5 font-semibold">Protein Dimakan</th>
                      <th className="px-4 py-3.5 font-semibold">Check-In</th>
                      <th className="px-4 py-3.5 font-semibold">Air Minum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {[...history].reverse().map((row) => (
                      <tr key={row.planDate} className="hover:bg-[#F8FAF8]/60">
                        <td className="px-4 py-3.5 font-semibold tabular-nums text-[#111827]">
                          {row.planDate}
                        </td>
                        <td className="px-4 py-3.5 text-[#52606D]">
                          {DIET_MODE_META[row.dietMode]?.label ?? row.dietMode}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          <strong>{row.consumedKcal}</strong> / {row.targetKcal} kkal
                        </td>
                        <td className="px-4 py-3.5 font-semibold tabular-nums text-[#059669]">
                          {row.consumedProteinG}g / {row.targetProteinG}g
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1 tabular-nums text-[#334155]">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                            {row.consumedSlots} makanan
                          </span>
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-[#0369A1]">
                          <span className="inline-flex items-center gap-1">
                            <Droplets className="h-3.5 w-3.5 text-[#0284C7]" />
                            {row.waterMlConsumed} ml
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
      <MedicalDisclaimer />
    </div>
  );
}
