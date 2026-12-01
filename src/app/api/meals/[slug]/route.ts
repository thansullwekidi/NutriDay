import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import { calculateMealNutrition } from "@/lib/nutrition";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const { slug } = await context.params;
    const [meal] = await getHydratedMeals({ slug });
    if (!meal) {
      return NextResponse.json({ error: "Resep tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({
      meal: {
        ...meal,
        baseMacros: calculateMealNutrition(meal.ingredients, 1, 1),
      },
    });
  } catch (err) {
    console.error("[GET /api/meals/:slug]", err);
    return NextResponse.json({ error: "Gagal memuat detail resep." }, { status: 500 });
  }
}
