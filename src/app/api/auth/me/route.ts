import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { userProfiles } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ user: null, profile: null });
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
