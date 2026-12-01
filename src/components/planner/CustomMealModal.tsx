"use client";

import React, { useEffect, useState } from "react";
import { X, Plus } from "lucide-react";
import {
  DIET_MODE_META,
  SLOT_LABELS,
  type DietMode,
  type HydratedMeal,
  type SlotType,
} from "@/lib/nutrition";

interface CustomMealModalProps {
  open: boolean;
  defaultSlot?: SlotType;
  defaultDietMode?: DietMode;
  onCreated: (meal: HydratedMeal) => void;
  onClose: () => void;
}

export function CustomMealModal({
  open,
  defaultSlot = "lunch",
  defaultDietMode = "healthy",
  onCreated,
  onClose,
}: CustomMealModalProps) {
  const [title, setTitle] = useState("");
  const [slotType, setSlotType] = useState<SlotType>(defaultSlot);
  const [dietMode, setDietMode] = useState<DietMode>(defaultDietMode);
  const [portionLabel, setPortionLabel] = useState("1 porsi");
  const [proteinG, setProteinG] = useState<number>(25);
  const [carbsG, setCarbsG] = useState<number>(45);
  const [fatG, setFatG] = useState<number>(10);
  const [customKcal, setCustomKcal] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSlotType(defaultSlot);
      setDietMode(defaultDietMode);
      setError(null);
    }
  }, [open, defaultSlot, defaultDietMode]);

  if (!open) return null;

  const autoKcal = Math.round(proteinG * 4 + carbsG * 4 + fatG * 9);
  const effectiveKcal = customKcal ? Number(customKcal) : autoKcal;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/meals/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slotType,
          dietMode,
          kcal: effectiveKcal,
          proteinG,
          carbsG,
          fatG,
          portionLabel,
          notes: notes.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan makanan.");
        setSaving(false);
        return;
      }

      setTitle("");
      setNotes("");
      setCustomKcal("");
      onCreated(json.meal);
      onClose();
    } catch {
      setError("Koneksi gagal. Coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#71717A] hover:bg-[#F4F4F5]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-lg font-bold text-[#18181B]">
          Tambah Makanan Sendiri
        </h2>
        <p className="mt-1 text-sm text-[#62646A]">
          Isi bebas sesuai makanan yang Anda masak atau konsumsi.
        </p>

        {error && (
          <div className="mt-4 rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
              Nama Makanan
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Nasi Putih + Telur Dadar + Tempe"
              className="w-full rounded-xl border border-[#D4D4D8] px-3.5 py-2.5 text-sm focus:border-[#1B5E3F] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Waktu Makan
              </label>
              <select
                value={slotType}
                onChange={(e) => setSlotType(e.target.value as SlotType)}
                className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3 py-2 text-sm"
              >
                {(Object.keys(SLOT_LABELS) as SlotType[]).map((s) => (
                  <option key={s} value={s}>
                    {SLOT_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Kategori Diet
              </label>
              <select
                value={dietMode}
                onChange={(e) => setDietMode(e.target.value as DietMode)}
                className="w-full rounded-xl border border-[#D4D4D8] bg-white px-3 py-2 text-sm"
              >
                {(["bulking", "cutting", "healthy"] as DietMode[]).map((m) => (
                  <option key={m} value={m}>
                    {DIET_MODE_META[m].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Protein (g)
              </label>
              <input
                type="number"
                min={0}
                max={250}
                value={proteinG}
                onChange={(e) => setProteinG(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Karbo (g)
              </label>
              <input
                type="number"
                min={0}
                max={400}
                value={carbsG}
                onChange={(e) => setCarbsG(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Lemak (g)
              </label>
              <input
                type="number"
                min={0}
                max={150}
                value={fatG}
                onChange={(e) => setFatG(Number(e.target.value))}
                className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#F4F6F4] px-3.5 py-2.5">
            <div>
              <span className="block text-xs font-medium text-[#3F3F46]">
                Total Kalori
              </span>
              <span className="text-[11px] text-[#71717A]">
                Otomatis atau isi manual
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={20}
                max={3000}
                placeholder={String(autoKcal)}
                value={customKcal}
                onChange={(e) => setCustomKcal(e.target.value)}
                className="w-20 rounded-lg border border-[#D4D4D8] bg-white px-2.5 py-1 text-right text-sm font-semibold tabular-nums"
              />
              <span className="text-xs text-[#71717A]">kkal</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Takaran
              </label>
              <input
                type="text"
                value={portionLabel}
                onChange={(e) => setPortionLabel(e.target.value)}
                placeholder="1 piring"
                className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#3F3F46]">
                Catatan (opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mis. tanpa minyak"
                className="w-full rounded-xl border border-[#D4D4D8] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1B5E3F] py-3 text-sm font-semibold text-white transition hover:bg-[#14472F] disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan & Tambahkan"}
          </button>
        </form>
      </div>
    </div>
  );
}
