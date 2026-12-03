"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Check, Flame, Sparkles, X } from "lucide-react";

interface StreakCelebrationModalProps {
  open: boolean;
  streakDays: number;
  todayIso: string;
  activeDates: string[];
  justIgnited?: boolean;
  onClose: () => void;
}

const SHORT_DAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function shiftIso(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
}

function getDayShortLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return SHORT_DAYS_ID[dt.getUTCDay()] ?? "";
}

function getEncouragementText(streak: number): { title: string; body: string } {
  if (streak <= 1) {
    return {
      title: "Api Konsistensi Menyala!",
      body: "Langkah pertama yang keren! Catat makan atau air minum besok supaya streak-mu terus bertumbuh.",
    };
  }
  if (streak < 7) {
    return {
      title: "Ritme Harian Makin Kuat!",
      body: `Sudah ${streak} hari berturut-turut kamu menjaga progres nutrisi harian. Jangan sampai apinya padam besok!`,
    };
  }
  if (streak < 14) {
    return {
      title: "Konsistensi Luar Biasa!",
      body: `${streak} hari tanpa putus! Pola makan sehat mulai terbentuk jadi kebiasaan harianmu.`,
    };
  }
  return {
    title: "Master Konsistensi NutriDay!",
    body: `${streak} hari beruntun aktif! Disiplin seperti ini yang membawa hasil nyata jangka panjang.`,
  };
}

const SPARKS = [
  { left: "16%", delay: "0s", size: "h-2 w-2", color: "bg-[#F97316]" },
  { left: "28%", delay: "0.22s", size: "h-2.5 w-2.5", color: "bg-[#FBBF24]" },
  { left: "42%", delay: "0.1s", size: "h-1.5 w-1.5", color: "bg-[#FB923C]" },
  { left: "58%", delay: "0.32s", size: "h-2 w-2", color: "bg-[#F59E0B]" },
  { left: "72%", delay: "0.15s", size: "h-2.5 w-2.5", color: "bg-[#F97316]" },
  { left: "84%", delay: "0.28s", size: "h-1.5 w-1.5", color: "bg-[#FDE047]" },
];

export function StreakCelebrationModal({
  open,
  streakDays,
  todayIso,
  activeDates,
  justIgnited = true,
  onClose,
}: StreakCelebrationModalProps) {
  const [displayCount, setDisplayCount] = useState(
    justIgnited && streakDays > 1 ? streakDays - 1 : streakDays
  );

  useEffect(() => {
    if (!open) return;
    if (justIgnited && streakDays > 1) {
      setDisplayCount(streakDays - 1);
      const t = setTimeout(() => setDisplayCount(streakDays), 380);
      return () => clearTimeout(t);
    }
    setDisplayCount(streakDays);
  }, [open, streakDays, justIgnited]);

  const weekStrip = useMemo(() => {
    const activeSet = new Set(activeDates);
    if (streakDays > 0 && justIgnited) {
      activeSet.add(todayIso);
    }
    // 7-day rolling strip ending today (or 5 past + today + tomorrow preview)
    return [-5, -4, -3, -2, -1, 0, 1].map((offset) => {
      const iso = shiftIso(todayIso, offset);
      return {
        iso,
        label: getDayShortLabel(iso),
        isToday: offset === 0,
        isFuture: offset > 0,
        isActive: offset <= 0 && activeSet.has(iso),
      };
    });
  }, [activeDates, todayIso, streakDays, justIgnited]);

  if (!open) return null;

  const copy = getEncouragementText(Math.max(1, streakDays));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09120F]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Perayaan Streak Harian"
      onClick={onClose}
    >
      <div
        className="streak-modal-enter relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#FDBA74]/50 bg-white p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-4 top-4 z-10 rounded-xl p-1.5 text-[#64748B] transition hover:bg-[#F1F5F9]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top subtle warm glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#FFF7ED] via-[#FFEDD5]/40 to-transparent"
        />

        {/* Animated Flame Hero + Rising Ember Sparks */}
        <div className="relative mx-auto mt-2 flex h-28 w-28 items-center justify-center">
          {/* Rising Sparks */}
          {SPARKS.map((sp, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              style={{ left: sp.left, animationDelay: sp.delay }}
              className={`streak-spark pointer-events-none absolute bottom-6 rounded-full ${sp.size} ${sp.color}`}
            />
          ))}

          {/* Pulsing Halo */}
          <span
            aria-hidden="true"
            className="streak-glow absolute inset-2 rounded-full bg-gradient-to-tr from-[#F97316]/35 via-[#FBBF24]/30 to-[#FDE047]/20 blur-md"
          />

          {/* Flame Emblem */}
          <div className="streak-pop relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#FDE047] via-[#F97316] to-[#EA580C] shadow-lg shadow-[#F97316]/35">
            <Flame
              className="streak-flicker h-12 w-12 fill-white/95 text-white drop-shadow-xs"
              strokeWidth={1.8}
            />
          </div>
        </div>

        {/* Big Streak Number */}
        <div className="relative mt-2">
          <div className="inline-flex items-baseline gap-1.5">
            <span
              key={displayCount}
              className="streak-count-pop bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] bg-clip-text text-5xl font-black tracking-tight tabular-nums text-transparent"
            >
              {Math.max(1, displayCount)}
            </span>
            <span className="text-lg font-extrabold uppercase tracking-wide text-[#EA580C]">
              hari streak!
            </span>
          </div>

          <h2 className="mt-2 flex items-center justify-center gap-1.5 text-base font-bold text-[#111827]">
            <Sparkles className="h-4 w-4 text-[#F59E0B]" />
            {copy.title}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#52606D]">
            {copy.body}
          </p>
        </div>

        {/* Duolingo-Style 7-Day Activity Strip */}
        <div className="mt-5 rounded-2xl border border-[#FDE68A]/70 bg-[#FFFBEB]/60 px-3 py-3.5">
          <div className="grid grid-cols-7 gap-1">
            {weekStrip.map((day) => (
              <div key={day.iso} className="flex flex-col items-center gap-1.5">
                <span
                  className={`text-[10px] font-bold ${
                    day.isToday
                      ? "text-[#EA580C]"
                      : day.isFuture
                      ? "text-[#94A3B8]"
                      : "text-[#64748B]"
                  }`}
                >
                  {day.label}
                </span>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                    day.isActive
                      ? day.isToday && justIgnited
                        ? "streak-day-ignite bg-gradient-to-br from-[#FBBF24] to-[#EA580C] text-white shadow-sm shadow-[#F97316]/35"
                        : "bg-gradient-to-br from-[#FB923C] to-[#EA580C] text-white"
                      : day.isToday
                      ? "border-2 border-dashed border-[#FB923C] text-[#EA580C]"
                      : "bg-[#E5EAE6] text-[#94A3B8]"
                  }`}
                >
                  {day.isActive ? (
                    <Check className="h-4 w-4" strokeWidth={3} />
                  ) : day.isFuture ? (
                    "·"
                  ) : (
                    ""
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-2xl bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#F59E0B] py-3 text-sm font-extrabold tracking-wide text-white shadow-md shadow-[#F97316]/25 transition hover:brightness-105 active:scale-[0.98]"
        >
          Lanjutkan 🔥
        </button>
      </div>
    </div>
  );
}
