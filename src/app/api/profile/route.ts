import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq, gte } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlans, userProfiles, users } from "@/db/schema";
import { clearAuthCookies, getAuthUser } from "@/lib/auth";
import { calculateNutritionTargets } from "@/lib/nutrition";

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  gender: z.enum(["male", "female"]),
  age: z.number().int().min(13).max(100),
  weightKg: z.number().min(30).max(250),
  targetWeightKg: z.number().min(30).max(250).nullable().optional(),
  heightCm: z.number().min(120).max(230),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active"]),
  dietMode: z.enum(["bulking", "cutting", "healthy"]),
  calorieDelta: z.number().int().min(300).max(500).optional().default(400),
  durationWeeks: z.number().int().min(1).max(156).nullable().optional(),
  includeSnack: z.boolean().default(false),
  allergens: z.array(z.string()).default([]),
});

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const db = await ensureDbReady();
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, user.id))
    .limit(1);

  return NextResponse.json({
    user,
    profile: profile
      ? {
          gender: profile.gender,
          age: profile.age,
          weightKg: Number(profile.weightKg),
          targetWeightKg: profile.targetWeightKg
            ? Number(profile.targetWeightKg)
            : Number(profile.weightKg),
          heightCm: Number(profile.heightCm),
          activityLevel: profile.activityLevel,
          dietMode: profile.dietMode,
          calorieDelta: profile.calorieDelta ?? 400,
          durationWeeks: profile.durationWeeks ?? 4,
          targetKcal: profile.targetKcal,
          targetProteinG: profile.targetProteinG,
          targetCarbsG: profile.targetCarbsG,
          targetFatG: profile.targetFatG,
          includeSnack: profile.includeSnack,
          allergens: profile.allergens ?? [],
          updatedAt: profile.updatedAt,
        }
      : null,
  });
}

export async function PUT(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data profil tidak valid." },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Strict coherence check between current weight, target weight, and diet mode
    if (
      data.dietMode === "cutting" &&
      typeof data.targetWeightKg === "number" &&
      data.targetWeightKg > data.weightKg
    ) {
      return NextResponse.json(
        {
          error: `Untuk mode Cutting (turun berat), Target Berat (${data.targetWeightKg} kg) tidak boleh lebih besar dari Berat Sekarang (${data.weightKg} kg).`,
        },
        { status: 400 }
      );
    }
    if (
      data.dietMode === "bulking" &&
      typeof data.targetWeightKg === "number" &&
      data.targetWeightKg < data.weightKg
    ) {
      return NextResponse.json(
        {
          error: `Untuk mode Bulking (naik berat), Target Berat (${data.targetWeightKg} kg) tidak boleh lebih kecil dari Berat Sekarang (${data.weightKg} kg).`,
        },
        { status: 400 }
      );
    }

    const calc = calculateNutritionTargets({
      gender: data.gender,
      age: data.age,
      weightKg: data.weightKg,
      targetWeightKg: data.targetWeightKg,
      heightCm: data.heightCm,
      activityLevel: data.activityLevel,
      dietMode: data.dietMode,
      calorieDelta: data.calorieDelta,
      durationWeeks: data.durationWeeks,
      includeSnack: data.includeSnack,
    });

    const db = await ensureDbReady();
    if (data.fullName) {
      await db
        .update(users)
        .set({ fullName: data.fullName, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    const [existingProfile] = await db
      .select({ initialWeightKg: userProfiles.initialWeightKg })
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    const preservedInitialWeight = existingProfile?.initialWeightKg
      ? existingProfile.initialWeightKg
      : data.weightKg.toFixed(2);

    await db
      .insert(userProfiles)
      .values({
        userId: user.id,
        gender: data.gender,
        age: data.age,
        weightKg: data.weightKg.toFixed(2),
        initialWeightKg: preservedInitialWeight,
        targetWeightKg: calc.targetWeightKg.toFixed(2),
        heightCm: data.heightCm.toFixed(2),
        activityLevel: data.activityLevel,
        dietMode: data.dietMode,
        calorieDelta: data.calorieDelta,
        durationWeeks: calc.estimatedWeeks,
        targetKcal: calc.targetKcal,
        targetProteinG: calc.targetProteinG,
        targetCarbsG: calc.targetCarbsG,
        targetFatG: calc.targetFatG,
        includeSnack: data.includeSnack,
        allergens: data.allergens,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          gender: data.gender,
          age: data.age,
          weightKg: data.weightKg.toFixed(2),
          initialWeightKg: preservedInitialWeight,
          targetWeightKg: calc.targetWeightKg.toFixed(2),
          heightCm: data.heightCm.toFixed(2),
          activityLevel: data.activityLevel,
          dietMode: data.dietMode,
          calorieDelta: data.calorieDelta,
          durationWeeks: calc.estimatedWeeks,
          targetKcal: calc.targetKcal,
          targetProteinG: calc.targetProteinG,
          targetCarbsG: calc.targetCarbsG,
          targetFatG: calc.targetFatG,
          includeSnack: data.includeSnack,
          allergens: data.allergens,
          updatedAt: new Date(),
        },
      });

    // Sync today's & any upcoming plan target (covers UTC vs local WIB timezone offset)
    const yesterdayUtc = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    await db
      .update(dailyPlans)
      .set({
        dietMode: data.dietMode,
        targetKcal: calc.targetKcal,
        targetProteinG: calc.targetProteinG,
      })
      .where(and(eq(dailyPlans.userId, user.id), gte(dailyPlans.planDate, yesterdayUtc)));

    return NextResponse.json({
      profile: {
        gender: data.gender,
        age: data.age,
        weightKg: data.weightKg,
        targetWeightKg: calc.targetWeightKg,
        heightCm: data.heightCm,
        activityLevel: data.activityLevel,
        dietMode: data.dietMode,
        calorieDelta: data.calorieDelta,
        durationWeeks: calc.estimatedWeeks,
        targetKcal: calc.targetKcal,
        targetProteinG: calc.targetProteinG,
        targetCarbsG: calc.targetCarbsG,
        targetFatG: calc.targetFatG,
        includeSnack: data.includeSnack,
        allergens: data.allergens,
      },
      calculation: calc,
    });
  } catch (err) {
    console.error("[PUT /api/profile]", err);
    return NextResponse.json(
      { error: "Gagal memperbarui profil nutrisi." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const db = await ensureDbReady();
  await db.delete(users).where(eq(users.id, user.id));
  await clearAuthCookies();

  return NextResponse.json({ success: true });
}
