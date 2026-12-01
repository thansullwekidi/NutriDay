import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition, SLOT_LABELS } from "@/lib/nutrition";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

export const dynamic = "force-dynamic";

export default async function MealDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await getAuthUser();
  if (!user) redirect("/login?next=/meals");

  const { slug } = await params;
  const [meal] = await getHydratedMeals({ slug });
  if (!meal) notFound();

  const macros = calculateMealNutrition(meal.ingredients, 1, 1);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between pb-20 md:pb-0">
      <article className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
        <Link
          href="/meals"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#62646A] hover:text-[#1B5E3F]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Daftar Makanan
        </Link>

        {/* Clean Photo-Free Header Card */}
        <div className="mt-5 rounded-2xl border border-[#E6E6E2] bg-white p-6">
          <div className="flex items-center gap-2 text-xs text-[#62646A]">
            <span className="rounded-md bg-[#EDF5F0] px-2.5 py-0.5 font-semibold text-[#1B5E3F]">
              {SLOT_LABELS[meal.slotType]}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {meal.prepTimeMin} menit
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-bold text-[#18181B] sm:text-3xl">
            {meal.title}
          </h1>

          <div className="mt-5 grid grid-cols-4 gap-3 rounded-xl bg-[#F8F8F6] p-4 text-center tabular-nums">
            <div>
              <span className="block text-xs text-[#62646A]">Kalori</span>
              <strong className="text-lg text-[#18181B]">{macros.kcal}</strong>
            </div>
            <div>
              <span className="block text-xs text-[#62646A]">Protein</span>
              <strong className="text-lg text-[#1B5E3F]">{macros.protein}g</strong>
            </div>
            <div>
              <span className="block text-xs text-[#62646A]">Karbo</span>
              <strong className="text-lg text-[#18181B]">{macros.carbs}g</strong>
            </div>
            <div>
              <span className="block text-xs text-[#62646A]">Lemak</span>
              <strong className="text-lg text-[#18181B]">{macros.fat}g</strong>
            </div>
          </div>

          {meal.coachTip && (
            <p className="mt-4 rounded-xl bg-[#EDF5F0] px-4 py-3 text-xs leading-relaxed text-[#1B5E3F]">
              <strong>Tips:</strong> {meal.coachTip}
            </p>
          )}
        </div>

        {/* Ingredients */}
        <section className="mt-5 rounded-2xl border border-[#E6E6E2] bg-white p-6">
          <h2 className="text-base font-semibold text-[#18181B]">Komposisi Bahan</h2>
          <ul className="mt-3 divide-y divide-[#EFEFEA] text-sm">
            {meal.ingredients.map((ing) => (
              <li key={ing.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-medium text-[#18181B]">{ing.name}</span>
                  <span className="ml-2 text-xs text-[#71717A]">{ing.urtLabel}</span>
                </div>
                <span className="text-xs font-medium tabular-nums text-[#62646A]">
                  {Math.round(ing.defaultGrams)} g ·{" "}
                  {ing.stateType === "raw" ? "Mentah" : "Matang"}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Instructions */}
        <section className="mt-5 rounded-2xl border border-[#E6E6E2] bg-white p-6">
          <h2 className="text-base font-semibold text-[#18181B]">Cara Menyiapkan</h2>
          <ol className="mt-3 space-y-2.5 text-sm text-[#3F3F46]">
            {meal.instructions.map((step, idx) => (
              <li key={idx} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EDF5F0] text-xs font-semibold text-[#1B5E3F]">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      </article>

      <MedicalDisclaimer />
    </div>
  );
}
