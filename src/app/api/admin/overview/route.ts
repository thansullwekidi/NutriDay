import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import {
  dailyPlanItems,
  dailyPlans,
  ingredients,
  meals,
  oauthAccounts,
  sessions,
  userProfiles,
  users,
  verificationTokens,
  weightLogs,
} from "@/db/schema";
import { getAuthUser } from "@/lib/auth";
import { isEmailProviderConfigured } from "@/lib/email";

export async function GET() {
  const admin = await getAuthUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  try {
    const startMs = Date.now();
    const db = await ensureDbReady();

    const [
      allUsers,
      allProfiles,
      allOauth,
      recentSessions,
      recentTokens,
      recentPlansRaw,
      allPlanItems,
      recentWeightsRaw,
      allMealsRaw,
      allIngredientsRaw,
    ] = await Promise.all([
      db
        .select({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          avatarUrl: users.avatarUrl,
          role: users.role,
          emailVerifiedAt: users.emailVerifiedAt,
          hasPassword: users.passwordHash,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt)),
      db.select().from(userProfiles),
      db
        .select({
          userId: oauthAccounts.userId,
          provider: oauthAccounts.provider,
        })
        .from(oauthAccounts),
      db
        .select({
          id: sessions.id,
          userId: sessions.userId,
          userAgent: sessions.userAgent,
          ipAddress: sessions.ipAddress,
          expiresAt: sessions.expiresAt,
          revokedAt: sessions.revokedAt,
          createdAt: sessions.createdAt,
        })
        .from(sessions)
        .orderBy(desc(sessions.createdAt))
        .limit(80),
      db
        .select({
          id: verificationTokens.id,
          userId: verificationTokens.userId,
          type: verificationTokens.type,
          expiresAt: verificationTokens.expiresAt,
          usedAt: verificationTokens.usedAt,
        })
        .from(verificationTokens)
        .orderBy(desc(verificationTokens.expiresAt))
        .limit(50),
      db
        .select()
        .from(dailyPlans)
        .orderBy(desc(dailyPlans.planDate))
        .limit(60),
      db
        .select({
          dailyPlanId: dailyPlanItems.dailyPlanId,
          isConsumed: dailyPlanItems.isConsumed,
        })
        .from(dailyPlanItems),
      db
        .select()
        .from(weightLogs)
        .orderBy(desc(weightLogs.logDate), desc(weightLogs.createdAt))
        .limit(50),
      db
        .select({
          id: meals.id,
          isPublished: meals.isPublished,
        })
        .from(meals),
      db.select({ id: ingredients.id }).from(ingredients),
    ]);

    const dbLatencyMs = Date.now() - startMs;
    const now = new Date();

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const profileMap = new Map(allProfiles.map((p) => [p.userId, p]));

    const oauthByUser = new Map<string, Set<string>>();
    for (const oa of allOauth) {
      const set = oauthByUser.get(oa.userId) ?? new Set<string>();
      set.add(oa.provider);
      oauthByUser.set(oa.userId, set);
    }

    const activeSessionsByUser = new Map<string, number>();
    let totalActiveSessions = 0;
    for (const s of recentSessions) {
      const isActive = !s.revokedAt && new Date(s.expiresAt) > now;
      if (isActive) {
        totalActiveSessions++;
        activeSessionsByUser.set(s.userId, (activeSessionsByUser.get(s.userId) ?? 0) + 1);
      }
    }

    const planCountByUser = new Map<string, number>();
    for (const p of recentPlansRaw) {
      planCountByUser.set(p.userId, (planCountByUser.get(p.userId) ?? 0) + 1);
    }

    const itemStatsByPlan = new Map<string, { total: number; consumed: number }>();
    for (const item of allPlanItems) {
      const curr = itemStatsByPlan.get(item.dailyPlanId) ?? { total: 0, consumed: 0 };
      curr.total++;
      if (item.isConsumed) curr.consumed++;
      itemStatsByPlan.set(item.dailyPlanId, curr);
    }

    const dietDistribution = { bulking: 0, cutting: 0, healthy: 0 };
    for (const p of allProfiles) {
      if (p.dietMode === "bulking") dietDistribution.bulking++;
      else if (p.dietMode === "cutting") dietDistribution.cutting++;
      else dietDistribution.healthy++;
    }

    const enrichedUsers = allUsers.map((u) => {
      const prof = profileMap.get(u.id);
      const providers = oauthByUser.get(u.id);
      const hasGoogle = Boolean(providers?.has("google"));
      const hasPass = Boolean(u.hasPassword);
      const authMethod =
        hasGoogle && hasPass ? "Google + Email" : hasGoogle ? "Google" : "Email";

      return {
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        avatarUrl: u.avatarUrl,
        role: u.role as "user" | "admin",
        emailVerifiedAt: u.emailVerifiedAt,
        authMethod,
        createdAt: u.createdAt,
        isCurrentAdmin: u.id === admin.id,
        activeSessions: activeSessionsByUser.get(u.id) ?? 0,
        planCount: planCountByUser.get(u.id) ?? 0,
        profile: prof
          ? {
              dietMode: prof.dietMode,
              targetKcal: prof.targetKcal,
              weightKg: Number(prof.weightKg),
              targetWeightKg: prof.targetWeightKg ? Number(prof.targetWeightKg) : Number(prof.weightKg),
              allergens: prof.allergens ?? [],
            }
          : null,
      };
    });

    const formattedSessions = recentSessions.map((s) => {
      const u = userMap.get(s.userId);
      const isExpired = new Date(s.expiresAt) <= now;
      const status = s.revokedAt ? "revoked" : isExpired ? "expired" : "active";
      return {
        id: s.id,
        userId: s.userId,
        userEmail: u?.email ?? "Pengguna dihapus",
        userName: u?.fullName ?? "-",
        ipAddress: s.ipAddress ?? "-",
        userAgent: s.userAgent ?? "-",
        status,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        revokedAt: s.revokedAt,
      };
    });

    const formattedEmailLogs = recentTokens.map((t) => {
      const u = userMap.get(t.userId);
      const isExpired = new Date(t.expiresAt) <= now;
      const status = t.usedAt ? "used" : isExpired ? "expired" : "pending";
      const sentAt = new Date(new Date(t.expiresAt).getTime() - 15 * 60 * 1000);
      return {
        id: t.id,
        type: t.type as "email_verify" | "password_reset",
        userEmail: u?.email ?? "Pengguna dihapus",
        userName: u?.fullName ?? "-",
        status,
        createdAt: sentAt,
        usedAt: t.usedAt,
        expiresAt: t.expiresAt,
      };
    });

    const formattedPlans = recentPlansRaw.map((p) => {
      const u = userMap.get(p.userId);
      const stats = itemStatsByPlan.get(p.id) ?? { total: 0, consumed: 0 };
      return {
        id: p.id,
        planDate: p.planDate,
        userEmail: u?.email ?? "-",
        userName: u?.fullName ?? "-",
        dietMode: p.dietMode,
        targetKcal: p.targetKcal,
        waterMlConsumed: p.waterMlConsumed,
        totalItems: stats.total,
        consumedItems: stats.consumed,
      };
    });

    const formattedWeights = recentWeightsRaw.map((w) => {
      const u = userMap.get(w.userId);
      return {
        id: w.id,
        logDate: w.logDate,
        userEmail: u?.email ?? "-",
        userName: u?.fullName ?? "-",
        weightKg: Number(w.weightKg),
        note: w.note,
      };
    });

    const publishedMeals = allMealsRaw.filter((m) => m.isPublished).length;
    const customMeals = allMealsRaw.length - publishedMeals;

    return NextResponse.json({
      kpis: {
        totalUsers: allUsers.length,
        verifiedUsers: allUsers.filter((u) => Boolean(u.emailVerifiedAt)).length,
        unverifiedUsers: allUsers.filter((u) => !u.emailVerifiedAt).length,
        googleUsers: oauthByUser.size,
        activeSessions: totalActiveSessions,
        totalPlans: recentPlansRaw.length,
        totalWeightLogs: recentWeightsRaw.length,
        publishedMeals,
        customMeals,
        totalIngredients: allIngredientsRaw.length,
        dietDistribution,
      },
      systemHealth: {
        dbOnline: true,
        dbLatencyMs,
        googleOAuthEnabled: Boolean(
          process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ),
        emailProviderEnabled: isEmailProviderConfigured(),
        smtpSender: process.env.GMAIL_SMTP_USER || (process.env.RESEND_API_KEY ? "Resend API" : null),
        jwtConfigured: Boolean(process.env.JWT_SECRET),
        appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "development",
      },
      users: enrichedUsers,
      sessions: formattedSessions,
      emailLogs: formattedEmailLogs,
      recentPlans: formattedPlans,
      recentWeights: formattedWeights,
    });
  } catch (err) {
    console.error("[GET /api/admin/overview]", err);
    return NextResponse.json(
      { error: "Gagal memuat data pusat kontrol admin." },
      { status: 500 }
    );
  }
}
