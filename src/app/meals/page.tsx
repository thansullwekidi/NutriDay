"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Check,
  Clock,
  TrendingUp,
  TrendingDown,
  HeartPulse,
  Bookmark,
  Pencil,
  Trash2,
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
type CatalogTab = DietMode | "mine";

const MODE_TAB_STYLES: Record<
  CatalogTab,
  { active: string; badge: string; label: string; icon: typeof TrendingUp }
> = {
  bulking: {
    active: "bg-gradient-to-r from-[#C2410C] to-[#EA580C] text-white shadow-sm",
    badge: "text-[#FFEDD5]",
    label: DIET_MODE_META.bulking.label,
    icon: TrendingUp,
  },
  cutting: {
    active: "bg-gradient-to-r from-[#0F5C43] to-[#10B981] text-white shadow-sm",
    badge: "text-[#D1FAE5]",
    label: DIET_MODE_META.cutting.label,
    icon: TrendingDown,
  },
  healthy: {
    active: "bg-gradient-to-r from-[#0E7490] to-[#0D9488] text-white shadow-sm",
    badge: "text-[#CCFBF1]",
    label: DIET_MODE_META.healthy.label,
    icon: HeartPulse,
  },
  mine: {
    active: "bg-gradient-to-r from-[#4F46E5] to-[#7C3AED] text-white shadow-sm",
    badge: "text-[#E0E7FF]",
    label: "Makanan Saya",
    icon: Bookmark,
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
  const [myMeals, setMyMeals] = useState<CatalogMeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [customOpen, setCustomOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<CatalogTab>("bulking");
  const [search, setSearch] = useState("");
  const [slot, setSlot] = useState<SlotType | "">("");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});

  // Inline edit state for custom meals in "Makanan Saya"
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editKcal, setEditKcal] = useState(300);
  const [editProtein, setEditProtein] = useState(20);
  const [editCarbs, setEditCarbs] = useState(35);
  const [editFat, setEditFat] = useState(10);
  const [editPortion, setEditPortion] = useState("1 porsi");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadMyMeals = useCallback(async () => {
    try {
      const r = await fetch("/api/meals/custom", { cache: "no-store" });
      const j = r.ok ? await r.json() : { meals: [] };
      setMyMeals(j.meals || []);
    } catch {
      setMyMeals([]);
    }
  }, []);

  useEffect(() => {
    void loadMyMeals();
  }, [loadMyMeals]);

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

  const countsByTab = useMemo(
    () => ({
      bulking: allMeals.filter((m) => m.dietModes.includes("bulking")).length,
      cutting: allMeals.filter((m) => m.dietModes.includes("cutting")).length,
      healthy: allMeals.filter((m) => m.dietModes.includes("healthy")).length,
      mine: myMeals.length,
    }),
    [allMeals, myMeals]
  );

  const visibleMeals = useMemo(() => {
    if (activeTab === "mine") {
      const q = search.trim().toLowerCase();
      return myMeals.filter((m) => {
        if (slot && m.slotType !== slot) return false;
        if (q && !m.title.toLowerCase().includes(q)) return false;
        return true;
      });
    }
    return allMeals.filter((m) => {
      if (!m.dietModes.includes(activeTab)) return false;
      if (slot && m.slotType !== slot) return false;
      return true;
    });
  }, [allMeals, myMeals, activeTab, slot, search]);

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

  function startEdit(meal: CatalogMeal) {
    setFeedback(null);
    setEditingId(meal.id);
    setEditTitle(meal.title);
    setEditKcal(Math.round(meal.baseMacros.kcal));
    setEditProtein(Math.round(meal.baseMacros.protein));
    setEditCarbs(Math.round(meal.baseMacros.carbs));
    setEditFat(Math.round(meal.baseMacros.fat));
    setEditPortion(meal.ingredients[0]?.urtLabel || "1 porsi");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setBusyId(editingId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/meals/custom/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          kcal: Math.max(20, Math.min(3000, Number(editKcal) || 200)),
          proteinG: Math.max(0, Math.min(250, Number(editProtein) || 0)),
          carbsG: Math.max(0, Math.min(400, Number(editCarbs) || 0)),
          fatG: Math.max(0, Math.min(150, Number(editFat) || 0)),
          portionLabel: editPortion.trim() || "1 porsi",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || "Gagal menyimpan perubahan.");
        return;
      }
      setEditingId(null);
      await loadMyMeals();
      setFeedback("Makanan berhasil diperbarui.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCustom(meal: CatalogMeal) {
    if (!window.confirm(`Hapus "${meal.title}" secara permanen?`)) return;
    setBusyId(meal.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/meals/custom/${meal.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || "Gagal menghapus makanan.");
        return;
      }
      if (editingId === meal.id) setEditingId(null);
      setMyMeals((prev) => prev.filter((x) => x.id !== meal.id));
      setFeedback(`"${meal.title}" berhasil dihapus.`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between pb-20 md:pb-0">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
              Daftar Makanan
            </h1>
            <p className="mt-0.5 text-sm text-[#52606D]">
              Pilih dari 36 rekomendasi atau kelola makanan buatan Anda sendiri.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCustomOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Buat Makanan Sendiri
          </button>
        </div>

        {/* 4 Category Tabs (Bulking / Cutting / Harian Sehat / Makanan Saya) */}
        <div className="card-fresh mt-6 grid grid-cols-2 gap-2 rounded-3xl p-2 sm:grid-cols-4">
          {(["bulking", "cutting", "healthy", "mine"] as CatalogTab[]).map((tabKey) => {
            const active = activeTab === tabKey;
            const style = MODE_TAB_STYLES[tabKey];
            const Icon = style.icon;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => {
                  setActiveTab(tabKey);
                  setEditingId(null);
                }}
                className={`flex flex-col items-center justify-center rounded-2xl px-3 py-3 transition ${
                  active
                    ? style.active
                    : "text-[#52606D] hover:bg-[#F5F8F6] hover:text-[#111827]"
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs font-bold sm:text-sm">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{style.label}</span>
                </span>
                <span
                  className={`mt-0.5 text-[11px] font-medium tabular-nums ${
                    active ? style.badge : "text-[#94A3B8]"
                  }`}
                >
                  {countsByTab[tabKey]} menu
                </span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div className="mt-4 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#047857]">
            {feedback}
          </div>
        )}

        {/* Search & Slot & Allergen Filters */}
        <div className="card-fresh mt-4 space-y-3 rounded-3xl p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-8">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Cari di ${MODE_TAB_STYLES[activeTab].label}...`}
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

          {activeTab !== "mine" && (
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
          )}
        </div>

        {/* Meal Cards */}
        {loading && activeTab !== "mine" ? (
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
              {activeTab === "mine"
                ? "Belum ada makanan buatan sendiri. Klik tombol 'Buat Makanan Sendiri' di atas."
                : "Tidak ada menu di kategori ini sesuai filter pantangan Anda."}
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {visibleMeals.map((meal) => {
              const justAdded = Boolean(addedIds[meal.id]);
              const isMine = activeTab === "mine";
              const m = meal.baseMacros;
              const sumG = Math.max(1, m.protein + m.carbs + m.fat);
              const pPct = Math.round((m.protein / sumG) * 100);
              const cPct = Math.round((m.carbs / sumG) * 100);
              const fPct = Math.max(0, 100 - pPct - cPct);

              if (isMine && editingId === meal.id) {
                return (
                  <form
                    key={meal.id}
                    onSubmit={handleSaveEdit}
                    className="card-fresh space-y-3 rounded-3xl border border-[#10B981] p-5"
                  >
                    <p className="text-xs font-bold text-[#0F5C43]">Edit Makanan Saya</p>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827]"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="text-xs text-[#52606D]">
                        Kalori (kkal)
                        <input
                          type="number"
                          min={20}
                          max={3000}
                          required
                          value={editKcal}
                          onChange={(e) => setEditKcal(Number(e.target.value))}
                          className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3 py-1.5 text-sm font-semibold tabular-nums text-[#111827]"
                        />
                      </label>
                      <label className="text-xs text-[#52606D]">
                        Porsi
                        <input
                          type="text"
                          value={editPortion}
                          onChange={(e) => setEditPortion(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3 py-1.5 text-sm text-[#111827]"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="text-[11px] text-[#52606D]">
                        Protein (g)
                        <input
                          type="number"
                          min={0}
                          max={250}
                          value={editProtein}
                          onChange={(e) => setEditProtein(Number(e.target.value))}
                          className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-2.5 py-1.5 text-xs tabular-nums text-[#111827]"
                        />
                      </label>
                      <label className="text-[11px] text-[#52606D]">
                        Karbo (g)
                        <input
                          type="number"
                          min={0}
                          max={400}
                          value={editCarbs}
                          onChange={(e) => setEditCarbs(Number(e.target.value))}
                          className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-2.5 py-1.5 text-xs tabular-nums text-[#111827]"
                        />
                      </label>
                      <label className="text-[11px] text-[#52606D]">
                        Lemak (g)
                        <input
                          type="number"
                          min={0}
                          max={150}
                          value={editFat}
                          onChange={(e) => setEditFat(Number(e.target.value))}
                          className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-2.5 py-1.5 text-xs tabular-nums text-[#111827]"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-xl border border-[#D4DDD6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#52606D]"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={busyId === meal.id}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#0F5C43] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {busyId === meal.id ? "Menyimpan..." : "Simpan"}
                      </button>
                    </div>
                  </form>
                );
              }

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
                        {isMine ? (
                          meal.title
                        ) : (
                          <Link
                            href={`/meals/${meal.slug}`}
                            className="hover:text-[#0F5C43]"
                          >
                            {meal.title}
                          </Link>
                        )}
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

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3.5">
                    {isMine ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(meal)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#E5EAE6] px-2.5 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#10B981] hover:text-[#0F5C43]"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={busyId === meal.id}
                          onClick={() => handleDeleteCustom(meal)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#FECACA] px-2.5 py-1.5 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEF2F2] disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </button>
                      </div>
                    ) : (
                      <Link
                        href={`/meals/${meal.slug}`}
                        className="text-xs font-medium text-[#64748B] hover:text-[#111827]"
                      >
                        Lihat rincian bahan
                      </Link>
                    )}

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
        defaultDietMode={activeTab === "mine" ? "healthy" : activeTab}
        onCreated={(newMeal) => {
          const withMacros = newMeal as CatalogMeal;
          setMyMeals((prev) => [withMacros, ...prev]);
          setActiveTab("mine");
          setFeedback(`"${withMacros.title}" tersimpan di tab Makanan Saya.`);
        }}
        onReuseExisting={(meal) => {
          void handleQuickAddToToday(meal as CatalogMeal);
        }}
        onCustomMealChanged={() => {
          void loadMyMeals();
        }}
        onClose={() => setCustomOpen(false)}
      />

      <MedicalDisclaimer />
    </div>
  );
}
