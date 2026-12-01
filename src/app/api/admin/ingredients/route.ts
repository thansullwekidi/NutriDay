import { NextResponse } from "next/server";
import { z } from "zod";
import { asc } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { ingredients } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";

const createIngredientSchema = z.object({
  name: z.string().trim().min(2).max(200),
  category: z.enum(["protein", "carb", "veggie", "fruit", "dairy", "seasoning"]),
  kcal100g: z.number().min(0).max(1000),
  protein100g: z.number().min(0).max(100),
  carbs100g: z.number().min(0).max(100),
  fat100g: z.number().min(0).max(100),
  fiber100g: z.number().min(0).max(100).default(0),
  stateType: z.enum(["raw", "cooked"]),
  allergenTags: z.array(z.string()).default([]),
  sourceRef: z.string().trim().min(1).max(64).default("TKPI"),
});

export async function GET() {
  const user = await getAuthUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const db = await ensureDbReady();
  const rows = await db.select().from(ingredients).orderBy(asc(ingredients.name));
  return NextResponse.json({
    ingredients: rows.map((r) => ({
      ...r,
      kcal100g: Number(r.kcal100g),
      protein100g: Number(r.protein100g),
      carbs100g: Number(r.carbs100g),
      fat100g: Number(r.fat100g),
      fiber100g: Number(r.fiber100g),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createIngredientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data bahan tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = await ensureDbReady();
    const [created] = await db
      .insert(ingredients)
      .values({
        name: d.name,
        category: d.category,
        kcal100g: d.kcal100g.toFixed(2),
        protein100g: d.protein100g.toFixed(2),
        carbs100g: d.carbs100g.toFixed(2),
        fat100g: d.fat100g.toFixed(2),
        fiber100g: d.fiber100g.toFixed(2),
        stateType: d.stateType,
        allergenTags: d.allergenTags,
        sourceRef: d.sourceRef,
      })
      .returning();

    return NextResponse.json({ ingredient: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/ingredients]", err);
    return NextResponse.json(
      { error: "Gagal menambahkan bahan (pastikan nama belum terdaftar)." },
      { status: 400 }
    );
  }
}
