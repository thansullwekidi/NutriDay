"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save, Shield, ShieldCheck, CheckCircle2, AlertTriangle, Trophy, LogOut } from "lucide-react";
import { usePlannerStore } from "@/store/planner-store";
import { UserAvatar } from "@/components/UserAvatar";
import {
  ACTIVITY_FACTORS,
  ACTIVITY_LABELS,
  ALLERGEN_OPTIONS,
  calculateBMR,
  calculateNutritionTargets,
  DIET_MODE_META,
  HEALTHY_DURATION_OPTIONS,
  PACE_OPTIONS,
  type ActivityLevel,
  type DietMode,
  type Gender,
} from "@/lib/nutrition";

export default function ProfilePage() {
  const router = useRouter();
  const setStoreProfile = usePlannerStore((s) => s.setProfile);
  const setUser = usePlannerStore((s) => s.setUser);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<"user" | "admin">("user");
  const [gender, setGender] = useState<Gender>("male");
  const [age, setAge] = useState(26);
  const [weightKg, setWeightKg] = useState(68);
  const [targetWeightKg, setTargetWeightKg] = useState(68);
  const [heightCm, setHeightCm] = useState(172);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>("moderate");
  const [dietMode, setDietMode] = useState<DietMode>("healthy");
  const [calorieDelta, setCalorieDelta] = useState(400);
  const [durationWeeks, setDurationWeeks] = useState(4);
  const [includeSnack, setIncludeSnack] = useState(true);
  const [allergens, setAllergens] = useState<string[]>(["halal"]);

  useEffect(() => {
    fetch("/api/profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.user) {
          setFullName(json.user.fullName || "");
          setEmail(json.user.email || "");
          setAvatarUrl(json.user.avatarUrl ?? null);
          setUserRole(json.user.role === "admin" ? "admin" : "user");
        }
        if (json?.profile) {
          setGender(json.profile.gender);
          setAge(json.profile.age);
          setWeightKg(json.profile.weightKg);
          setTargetWeightKg(json.profile.targetWeightKg ?? json.profile.weightKg);
          setHeightCm(json.profile.heightCm);
          setActivityLevel(json.profile.activityLevel);
          setDietMode(json.profile.dietMode);
          setCalorieDelta(json.profile.calorieDelta ?? 400);
          setDurationWeeks(json.profile.durationWeeks ?? 4);
          setIncludeSnack(json.profile.includeSnack);
          setAllergens(json.profile.allergens || []);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const bmrPreview = useMemo(
    () => calculateBMR(gender, weightKg || 65, heightCm || 170, age || 25),
    [gender, weightKg, heightCm, age]
  );

  const calc = useMemo(
    () =>
      calculateNutritionTargets({
        gender,
        age: age || 25,
        weightKg: weightKg || 65,
        targetWeightKg: dietMode === "healthy" ? weightKg : targetWeightKg,
        heightCm: heightCm || 170,
        activityLevel,
        dietMode,
        calorieDelta,
        durationWeeks,
        includeSnack,
      }),
    [
      gender,
      age,
      weightKg,
      targetWeightKg,
      heightCm,
      activityLevel,
      dietMode,
      calorieDelta,
      durationWeeks,
      includeSnack,
    ]
  );

  const targetMismatchError =
    dietMode === "cutting" && targetWeightKg > weightKg
      ? `Mode Cutting bertujuan menurunkan berat: Target Berat (${targetWeightKg} kg) harus ≤ Berat Sekarang (${weightKg} kg).`
      : dietMode === "bulking" && targetWeightKg < weightKg
      ? `Mode Bulking bertujuan menaikkan berat: Target Berat (${targetWeightKg} kg) harus ≥ Berat Sekarang (${weightKg} kg).`
      : null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (targetMismatchError) {
      setError(targetMismatchError);
      return;
    }
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const payload = {
        fullName,
        gender,
        age,
        weightKg,
        targetWeightKg: dietMode === "healthy" ? weightKg : targetWeightKg,
        heightCm,
        activityLevel,
        dietMode,
        calorieDelta,
        durationWeeks: calc.estimatedWeeks,
        includeSnack,
        allergens,
      };
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan profil.");
      } else {
        setTargetWeightKg(json.profile.targetWeightKg);
        setStoreProfile(
          {
            gender: json.profile.gender,
            age: json.profile.age,
            weightKg: json.profile.weightKg,
            targetWeightKg: json.profile.targetWeightKg,
            heightCm: json.profile.heightCm,
            activityLevel: json.profile.activityLevel,
            dietMode: json.profile.dietMode,
            calorieDelta: json.profile.calorieDelta,
            durationWeeks: json.profile.durationWeeks,
            includeSnack: json.profile.includeSnack,
            allergens: json.profile.allergens,
          },
          false
        );
        setSavedMsg(
          "Profil, target berat, dan batas kalori harian berhasil diperbarui dan disinkronkan ke Menu Hari Ini."
        );
      }
    } catch {
      setError("Koneksi gagal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 pb-24 sm:px-6 md:pb-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">
          Profil &amp; Target Nutrisi
        </h1>
        <p className="mt-1 text-xs text-[#62646A]">
          Atur data tubuh, target kalori harian, dan keamanan akun Anda.
        </p>
      </div>

      {/* Compact Account Identity & Actions Card */}
      <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-[#E6E6E2] bg-white p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <UserAvatar
            name={fullName || email || "Pengguna"}
            avatarUrl={avatarUrl}
            size="lg"
            className="border border-[#D4DDD6]"
          />
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-[#18181B]">
              {fullName || "Pengguna NutriDay"}
            </p>
            <p className="mt-0.5 truncate text-xs text-[#62646A]">{email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {userRole === "admin" && (
            <Link
              href="/admin/meals"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F5C43] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0B4633]"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Panel Admin
            </Link>
          )}
          <Link
            href="/profile/security"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2 text-xs font-semibold text-[#18181B] hover:border-[#1B5E3F]"
          >
            <Shield className="h-3.5 w-3.5 text-[#1B5E3F]" /> Keamanan &amp; Sandi
          </Link>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-semibold text-[#B91C1C] transition hover:opacity-90 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" />
            {loggingOut ? "Keluar..." : "Keluar Akun"}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 h-64 animate-pulse rounded-2xl border border-[#E6E6E2] bg-white" />
      ) : (
        <form onSubmit={handleSave} className="mt-6 space-y-5">
          {savedMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-[#EDF5F0] px-4 py-3 text-xs font-medium text-[#1B5E3F]">
              <CheckCircle2 className="h-4 w-4" /> {savedMsg}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="space-y-5 rounded-2xl border border-[#E6E6E2] bg-white p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#D4D4D8] px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Jenis Kelamin
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2 text-sm"
                >
                  <option value="male">Pria</option>
                  <option value="female">Wanita</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Usia (thn)
                </label>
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
                <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Tinggi (cm)
                </label>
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
                <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Berat Sekarang (kg)
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={30}
                  max={250}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Target Berat (kg)
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={30}
                  max={250}
                  disabled={dietMode === "healthy"}
                  value={dietMode === "healthy" ? weightKg : targetWeightKg}
                  onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums disabled:bg-[#F4F4F2] disabled:text-[#71717A]"
                />
              </div>
            </div>

            {/* Live Weight-to-Goal Coherence Feedback */}
            {targetMismatchError ? (
              <div className="flex items-start gap-2 rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{targetMismatchError}</span>
              </div>
            ) : calc.goalReached && dietMode !== "healthy" ? (
              <div className="flex items-start gap-2 rounded-xl bg-[#DCFCE7] px-4 py-3 text-xs font-medium text-[#166534]">
                <Trophy className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Target berat badan <strong>{targetWeightKg} kg</strong> sudah tercapai!
                  Anda bisa mengganti tujuan ke <strong>Harian Sehat</strong> untuk menjaga
                  berat tetap stabil, atau atur target berat baru.
                </span>
              </div>
            ) : (
              <div className="rounded-xl border border-[#DDE7E0] bg-[#EDF5F0]/70 px-4 py-3 text-xs text-[#1B5E3F]">
                {dietMode === "healthy" ? (
                  <span>
                    Menjaga berat stabil di <strong>{weightKg} kg</strong> · Program{" "}
                    <strong>{calc.estimatedWeeks} minggu</strong> ({calc.estimatedWeeks * 7}{" "}
                    hari).
                  </span>
                ) : (
                  <span>
                    Progres tujuan:{" "}
                    <strong>
                      {weightKg} kg → {calc.targetWeightKg} kg (
                      {dietMode === "cutting" ? "turun" : "naik"}{" "}
                      {Math.abs(calc.weightDiffKg)} kg)
                    </strong>{" "}
                    · Estimasi <strong>± {calc.estimatedWeeks} minggu</strong> dengan{" "}
                    {calc.actualDailyDelta > 0
                      ? `+${calc.actualDailyDelta}`
                      : calc.actualDailyDelta}{" "}
                    kkal/hari dari TDEE.
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                  Tujuan Diet
                </label>
                <select
                  value={dietMode}
                  onChange={(e) => {
                    const next = e.target.value as DietMode;
                    setDietMode(next);
                    if (next === "cutting" && targetWeightKg >= weightKg) {
                      setTargetWeightKg(Math.max(40, weightKg - 5));
                    } else if (next === "bulking" && targetWeightKg <= weightKg) {
                      setTargetWeightKg(weightKg + 5);
                    } else if (next === "healthy") {
                      setTargetWeightKg(weightKg);
                    }
                  }}
                  className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2 text-sm"
                >
                  {(["cutting", "bulking", "healthy"] as DietMode[]).map((m) => (
                    <option key={m} value={m}>
                      {DIET_MODE_META[m].label}
                    </option>
                  ))}
                </select>
              </div>

              {dietMode === "healthy" ? (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                    Target Durasi Kebiasaan Sehat
                  </label>
                  <select
                    value={durationWeeks}
                    onChange={(e) => setDurationWeeks(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2 text-sm"
                  >
                    {HEALTHY_DURATION_OPTIONS.map((opt) => (
                      <option key={opt.weeks} value={opt.weeks}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                    Kecepatan Progres
                  </label>
                  <select
                    value={calorieDelta}
                    onChange={(e) => setCalorieDelta(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2 text-sm"
                  >
                    {PACE_OPTIONS.map((p) => (
                      <option key={p.delta} value={p.delta}>
                        {p.label} ({dietMode === "cutting" ? `-${p.delta}` : `+${p.delta}`}{" "}
                        kkal/hr · ~{p.weeklyKg} kg/mgg)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Aktivitas &amp; Olahraga Mingguan (menentukan pembakaran kalori/TDEE)
              </label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3.5 py-2 text-sm"
              >
                {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((k) => (
                  <option key={k} value={k}>
                    {ACTIVITY_LABELS[k].label} — {ACTIVITY_LABELS[k].detail} (~
                    {Math.round(bmrPreview * ACTIVITY_FACTORS[k]).toLocaleString("id-ID")}{" "}
                    kkal/hr)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[#3F3F46]">
                Pantangan Makanan
              </label>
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
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        active
                          ? "bg-[#1B5E3F] text-white"
                          : "bg-[#F4F4F2] text-[#52525B]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#18181B]">
              <input
                type="checkbox"
                checked={includeSnack}
                onChange={(e) => setIncludeSnack(e.target.checked)}
                className="h-4 w-4 accent-[#1B5E3F]"
              />
              Tampilkan slot Camilan di Menu Hari Ini
            </label>

            {calc.safetyFloorTriggered && calc.safetyWarning && (
              <div className="flex items-start gap-2.5 rounded-xl bg-[#FEF3C7] p-3.5 text-xs text-[#92400E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{calc.safetyWarning}</span>
              </div>
            )}

            {/* Live Calculated Target Summary */}
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F8F8F6] p-4 text-xs sm:grid-cols-4 tabular-nums">
              <div>
                <span className="block text-[#62646A]">Target Kalori</span>
                <strong className="text-base text-[#18181B]">
                  {calc.targetKcal} kkal
                </strong>
              </div>
              <div>
                <span className="block text-[#62646A]">Protein</span>
                <strong className="text-base text-[#1B5E3F]">
                  {calc.targetProteinG} g
                </strong>
              </div>
              <div>
                <span className="block text-[#62646A]">TDEE Tubuh</span>
                <strong className="text-base text-[#18181B]">
                  {calc.tdee} kkal
                </strong>
              </div>
              <div>
                <span className="block text-[#62646A]">Estimasi Waktu</span>
                <strong className="text-base text-[#18181B]">
                  {calc.estimatedWeeks} minggu
                </strong>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || Boolean(targetMismatchError)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1B5E3F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#14472F] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </form>
      )}
    </div>
  );
}
