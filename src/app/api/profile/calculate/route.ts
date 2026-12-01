import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthUser } from "@/lib/auth";
import { calculateNutritionTargets } from "@/lib/nutrition";

const calcSchema = z.object({
  gender: z.enum(["male", "female"]),
  age: z.number().int().min(13).max(100),
  weightKg: z.number().min(30).max(250),
  targetWeightKg: z.number().min(30).max(250).nullable().optional(),
  heightCm: z.number().min(120).max(230),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active"]),
  dietMode: z.enum(["bulking", "cutting", "healthy"]),
  includeSnack: z.boolean().optional().default(false),
  calorieDelta: z.number().min(300).max(500).optional(),
  durationWeeks: z.number().int().min(1).max(156).nullable().optional(),
});

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = calcSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Parameter kalkulasi tidak valid.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const result = calculateNutritionTargets(parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/profile/calculate]", err);
    return NextResponse.json(
      { error: "Gagal menghitung kebutuhan nutrisi." },
      { status: 500 }
    );
  }
}
