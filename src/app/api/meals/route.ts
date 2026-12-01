import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getHydratedMeals } from "@/lib/meals-repo";
import {
  calculateMealNutrition,
  isMealSafeForAllergens,
  type DietMode,
  type SlotType,
} from "@/lib/nutrition";

export async function GET(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const slot = searchParams.get("slot") as SlotType | null;
    const mode = searchParams.get("mode") as DietMode | null;
    const excludeParam = searchParams.get("excludeAllergens") || "";
    const minProtein = Number(searchParams.get("minProtein") || 0);
    const maxKcal = Number(searchParams.get("maxKcal") || 0);
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const excludeAllergens = excludeParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const catalog = await getHydratedMeals();

    const filtered = catalog
      .filter((meal) => {
        if (slot && meal.slotType !== slot) return false;
        if (mode && !meal.dietModes.includes(mode)) return false;
        if (excludeAllergens.length > 0 && !isMealSafeForAllergens(meal, excludeAllergens)) {
          return false;
        }
        if (
          search &&
          !meal.title.toLowerCase().includes(search) &&
          !meal.ingredients.some((i) => i.name.toLowerCase().includes(search))
        ) {
          return false;
        }
        return true;
      })
      .map((meal) => ({
        ...meal,
        baseMacros: calculateMealNutrition(meal.ingredients, 1, 1),
      }))
      .filter((meal) => {
        if (minProtein > 0 && meal.baseMacros.protein < minProtein) return false;
        if (maxKcal > 0 && meal.baseMacros.kcal > maxKcal) return false;
        return true;
      });

    return NextResponse.json({
      count: filtered.length,
      meals: filtered,
    });
  } catch (err) {
    console.error("[GET /api/meals]", err);
    return NextResponse.json(
      { error: "Gagal memuat katalog menu." },
      { status: 500 }
    );
  }
}
