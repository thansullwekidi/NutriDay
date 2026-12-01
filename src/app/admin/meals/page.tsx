"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, Eye, EyeOff, ShieldCheck } from "lucide-react";
import {
  SLOT_LABELS,
  type DietMode,
  type HydratedMeal,
  type MacroTotals,
  type SlotType,
} from "@/lib/nutrition";

interface IngredientItem {
  id: string;
  name: string;
  category: string;
  kcal100g: number;
  protein100g: number;
  carbs100g: number;
  fat100g: number;
  fiber100g: number;
  stateType: "raw" | "cooked";
  allergenTags: string[];
  sourceRef: string;
}

type AdminMeal = HydratedMeal & { baseMacros: MacroTotals };

export default function AdminMealsPage() {
  const [tab, setTab] = useState<"meals" | "ingredients">("meals");
  const [meals, setMeals] = useState<AdminMeal[]>([]);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New Ingredient form
  const [ingName, setIngName] = useState("");
  const [ingCategory, setIngCategory] = useState("protein");
  const [ingKcal, setIngKcal] = useState(150);
  const [ingProtein, setIngProtein] = useState(20);
  const [ingCarbs, setIngCarbs] = useState(5);
  const [ingFat, setIngFat] = useState(5);
  const [ingState, setIngState] = useState<"raw" | "cooked">("raw");
  const [ingAllergens, setIngAllergens] = useState("");

  // New Meal form
  const [mealTitle, setMealTitle] = useState("");
  const [mealSlug, setMealSlug] = useState("");
  const [mealSlot, setMealSlot] = useState<SlotType>("lunch");
  const [mealPrep, setMealPrep] = useState(20);
  const [mealModes, setMealModes] = useState<DietMode[]>(["healthy"]);
  const [mealInstruction, setMealInstruction] = useState("");
  const [mealCoachTip, setMealCoachTip] = useState("");
  const [mealRows, setMealRows] = useState<
    { ingredientId: string; defaultGrams: number; urtLabel: string; macroRole: "carb" | "protein" | "veggie" | "fat_sauce" }[]
  >([]);

  async function loadAll() {
    setLoading(true);
    setError(null);
    const [mRes, iRes] = await Promise.all([
      fetch("/api/admin/meals"),
      fetch("/api/admin/ingredients"),
    ]);
    if (mRes.status === 403 || iRes.status === 403) {
      setError("Akses ditolak. Halaman ini khusus untuk pengguna dengan role Admin.");
      setLoading(false);
      return;
    }
    const mJson = await mRes.json();
    const iJson = await iRes.json();
    setMeals(mJson.meals || []);
    setIngredients(iJson.ingredients || []);
    if (iJson.ingredients?.length > 0 && mealRows.length === 0) {
      setMealRows([
        {
          ingredientId: iJson.ingredients[0].id,
          defaultGrams: 150,
          urtLabel: "1 porsi",
          macroRole: "protein",
        },
      ]);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateIngredient(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/ingredients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: ingName,
        category: ingCategory,
        kcal100g: Number(ingKcal),
        protein100g: Number(ingProtein),
        carbs100g: Number(ingCarbs),
        fat100g: Number(ingFat),
        stateType: ingState,
        allergenTags: ingAllergens
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        sourceRef: "TKPI",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error);
      return;
    }
    setIngName("");
    setIngAllergens("");
    await loadAll();
  }

  async function handleCreateMeal(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: mealTitle,
        slug: mealSlug,
        slotType: mealSlot,
        dietModes: mealModes,
        prepTimeMin: Number(mealPrep),
        budgetTier: "standard",
        instructions: mealInstruction
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        coachTip: mealCoachTip || null,
        ingredients: mealRows.map((r) => ({
          ...r,
          defaultGrams: Number(r.defaultGrams),
          isScalable: r.macroRole === "carb" || r.macroRole === "protein",
        })),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error);
      return;
    }
    setMealTitle("");
    setMealSlug("");
    setMealInstruction("");
    setMealCoachTip("");
    await loadAll();
  }

  async function togglePublish(meal: AdminMeal) {
    await fetch(`/api/admin/meals/${meal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !meal.isPublished }),
    });
    await loadAll();
  }

  async function handleDeleteMeal(id: string) {
    const res = await fetch(`/api/admin/meals/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const j = await res.json();
      setError(j.error);
      return;
    }
    await loadAll();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2DACB] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[#1C4B3A]">
            <ShieldCheck className="h-3.5 w-3.5" /> CMS Internal · Role Admin
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-semibold text-[#1A1916]">
            Kelola Resep &amp; Database Bahan
          </h1>
        </div>

        <div className="flex border border-[#D8CFC0] bg-[#FFFDF8]">
          <button
            type="button"
            onClick={() => setTab("meals")}
            className={`px-4 py-2 text-xs font-semibold ${
              tab === "meals" ? "bg-[#1C4B3A] text-[#FFFDF8]" : "text-[#5C574E]"
            }`}
          >
            Resep ({meals.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("ingredients")}
            className={`px-4 py-2 text-xs font-semibold ${
              tab === "ingredients"
                ? "bg-[#1C4B3A] text-[#FFFDF8]"
                : "text-[#5C574E]"
            }`}
          >
            Bahan TKPI ({ingredients.length})
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-6 border border-[#E4A6A0] bg-[#FAE9E7] px-4 py-3 text-xs text-[#B1362D]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 h-64 animate-pulse border border-[#E2DACB] bg-[#FFFDF8]" />
      ) : tab === "meals" ? (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Create Meal Form */}
          <form
            onSubmit={handleCreateMeal}
            className="space-y-4 border border-[#E2DACB] bg-[#FFFDF8] p-5 lg:col-span-5"
          >
            <h2 className="font-editorial text-xl font-semibold">Tambah Resep Baru</h2>
            <input
              type="text"
              required
              placeholder="Judul Resep"
              value={mealTitle}
              onChange={(e) => {
                setMealTitle(e.target.value);
                setMealSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                );
              }}
              className="w-full border border-[#D8CFC0] px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="slug-resep"
              value={mealSlug}
              onChange={(e) => setMealSlug(e.target.value)}
              className="w-full border border-[#D8CFC0] px-3 py-2 font-mono text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={mealSlot}
                onChange={(e) => setMealSlot(e.target.value as SlotType)}
                className="border border-[#D8CFC0] px-3 py-2 text-sm"
              >
                {(Object.keys(SLOT_LABELS) as SlotType[]).map((s) => (
                  <option key={s} value={s}>
                    {SLOT_LABELS[s]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={mealPrep}
                onChange={(e) => setMealPrep(Number(e.target.value))}
                placeholder="Waktu (mnt)"
                className="border border-[#D8CFC0] px-3 py-2 font-mono text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(["bulking", "cutting", "healthy"] as DietMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    setMealModes((prev) =>
                      prev.includes(m)
                        ? prev.length > 1
                          ? prev.filter((x) => x !== m)
                          : prev
                        : [...prev, m]
                    )
                  }
                  className={`border px-2.5 py-1 text-xs capitalize ${
                    mealModes.includes(m)
                      ? "border-[#1C4B3A] bg-[#1C4B3A] text-[#FFFDF8]"
                      : "border-[#E2DACB]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="space-y-2 border-t border-[#E2DACB] pt-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Komposisi Bahan</span>
                <button
                  type="button"
                  onClick={() =>
                    ingredients[0] &&
                    setMealRows((r) => [
                      ...r,
                      {
                        ingredientId: ingredients[0].id,
                        defaultGrams: 100,
                        urtLabel: "1 porsi",
                        macroRole: "carb",
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[#1C4B3A]"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Bahan
                </button>
              </div>
              {mealRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <select
                    value={row.ingredientId}
                    onChange={(e) =>
                      setMealRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, ingredientId: e.target.value } : r
                        )
                      )
                    }
                    className="col-span-6 border border-[#D8CFC0] px-2 py-1.5 text-xs"
                  >
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={row.defaultGrams}
                    onChange={(e) =>
                      setMealRows((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? { ...r, defaultGrams: Number(e.target.value) }
                            : r
                        )
                      )
                    }
                    className="col-span-3 border border-[#D8CFC0] px-2 py-1.5 font-mono text-xs"
                  />
                  <select
                    value={row.macroRole}
                    onChange={(e) =>
                      setMealRows((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? {
                                ...r,
                                macroRole: e.target.value as
                                  | "carb"
                                  | "protein"
                                  | "veggie"
                                  | "fat_sauce",
                              }
                            : r
                        )
                      )
                    }
                    className="col-span-3 border border-[#D8CFC0] px-1.5 py-1.5 font-mono text-[10px]"
                  >
                    <option value="protein">protein</option>
                    <option value="carb">carb</option>
                    <option value="veggie">veggie</option>
                    <option value="fat_sauce">fat_sauce</option>
                  </select>
                </div>
              ))}
            </div>

            <textarea
              required
              rows={3}
              placeholder="Langkah memasak (satu baris per langkah)"
              value={mealInstruction}
              onChange={(e) => setMealInstruction(e.target.value)}
              className="w-full border border-[#D8CFC0] p-2.5 text-xs"
            />
            <input
              type="text"
              placeholder="Coach tip / substitusi ekonomis (opsional)"
              value={mealCoachTip}
              onChange={(e) => setMealCoachTip(e.target.value)}
              className="w-full border border-[#D8CFC0] px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="w-full bg-[#1C4B3A] py-2.5 text-xs font-semibold text-[#FFFDF8]"
            >
              Simpan Resep ke Katalog
            </button>
          </form>

          {/* Meal List */}
          <div className="border border-[#E2DACB] bg-[#FFFDF8] lg:col-span-7">
            <div className="divide-y divide-[#E2DACB]">
              {meals.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase text-[#8A8377]">
                        {SLOT_LABELS[m.slotType]}
                      </span>
                      {!m.isPublished && (
                        <span className="bg-[#FAF0D7] px-1.5 py-0.5 font-mono text-[9px] text-[#7A520B]">
                          DRAFT
                        </span>
                      )}
                    </div>
                    <p className="font-editorial text-base font-semibold text-[#1A1916]">
                      {m.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#5C574E]">
                      {m.baseMacros.kcal} kkal · P {m.baseMacros.protein}g · K{" "}
                      {m.baseMacros.carbs}g · L {m.baseMacros.fat}g ({m.ingredients.length}{" "}
                      bahan)
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => togglePublish(m)}
                      title={m.isPublished ? "Sembunyikan" : "Terbitkan"}
                      className="border border-[#D8CFC0] p-2 text-[#5C574E] hover:border-[#1C4B3A]"
                    >
                      {m.isPublished ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeal(m.id)}
                      title="Hapus resep"
                      className="border border-[#D8CFC0] p-2 text-[#B1362D] hover:bg-[#FAE9E7]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleCreateIngredient}
            className="space-y-3 border border-[#E2DACB] bg-[#FFFDF8] p-5 lg:col-span-4"
          >
            <h2 className="font-editorial text-xl font-semibold">Tambah Bahan TKPI</h2>
            <input
              type="text"
              required
              placeholder="Nama bahan (mis. Ikan Tuna Segar)"
              value={ingName}
              onChange={(e) => setIngName(e.target.value)}
              className="w-full border border-[#D8CFC0] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={ingCategory}
                onChange={(e) => setIngCategory(e.target.value)}
                className="border border-[#D8CFC0] px-2.5 py-2 text-xs"
              >
                <option value="protein">protein</option>
                <option value="carb">carb</option>
                <option value="veggie">veggie</option>
                <option value="fruit">fruit</option>
                <option value="dairy">dairy</option>
                <option value="seasoning">seasoning</option>
              </select>
              <select
                value={ingState}
                onChange={(e) => setIngState(e.target.value as "raw" | "cooked")}
                className="border border-[#D8CFC0] px-2.5 py-2 text-xs"
              >
                <option value="raw">raw (mentah)</option>
                <option value="cooked">cooked (matang)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <label>
                Kkal/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingKcal}
                  onChange={(e) => setIngKcal(Number(e.target.value))}
                  className="mt-1 w-full border border-[#D8CFC0] px-2 py-1.5"
                />
              </label>
              <label>
                Protein/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingProtein}
                  onChange={(e) => setIngProtein(Number(e.target.value))}
                  className="mt-1 w-full border border-[#D8CFC0] px-2 py-1.5"
                />
              </label>
              <label>
                Karbo/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingCarbs}
                  onChange={(e) => setIngCarbs(Number(e.target.value))}
                  className="mt-1 w-full border border-[#D8CFC0] px-2 py-1.5"
                />
              </label>
              <label>
                Lemak/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingFat}
                  onChange={(e) => setIngFat(Number(e.target.value))}
                  className="mt-1 w-full border border-[#D8CFC0] px-2 py-1.5"
                />
              </label>
            </div>
            <input
              type="text"
              placeholder="Tag alergen (pisahkan koma: seafood, gluten)"
              value={ingAllergens}
              onChange={(e) => setIngAllergens(e.target.value)}
              className="w-full border border-[#D8CFC0] px-3 py-2 font-mono text-xs"
            />
            <button
              type="submit"
              className="w-full bg-[#1C4B3A] py-2.5 text-xs font-semibold text-[#FFFDF8]"
            >
              Simpan Bahan Baru
            </button>
          </form>

          <div className="overflow-x-auto border border-[#E2DACB] bg-[#FFFDF8] lg:col-span-8">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2DACB] bg-[#F6F3EC] font-mono text-[10px] uppercase text-[#5C574E]">
                  <th className="px-4 py-3">Bahan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Kkal</th>
                  <th className="px-4 py-3">P / K / L</th>
                  <th className="px-4 py-3">Alergen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DACB]">
                {ingredients.map((ing) => (
                  <tr key={ing.id}>
                    <td className="px-4 py-2.5 font-medium text-[#1A1916]">
                      {ing.name}
                    </td>
                    <td className="px-4 py-2.5 font-mono uppercase text-[#5C574E]">
                      {ing.stateType}
                    </td>
                    <td className="px-4 py-2.5 font-mono">{ing.kcal100g}</td>
                    <td className="px-4 py-2.5 font-mono text-[#5C574E]">
                      {ing.protein100g} / {ing.carbs100g} / {ing.fat100g}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-[#7A520B]">
                      {ing.allergenTags.join(", ") || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
