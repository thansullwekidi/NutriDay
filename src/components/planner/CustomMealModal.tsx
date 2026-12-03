"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Plus,
  Zap,
  History,
  PenLine,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  Check,
} from "lucide-react";
import {
  SLOT_LABELS,
  type DietMode,
  type HydratedMeal,
  type MacroTotals,
  type SlotType,
} from "@/lib/nutrition";

interface SavedCustomMeal extends HydratedMeal {
  baseMacros: MacroTotals;
}

interface QuickPreset {
  title: string;
  portionLabel: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const QUICK_INDONESIAN_PRESETS: QuickPreset[] = [
  { title: "Nasi Putih (1 centong)", portionLabel: "1 centong (150g)", kcal: 195, proteinG: 4, carbsG: 43, fatG: 0 },
  { title: "Telur Rebus (2 butir)", portionLabel: "2 butir", kcal: 155, proteinG: 13, carbsG: 1, fatG: 11 },
  { title: "Telur Dadar", portionLabel: "1 porsi", kcal: 190, proteinG: 11, carbsG: 2, fatG: 15 },
  { title: "Dada Ayam Panggang", portionLabel: "1 potong (120g)", kcal: 198, proteinG: 37, carbsG: 0, fatG: 4 },
  { title: "Ayam Goreng", portionLabel: "1 potong", kcal: 260, proteinG: 25, carbsG: 4, fatG: 16 },
  { title: "Tempe Goreng (2 potong)", portionLabel: "2 potong", kcal: 175, proteinG: 11, carbsG: 10, fatG: 10 },
  { title: "Tahu Kukus / Goreng (2 potong)", portionLabel: "2 potong", kcal: 120, proteinG: 10, carbsG: 4, fatG: 7 },
  { title: "Pisang (1 buah sedang)", portionLabel: "1 buah", kcal: 105, proteinG: 1, carbsG: 27, fatG: 0 },
  { title: "Kopi Susu (Less Sugar)", portionLabel: "1 gelas", kcal: 140, proteinG: 4, carbsG: 18, fatG: 5 },
  { title: "Susu / Whey Protein", portionLabel: "1 gelas", kcal: 130, proteinG: 24, carbsG: 4, fatG: 2 },
];

interface CustomMealModalProps {
  open: boolean;
  defaultSlot?: SlotType;
  defaultDietMode?: DietMode;
  onCreated: (meal: HydratedMeal, targetSlot: SlotType) => void;
  onReuseExisting?: (meal: HydratedMeal, targetSlot: SlotType) => void;
  onCustomMealChanged?: () => void;
  onClose: () => void;
}

export function CustomMealModal({
  open,
  defaultSlot = "lunch",
  defaultDietMode = "healthy",
  onCreated,
  onReuseExisting,
  onCustomMealChanged,
  onClose,
}: CustomMealModalProps) {
  const [modeTab, setModeTab] = useState<"manual" | "history" | "quick">("manual");
  const [slotType, setSlotType] = useState<SlotType>(defaultSlot);
  const [savedMeals, setSavedMeals] = useState<SavedCustomMeal[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);

  // Inline editing state for a saved custom meal
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editKcal, setEditKcal] = useState<number>(300);
  const [editProtein, setEditProtein] = useState<number>(20);
  const [editCarbs, setEditCarbs] = useState<number>(35);
  const [editFat, setEditFat] = useState<number>(10);
  const [editPortion, setEditPortion] = useState("1 porsi");

  // Simple manual form
  const [title, setTitle] = useState("");
  const [kcalInput, setKcalInput] = useState<number>(350);
  const [portionLabel, setPortionLabel] = useState("1 porsi");
  const [showAdvancedMacros, setShowAdvancedMacros] = useState(false);
  const [proteinG, setProteinG] = useState<number>(20);
  const [carbsG, setCarbsG] = useState<number>(40);
  const [fatG, setFatG] = useState<number>(10);

  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function fetchSavedMeals() {
    setLoadingSaved(true);
    try {
      const r = await fetch("/api/meals/custom", { cache: "no-store" });
      const j = r.ok ? await r.json() : { meals: [] };
      setSavedMeals(j.meals || []);
    } catch {
      setSavedMeals([]);
    } finally {
      setLoadingSaved(false);
    }
  }

  useEffect(() => {
    if (open) {
      setModeTab("manual");
      setSlotType(defaultSlot);
      setError(null);
      setSavingKey(null);
      setEditingId(null);
      setShowAdvancedMacros(false);
      void fetchSavedMeals();
    }
  }, [open, defaultSlot]);

  if (!open) return null;

  async function saveCustomMeal(
    payload: {
      title: string;
      kcal: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      portionLabel: string;
    },
    key: string
  ) {
    setError(null);
    setSavingKey(key);
    try {
      const res = await fetch("/api/meals/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          slotType,
          dietMode: defaultDietMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan makanan.");
        setSavingKey(null);
        return;
      }
      setTitle("");
      onCreated(json.meal, slotType);
      onClose();
    } catch {
      setError("Koneksi gagal. Coba lagi.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const kcal = Math.max(20, Math.min(3000, Number(kcalInput) || 300));
    const finalProtein = showAdvancedMacros ? proteinG : Math.round((kcal * 0.25) / 4);
    const finalCarbs = showAdvancedMacros ? carbsG : Math.round((kcal * 0.5) / 4);
    const finalFat = showAdvancedMacros ? fatG : Math.round((kcal * 0.25) / 9);
    const effectiveKcal = showAdvancedMacros
      ? Math.max(20, Math.round(proteinG * 4 + carbsG * 4 + fatG * 9))
      : kcal;

    await saveCustomMeal(
      {
        title: title.trim(),
        kcal: effectiveKcal,
        proteinG: finalProtein,
        carbsG: finalCarbs,
        fatG: finalFat,
        portionLabel: portionLabel.trim() || "1 porsi",
      },
      "manual"
    );
  }

  function startEdit(meal: SavedCustomMeal) {
    setError(null);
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
    setError(null);
    setSavingKey(`edit:${editingId}`);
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
        setError(json.error || "Gagal memperbarui makanan.");
        return;
      }
      setEditingId(null);
      await fetchSavedMeals();
      onCustomMealChanged?.();
    } catch {
      setError("Koneksi gagal saat menyimpan perubahan.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleDeleteSaved(meal: SavedCustomMeal) {
    if (!window.confirm(`Hapus "${meal.title}" dari daftar makanan custom Anda?`)) {
      return;
    }
    setError(null);
    setSavingKey(`del:${meal.id}`);
    try {
      const res = await fetch(`/api/meals/custom/${meal.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menghapus makanan.");
        return;
      }
      if (editingId === meal.id) setEditingId(null);
      setSavedMeals((prev) => prev.filter((m) => m.id !== meal.id));
      onCustomMealChanged?.();
    } catch {
      setError("Koneksi gagal saat menghapus makanan.");
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="card-fresh relative max-h-[88vh] w-full overflow-y-auto rounded-t-3xl p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-lg font-bold text-[#111827]">Catat Makanan</h2>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Tulis makanan sendiri, kelola riwayat custom Anda, atau pilih cepat 1-klik.
        </p>

        {/* Slot selector pills */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(Object.keys(SLOT_LABELS) as SlotType[]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSlotType(s)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                slotType === s
                  ? "bg-[#0F5C43] text-white"
                  : "bg-[#F1F5F3] text-[#52606D] hover:bg-[#E5EAE6]"
              }`}
            >
              {SLOT_LABELS[s]}
            </button>
          ))}
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-[#F1F5F3] p-1">
          {[
            { id: "manual" as const, label: "Tulis", icon: PenLine },
            { id: "history" as const, label: `Riwayat (${savedMeals.length})`, icon: History },
            { id: "quick" as const, label: "Cepat", icon: Zap },
          ].map((t) => {
            const Icon = t.icon;
            const active = modeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setModeTab(t.id);
                  setEditingId(null);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-white text-[#0F5C43] shadow-xs"
                    : "text-[#64748B] hover:text-[#111827]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        {/* Tab 1: 1-Click Quick Presets */}
        {modeTab === "quick" && (
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {QUICK_INDONESIAN_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                disabled={savingKey !== null}
                onClick={() => saveCustomMeal(preset, preset.title)}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5EAE6] bg-white px-3.5 py-3 text-left transition hover:border-[#10B981] hover:bg-[#F8FAF8] disabled:opacity-60"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#111827]">
                    {preset.title}
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">
                    {preset.kcal} kkal · P {preset.proteinG}g
                  </p>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
                  <Plus className="h-3.5 w-3.5" />
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Tab 2: User's Saved Custom Foods (With Edit & Delete!) */}
        {modeTab === "history" && (
          <div className="mt-4 space-y-2.5">
            {loadingSaved ? (
              <div className="h-24 animate-pulse rounded-2xl bg-[#F1F5F3]" />
            ) : savedMeals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D4DDD6] px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#52606D]">
                  Belum ada makanan buatan sendiri.
                </p>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Makanan yang Anda catat akan muncul di sini dan bisa diedit atau dihapus kapan saja.
                </p>
              </div>
            ) : (
              savedMeals.map((m) =>
                editingId === m.id ? (
                  <form
                    key={m.id}
                    onSubmit={handleSaveEdit}
                    className="space-y-3 rounded-2xl border border-[#10B981] bg-[#F8FAF8] p-3.5"
                  >
                    <p className="text-xs font-bold text-[#0F5C43]">Edit Makanan Custom</p>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Nama makanan"
                      className="w-full rounded-xl border border-[#D4DDD6] bg-white px-3 py-2 text-xs text-[#111827]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px] text-[#52606D]">
                        Kalori (kkal)
                        <input
                          type="number"
                          min={20}
                          max={3000}
                          required
                          value={editKcal}
                          onChange={(e) => setEditKcal(Number(e.target.value))}
                          className="mt-1 w-full rounded-lg border border-[#D4DDD6] bg-white px-2.5 py-1.5 text-xs font-semibold tabular-nums text-[#111827]"
                        />
                      </label>
                      <label className="text-[11px] text-[#52606D]">
                        Porsi
                        <input
                          type="text"
                          value={editPortion}
                          onChange={(e) => setEditPortion(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#D4DDD6] bg-white px-2.5 py-1.5 text-xs text-[#111827]"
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
                          className="mt-1 w-full rounded-lg border border-[#D4DDD6] bg-white px-2 py-1.5 text-xs tabular-nums text-[#111827]"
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
                          className="mt-1 w-full rounded-lg border border-[#D4DDD6] bg-white px-2 py-1.5 text-xs tabular-nums text-[#111827]"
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
                          className="mt-1 w-full rounded-lg border border-[#D4DDD6] bg-white px-2 py-1.5 text-xs tabular-nums text-[#111827]"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-xl border border-[#D4DDD6] bg-white px-3 py-1.5 text-xs font-semibold text-[#52606D]"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={savingKey !== null}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#0F5C43] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {savingKey === `edit:${m.id}` ? "Menyimpan..." : "Simpan"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#E5EAE6] bg-white px-3.5 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#111827]">
                        {m.title}
                      </p>
                      <p className="text-[11px] tabular-nums text-[#64748B]">
                        {m.baseMacros.kcal} kkal · P {m.baseMacros.protein}g · K{" "}
                        {m.baseMacros.carbs}g
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (onReuseExisting) {
                            onReuseExisting(m, slotType);
                          } else {
                            onCreated(m, slotType);
                          }
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#059669] hover:opacity-90"
                      >
                        <Plus className="h-3.5 w-3.5" /> Pakai
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        title="Edit makanan ini"
                        aria-label="Edit makanan"
                        className="rounded-xl border border-[#E5EAE6] p-1.5 text-[#52606D] transition hover:border-[#10B981] hover:text-[#0F5C43]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={savingKey === `del:${m.id}`}
                        onClick={() => handleDeleteSaved(m)}
                        title="Hapus makanan ini"
                        aria-label="Hapus makanan"
                        className="rounded-xl border border-[#FECACA] p-1.5 text-[#B91C1C] transition hover:bg-[#FEF2F2] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              )
            )}
          </div>
        )}

        {/* Tab 3: Minimal Manual Form */}
        {modeTab === "manual" && (
          <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Nama Makanan
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Nasi Goreng Telur"
                className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  Perkiraan Kalori (kkal)
                </label>
                <input
                  type="number"
                  min={20}
                  max={3000}
                  required
                  disabled={showAdvancedMacros}
                  value={
                    showAdvancedMacros
                      ? Math.round(proteinG * 4 + carbsG * 4 + fatG * 9)
                      : kcalInput
                  }
                  onChange={(e) => setKcalInput(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 text-sm font-semibold tabular-nums text-[#111827]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#334155]">
                  Porsi
                </label>
                <input
                  type="text"
                  value={portionLabel}
                  onChange={(e) => setPortionLabel(e.target.value)}
                  placeholder="1 piring"
                  className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 text-sm text-[#111827]"
                />
              </div>
            </div>

            {/* Optional Advanced Macros Toggle */}
            <button
              type="button"
              onClick={() => setShowAdvancedMacros((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-[#E5EAE6] px-3.5 py-2 text-xs font-medium text-[#52606D] hover:bg-[#F8FAF8]"
            >
              <span>Atur detail Protein / Karbo / Lemak (opsional)</span>
              {showAdvancedMacros ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showAdvancedMacros && (
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#52606D]">
                    Protein (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={250}
                    value={proteinG}
                    onChange={(e) => setProteinG(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D4DDD6] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#52606D]">
                    Karbo (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={400}
                    value={carbsG}
                    onChange={(e) => setCarbsG(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D4DDD6] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#52606D]">
                    Lemak (g)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={150}
                    value={fatG}
                    onChange={(e) => setFatG(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#D4DDD6] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={savingKey !== null}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {savingKey === "manual" ? "Menyimpan..." : "Tambahkan ke Menu"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
