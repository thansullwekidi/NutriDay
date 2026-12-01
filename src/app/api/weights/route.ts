import { NextResponse } from "next/server";
import { z } from "zod";
import { and, asc, eq, gte } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { dailyPlans, userProfiles, weightLogs } from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import {
  calculateNutritionTargets,
  type ActivityLevel,
  type DietMode,
  type Gender,
} from "@/lib/nutrition";

const logWeightSchema = z.object({
  weightKg: z.number().min(30, "Berat minimal 30 kg").max(250, "Berat maksimal 250 kg"),
  logDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  note: z.string().trim().max(200).optional(),
});

function localIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / (24 * 60 * 60 * 1000));
}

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

  const logs = await db
    .select()
    .from(weightLogs)
    .where(eq(weightLogs.userId, user.id))
    .orderBy(asc(weightLogs.logDate));

  if (!profile) {
    return NextResponse.json({
      logs: [],
      summary: null,
    });
  }

  const currentWeightKg = Number(profile.weightKg);
  const initialWeightKg = profile.initialWeightKg
    ? Number(profile.initialWeightKg)
    : logs.length > 0
    ? Number(logs[0].weightKg)
    : currentWeightKg;
  const targetWeightKg = profile.targetWeightKg
    ? Number(profile.targetWeightKg)
    : currentWeightKg;
  const dietMode = profile.dietMode as DietMode;

  const totalChangeKg = Math.round((currentWeightKg - initialWeightKg) * 10) / 10;
  const remainingKg = Math.round((targetWeightKg - currentWeightKg) * 10) / 10;

  let progressPct = 0;
  if (dietMode === "cutting" || dietMode === "bulking") {
    const totalGoalDistance = Math.abs(targetWeightKg - initialWeightKg);
    if (totalGoalDistance > 0.01) {
      const achieved =
        dietMode === "cutting"
          ? initialWeightKg - currentWeightKg
          : currentWeightKg - initialWeightKg;
      progressPct = Math.min(100, Math.max(0, Math.round((achieved / totalGoalDistance) * 100)));
    } else {
      progressPct = 100;
    }
  } else {
    // Healthy maintenance: 100% if staying within ±1.5kg of initial weight
    progressPct = Math.abs(totalChangeKg) <= 1.5 ? 100 : 75;
  }

  const today = localIsoDate();
  const lastLogDate = logs.length > 0 ? logs[logs.length - 1].logDate : null;
  const nextWeighInDate = lastLogDate ? addDaysIso(lastLogDate, 7) : today;
  const daysSinceLast = lastLogDate ? diffDaysIso(lastLogDate, today) : 7;
  const isWeighInDue = !lastLogDate || daysSinceLast >= 7;
  const daysUntilNextWeighIn = isWeighInDue ? 0 : Math.max(0, 7 - daysSinceLast);

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      logDate: l.logDate,
      weightKg: Number(l.weightKg),
      note: l.note,
    })),
    summary: {
      dietMode,
      initialWeightKg,
      currentWeightKg,
      targetWeightKg,
      totalChangeKg,
      remainingKg,
      progressPct,
      lastLogDate,
      nextWeighInDate,
      isWeighInDue,
      daysUntilNextWeighIn,
    },
  });
}

export async function POST(req: Request) {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = logWeightSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Berat badan tidak valid." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    if (!profile) {
      return NextResponse.json(
        { error: "Lengkapi profil nutrisi terlebih dahulu." },
        { status: 400 }
      );
    }

    const logDate = parsed.data.logDate || localIsoDate();
    const newWeight = parsed.data.weightKg;

    // Preserve starting weight if not yet recorded
    const initialWeightKg = profile.initialWeightKg
      ? Number(profile.initialWeightKg)
      : Number(profile.weightKg);

    // Upsert weekly weigh-in log for that date
    const [savedLog] = await db
      .insert(weightLogs)
      .values({
        userId: user.id,
        logDate,
        weightKg: newWeight.toFixed(2),
        note: parsed.data.note || null,
      })
      .onConflictDoUpdate({
        target: [weightLogs.userId, weightLogs.logDate],
        set: {
          weightKg: newWeight.toFixed(2),
          note: parsed.data.note || null,
        },
      })
      .returning();

    // Recalculate daily targets automatically from the newly weighed body weight
    const targetWeight = profile.targetWeightKg
      ? Number(profile.targetWeightKg)
      : newWeight;
    const calc = calculateNutritionTargets({
      gender: profile.gender as Gender,
      age: profile.age,
      weightKg: newWeight,
      targetWeightKg: profile.dietMode === "healthy" ? newWeight : targetWeight,
      heightCm: Number(profile.heightCm),
      activityLevel: profile.activityLevel as ActivityLevel,
      dietMode: profile.dietMode as DietMode,
      calorieDelta: profile.calorieDelta ?? 400,
      durationWeeks: profile.durationWeeks ?? 4,
      includeSnack: profile.includeSnack,
    });

    await db
      .update(userProfiles)
      .set({
        initialWeightKg: initialWeightKg.toFixed(2),
        weightKg: newWeight.toFixed(2),
        targetWeightKg: calc.targetWeightKg.toFixed(2),
        durationWeeks: calc.estimatedWeeks,
        targetKcal: calc.targetKcal,
        targetProteinG: calc.targetProteinG,
        targetCarbsG: calc.targetCarbsG,
        targetFatG: calc.targetFatG,
        updatedAt: new Date(),
      })
      .where(eq(userProfiles.userId, user.id));

    // Sync today's/upcoming daily_plans targets automatically
    const yesterdayUtc = new Date(Date.now() - 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    await db
      .update(dailyPlans)
      .set({
        targetKcal: calc.targetKcal,
        targetProteinG: calc.targetProteinG,
      })
      .where(and(eq(dailyPlans.userId, user.id), gte(dailyPlans.planDate, yesterdayUtc)));

    return NextResponse.json(
      {
        log: {
          id: savedLog.id,
          logDate: savedLog.logDate,
          weightKg: Number(savedLog.weightKg),
          note: savedLog.note,
        },
        calculation: calc,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/weights]", err);
    return NextResponse.json(
      { error: "Gagal mencatat berat badan." },
      { status: 500 }
    );
  }
}
