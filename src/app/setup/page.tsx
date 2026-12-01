"use client";

import React, { useEffect, useMemo, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, AlertTriangle, Check, CalendarClock } from "lucide-react";
import {
  ACTIVITY_FACTORS,
  ACTIVITY_LABELS,
  ALLERGEN_OPTIONS,
  calculateBMR,
  calculateNutritionTargets,
  HEALTHY_DURATION_OPTIONS,
  PACE_OPTIONS,
  type ActivityLevel,
  type DietMode,
  type Gender,
} from "@/lib/nutrition";
import { usePlannerStore } from "@/store/planner-store";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

function formatShortIndoDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function SetupWizardContent() {
  const router = useRouter();
  const setProfile = usePlannerStore((s) => s.setProfile);

  const [step, setStep] = useState<1 | 2>(1);
  const [dietMode, setDietMode] = useState<DietMode>("cutting");
  const [gender, setGender] = useState<Gender>("male");
  const [age, setAge] = useState<number>(26);
  const [weightKg, setWeightKg] = useState<number>(72);
  const [targetWeightKg, setTargetWeightKg] = useState<number>(66);
  const [heightCm, setHeightCm] = useState<number>(172);
  const [calorieDelta, setCalorieDelta] = useState<number>(400);
  const [durationWeeks, setDurationWeeks] = useState<number>(4);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("moderate");
  const [includeSnack, setIncludeSnack] = useState<boolean>(true);
  const [allergens, setAllergens] = useState<string[]>(["halal"]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.user) {
          router.replace("/login?next=/setup");
          return;
        }
        if (json.profile) {
          const w = json.profile.weightKg;
          const m = json.profile.dietMode as DietMode;
          setGender(json.profile.gender);
          setAge(json.profile.age);
          setWeightKg(w);
          setHeightCm(json.profile.heightCm);
          setActivityLevel(json.profile.activityLevel);
          setDietMode(m);
          setCalorieDelta(json.profile.calorieDelta ?? 400);
          setDurationWeeks(json.profile.durationWeeks ?? 4);
          setIncludeSnack(json.profile.includeSnack);
          setAllergens(json.profile.allergens || []);
          if (json.profile.targetWeightKg) {
            setTargetWeightKg(json.profile.targetWeightKg);
          } else {
            setTargetWeightKg(m === "bulking" ? w + 5 : m === "cutting" ? Math.max(40, w - 5) : w);
          }
        }
      });
  }, [router]);

  // Keep targetWeightKg sensible whenever user switches mode
  function handleModeSelect(nextMode: DietMode) {
    setDietMode(nextMode);
    if (nextMode === "cutting" && targetWeightKg >= weightKg) {
      setTargetWeightKg(Math.max(40, Math.round((weightKg - 5) * 10) / 10));
    } else if (nextMode === "bulking" && targetWeightKg <= weightKg) {
      setTargetWeightKg(Math.round((weightKg + 5) * 10) / 10);
    } else if (nextMode === "healthy") {
      setTargetWeightKg(weightKg);
    }
  }

  const safeWeight = Math.max(30, Math.min(250, weightKg || 65));
  const safeHeight = Math.max(120, Math.min(230, heightCm || 170));
  const safeAge = Math.max(13, Math.min(100, age || 25));

  const bmrPreview = useMemo(
    () => calculateBMR(gender, safeWeight, safeHeight, safeAge),
    [gender, safeWeight, safeHeight, safeAge]
  );

  const calc = useMemo(
    () =>
      calculateNutritionTargets({
        gender,
        age: safeAge,
        weightKg: safeWeight,
        targetWeightKg: dietMode === "healthy" ? safeWeight : targetWeightKg,
        heightCm: safeHeight,
        activityLevel,
        dietMode,
        calorieDelta,
        durationWeeks,
        includeSnack,
      }),
    [
      gender,
      safeAge,
      safeWeight,
      targetWeightKg,
      safeHeight,
      activityLevel,
      dietMode,
      calorieDelta,
      durationWeeks,
      includeSnack,
    ]
  );

  const targetWeightInvalid =
    (dietMode === "cutting" && targetWeightKg >= safeWeight) ||
    (dietMode === "bulking" && targetWeightKg <= safeWeight);

  function toggleAllergen(id: string) {
    setAllergens((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleComplete() {
    if (targetWeightInvalid) {
      setError(
        dietMode === "cutting"
          ? "Untuk Cutting, target berat badan harus lebih kecil dari berat saat ini."
          : "Untuk Bulking, target berat badan harus lebih besar dari berat saat ini."
      );
      setStep(1);
      return;
    }

    setSubmitting(true);
    setError(null);

    const profilePayload = {
      gender,
      age: safeAge,
      weightKg: safeWeight,
      targetWeightKg: calc.targetWeightKg,
      heightCm: safeHeight,
      activityLevel,
      dietMode,
      calorieDelta,
      durationWeeks: calc.estimatedWeeks,
      includeSnack,
      allergens,
    };

    try {
      setProfile(profilePayload, false);

      const profRes = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profilePayload),
      });
      if (!profRes.ok) {
        const j = await profRes.json();
        throw new Error(j.error || "Gagal menyimpan target.");
      }

      router.push("/planner");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between pb-20 md:pb-0">
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
        {/* Step Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#1B5E3F]">
              Langkah {step} dari 2
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[#18181B]">
              {step === 1
                ? "Tentukan Tujuan & Target Berat"
                : "Aktivitas Harian & Pantangan"}
            </h1>
          </div>
          <div className="flex gap-1.5">
            {[1, 2].map((n) => (
              <span
                key={n}
                className={`h-2 w-10 rounded-full ${
                  step >= n ? "bg-[#1B5E3F]" : "bg-[#E6E6E2]"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E6E2] bg-white p-6 sm:p-7">
          {error && (
            <div className="mb-5 rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          {/* ==================== STEP 1: GOAL + BODY + TARGET KG + PACE ==================== */}
          {step === 1 && (
            <div className="space-y-6">
              {/* 1. Pilih Tujuan */}
              <div>
                <label className="mb-2 block text-xs font-semibold text-[#3F3F46]">
                  1. Apa tujuan Anda?
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      id: "cutting" as const,
                      title: "Cutting",
                      desc: "Turun berat badan & lemak",
                    },
                    {
                      id: "bulking" as const,
                      title: "Bulking",
                      desc: "Naik berat badan & otot",
                    },
                    {
                      id: "healthy" as const,
                      title: "Harian Sehat",
                      desc: "Jaga berat & pola makan rutin",
                    },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleModeSelect(item.id)}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        dietMode === item.id
                          ? "border-[#1B5E3F] bg-[#EDF5F0]"
                          : "border-[#E6E6E2] hover:border-[#D4D4D8]"
                      }`}
                    >
                      <span className="block text-sm font-bold text-[#18181B]">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#62646A]">
                        {item.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Data Tubuh */}
              <div>
                <label className="mb-2 block text-xs font-semibold text-[#3F3F46]">
                  2. Data Tubuh Saat Ini
                </label>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <span className="mb-1 block text-[11px] text-[#62646A]">
                      Kelamin
                    </span>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3 py-2 text-sm"
                    >
                      <option value="male">Pria</option>
                      <option value="female">Wanita</option>
                    </select>
                  </div>
                  <div>
                    <span className="mb-1 block text-[11px] text-[#62646A]">
                      Usia (thn)
                    </span>
                    <input
                      type="number"
                      min={13}
                      max={100}
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-[11px] text-[#62646A]">
                      Tinggi (cm)
                    </span>
                    <input
                      type="number"
                      min={120}
                      max={230}
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <span className="mb-1 block text-[11px] text-[#62646A]">
                      Berat Sekarang (kg)
                    </span>
                    <input
                      type="number"
                      min={30}
                      max={250}
                      step={0.5}
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Target Spesifik (Cutting/Bulking -> Target KG & Kecepatan; Healthy -> Durasi Kebiasaan) */}
              {dietMode === "cutting" || dietMode === "bulking" ? (
                <div className="space-y-4 rounded-xl bg-[#F8F8F6] p-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <label className="block text-xs font-semibold text-[#18181B]">
                        3. Target Berat Badan yang Diinginkan (kg)
                      </label>
                      <p className="text-xs text-[#62646A]">
                        {dietMode === "cutting"
                          ? `Isi berat tujuan lebih kecil dari ${safeWeight} kg.`
                          : `Isi berat tujuan lebih besar dari ${safeWeight} kg.`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={30}
                        max={250}
                        step={0.5}
                        value={targetWeightKg}
                        onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                        className="w-24 rounded-xl border border-[#D4D4D8] bg-white px-3 py-2 text-center text-base font-bold tabular-nums text-[#18181B] focus:border-[#1B5E3F] focus:outline-none"
                      />
                      <span className="text-sm font-medium text-[#62646A]">kg</span>
                    </div>
                  </div>

                  {targetWeightInvalid && (
                    <p className="text-xs font-medium text-[#B91C1C]">
                      {dietMode === "cutting"
                        ? `Target berat untuk Cutting harus di bawah ${safeWeight} kg.`
                        : `Target berat untuk Bulking harus di atas ${safeWeight} kg.`}
                    </p>
                  )}

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#18181B]">
                      Pilih Kecepatan Progres
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {PACE_OPTIONS.map((p) => {
                        const active = calorieDelta === p.delta;
                        return (
                          <button
                            key={p.delta}
                            type="button"
                            onClick={() => setCalorieDelta(p.delta)}
                            className={`rounded-xl border p-3 text-left transition ${
                              active
                                ? "border-[#1B5E3F] bg-white ring-1 ring-[#1B5E3F]"
                                : "border-[#E6E6E2] bg-white/70 hover:border-[#D4D4D8]"
                            }`}
                          >
                            <span className="block text-xs font-bold text-[#18181B]">
                              {p.label}
                            </span>
                            <span className="mt-0.5 block text-[11px] font-medium text-[#1B5E3F]">
                              {dietMode === "cutting" ? `-${p.delta}` : `+${p.delta}`}{" "}
                              kkal/hari
                            </span>
                            <span className="mt-0.5 block text-[11px] text-[#71717A]">
                              ~{p.weeklyKg} kg / minggu
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!targetWeightInvalid && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-[#DDE7E0] bg-[#EDF5F0] px-3.5 py-3 text-xs text-[#1B5E3F]">
                      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <strong>
                          Target {dietMode === "cutting" ? "turun" : "naik"}{" "}
                          {Math.abs(calc.weightDiffKg)} kg
                        </strong>{" "}
                        ({safeWeight} kg → {calc.targetWeightKg} kg).
                        {calc.estimatedWeeks > 0 ? (
                          <span className="block mt-0.5">
                            Estimasi waktu: <strong>± {calc.estimatedWeeks} minggu</strong>{" "}
                            (sekitar {formatShortIndoDate(calc.estimatedTargetDate)}).
                          </span>
                        ) : (
                          <span className="block mt-0.5">
                            Defisit ditahan oleh batas aman kalori — naikkan aktivitas
                            harian agar target tetap sehat.
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-xl bg-[#F8F8F6] p-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#18181B]">
                      3. Target Pola Makan Harian Sehat
                    </label>
                    <p className="mt-0.5 text-xs text-[#62646A]">
                      Mode ini menjaga berat badan Anda tetap stabil di{" "}
                      <strong>{safeWeight} kg</strong> dengan kalori seimbang, protein
                      cukup, dan hidrasi rutin. Pilih target durasi konsistensi Anda:
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {HEALTHY_DURATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.weeks}
                        type="button"
                        onClick={() => setDurationWeeks(opt.weeks)}
                        className={`rounded-xl border p-3 text-left transition ${
                          durationWeeks === opt.weeks
                            ? "border-[#1B5E3F] bg-white ring-1 ring-[#1B5E3F]"
                            : "border-[#E6E6E2] bg-white/70"
                        }`}
                      >
                        <span className="block text-xs font-bold text-[#18181B]">
                          {opt.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-[#62646A]">
                          {opt.detail}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== STEP 2: ACTIVITY (WITH LIVE TDEE) + ALLERGENS ==================== */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-semibold text-[#3F3F46]">
                  Seberapa aktif Anda bergerak / olahraga per minggu?
                </label>
                <p className="mt-1 text-xs text-[#62646A]">
                  Pilihan ini langsung menentukan <strong>energi yang dibakar tubuh per hari (TDEE)</strong>{" "}
                  sehingga batas kalori makan harian Anda akurat sesuai aktivitas.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((lvl) => {
                    const estTdee = Math.round(bmrPreview * ACTIVITY_FACTORS[lvl]);
                    const active = activityLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setActivityLevel(lvl)}
                        className={`rounded-xl border p-3.5 text-left transition ${
                          active
                            ? "border-[#1B5E3F] bg-[#EDF5F0]"
                            : "border-[#E6E6E2] hover:border-[#D4D4D8]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#18181B]">
                            {ACTIVITY_LABELS[lvl].label}
                          </span>
                          <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#1B5E3F]">
                            ~{estTdee.toLocaleString("id-ID")} kkal/hr
                          </span>
                        </div>
                        <span className="mt-1 block text-xs text-[#62646A]">
                          {ACTIVITY_LABELS[lvl].detail}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {calc.safetyFloorTriggered && calc.safetyWarning && (
                <div className="flex items-start gap-2.5 rounded-xl bg-[#FEF3C7] p-3.5 text-xs text-[#92400E]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{calc.safetyWarning}</span>
                </div>
              )}

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#3F3F46]">
                  Pantangan Makanan (opsional — menyaring rekomendasi menu)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ALLERGEN_OPTIONS.map((opt) => {
                    const active = allergens.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleAllergen(opt.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                          active
                            ? "border-[#1B5E3F] bg-[#EDF5F0] text-[#1B5E3F]"
                            : "border-[#E6E6E2] text-[#3F3F46]"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            active
                              ? "border-[#1B5E3F] bg-[#1B5E3F] text-white"
                              : "border-[#D4D4D8]"
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                        </span>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl bg-[#F8F8F6] p-3.5">
                <div>
                  <span className="block text-sm font-medium text-[#18181B]">
                    Tampilkan Slot Camilan
                  </span>
                  <span className="text-xs text-[#62646A]">
                    Menyediakan bagian Camilan selain Sarapan, Siang, dan Malam
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={includeSnack}
                  onChange={(e) => setIncludeSnack(e.target.checked)}
                  className="h-5 w-5 accent-[#1B5E3F]"
                />
              </label>

              {/* Final Transparent Summary */}
              <div className="rounded-xl border border-[#DDE7E0] bg-[#EDF5F0]/70 p-4 text-xs space-y-2">
                <p className="font-bold text-[#18181B]">
                  Ringkasan Rencana Harian Anda
                </p>
                <div className="grid grid-cols-2 gap-y-1.5 text-[#3F3F46]">
                  <span>Pembakaran tubuh (TDEE):</span>
                  <strong className="text-right tabular-nums">
                    {calc.tdee.toLocaleString("id-ID")} kkal/hari
                  </strong>

                  <span>Target makan harian:</span>
                  <strong className="text-right tabular-nums text-[#1B5E3F]">
                    {calc.targetKcal.toLocaleString("id-ID")} kkal/hari{" "}
                    {calc.actualDailyDelta !== 0
                      ? `(${calc.actualDailyDelta > 0 ? "+" : ""}${calc.actualDailyDelta})`
                      : "(Seimbang)"}
                  </strong>

                  <span>Target Protein &amp; Air:</span>
                  <strong className="text-right tabular-nums">
                    {calc.targetProteinG}g protein ·{" "}
                    {calc.targetWaterMl.toLocaleString("id-ID")} ml air
                  </strong>

                  <span>Target &amp; Waktu:</span>
                  <strong className="text-right tabular-nums">
                    {dietMode === "healthy"
                      ? `Jaga ${safeWeight} kg · Program ${calc.estimatedWeeks} minggu`
                      : `${safeWeight} → ${calc.targetWeightKg} kg (± ${calc.estimatedWeeks} minggu)`}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="mt-7 flex items-center justify-between border-t border-[#EFEFEA] pt-5">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4D4D8] px-4 py-2.5 text-sm font-medium text-[#18181B]"
              >
                <ArrowLeft className="h-4 w-4" /> Kembali
              </button>
            ) : (
              <div />
            )}

            {step === 1 ? (
              <button
                type="button"
                disabled={targetWeightInvalid}
                onClick={() => {
                  setError(null);
                  setStep(2);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B5E3F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#14472F] disabled:opacity-50"
              >
                Lanjut ke Aktivitas <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleComplete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B5E3F] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#14472F] disabled:opacity-60"
              >
                {submitting ? "Menyimpan..." : "Simpan Target & Mulai"}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}

export default function SetupPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Memuat...</div>}>
      <SetupWizardContent />
    </Suspense>
  );
}
