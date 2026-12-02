import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq, isNull, and } from "drizzle-orm";
import { ensureDbReady, closeDb } from "@/db";
import { runSeed } from "@/db/seed";
import {
  dailyPlanItems,
  dailyPlans,
  meals,
  sessions,
  userProfiles,
  users,
  verificationTokens,
} from "@/db/schema";
import {
  consumeVerificationToken,
  createVerificationToken,
  hashPassword,
  hashToken,
  revokeAllUserSessions,
  verifyPassword,
} from "@/lib/auth";
import { validateEmailDomain } from "@/lib/email";
import {
  checkRateLimit,
  FORGOT_PW_MAX_REQUESTS,
  FORGOT_PW_WINDOW_MS,
  LOGIN_MAX_FAILS,
  LOGIN_WINDOW_MS,
  recordRateLimitHit,
  resetAllRateLimits,
} from "@/lib/rate-limit";
import { syncGuestDataToUser } from "@/lib/guest-sync";

describe("NutriDay Auth Security & Guest-to-Account Auto-Sync (PRD 3.1 & 3.2)", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = "pglite://memory";
    const db = await ensureDbReady();
    await runSeed(db);
  });

  afterAll(async () => {
    await closeDb();
  });

  it("hashes passwords with bcrypt cost >= 12 and verifies accurately", async () => {
    const hash = await hashPassword("SehatAman2026");
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(await verifyPassword("SehatAman2026", hash)).toBe(true);
    expect(await verifyPassword("SalahPassword1", hash)).toBe(false);
  });

  it("enforces rate limits: 5 login fails / 15m and 3 forgot-password / 1h", () => {
    resetAllRateLimits();
    const loginKey = "login:127.0.0.1:test@nutriday.id";
    for (let i = 0; i < LOGIN_MAX_FAILS; i++) {
      expect(checkRateLimit(loginKey, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS).allowed).toBe(true);
      recordRateLimitHit(loginKey, LOGIN_WINDOW_MS);
    }
    const blocked = checkRateLimit(loginKey, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const forgotKey = "forgot:127.0.0.1:test@nutriday.id";
    for (let i = 0; i < FORGOT_PW_MAX_REQUESTS; i++) {
      expect(
        checkRateLimit(forgotKey, FORGOT_PW_MAX_REQUESTS, FORGOT_PW_WINDOW_MS).allowed
      ).toBe(true);
      recordRateLimitHit(forgotKey, FORGOT_PW_WINDOW_MS);
    }
    expect(
      checkRateLimit(forgotKey, FORGOT_PW_MAX_REQUESTS, FORGOT_PW_WINDOW_MS).allowed
    ).toBe(false);
  });

  it("enforces single-use and 15-min expiration on verification & password reset tokens", async () => {
    const db = await ensureDbReady();
    const [user] = await db
      .insert(users)
      .values({
        email: "token-qa@nutriday.id",
        passwordHash: await hashPassword("TokenTest123"),
        fullName: "Token QA",
        role: "user",
      })
      .returning();

    const { rawToken } = await createVerificationToken(user.id, "password_reset");

    // First consumption succeeds
    const first = await consumeVerificationToken(rawToken, "password_reset");
    expect(first?.userId).toBe(user.id);

    // Second consumption of the same single-use token MUST fail
    const second = await consumeVerificationToken(rawToken, "password_reset");
    expect(second).toBeNull();

    // Expired token MUST fail
    const expiredRaw = "expired-token-qa-value-00000000000000000000";
    await db.insert(verificationTokens).values({
      userId: user.id,
      tokenHash: hashToken(expiredRaw),
      type: "email_verify",
      expiresAt: new Date(Date.now() - 60_000),
    });
    expect(await consumeVerificationToken(expiredRaw, "email_verify")).toBeNull();
  });

  it("revokes all active sessions when password is reset", async () => {
    const db = await ensureDbReady();
    const [user] = await db
      .insert(users)
      .values({
        email: "session-qa@nutriday.id",
        passwordHash: await hashPassword("SessionTest123"),
        fullName: "Session QA",
        role: "user",
      })
      .returning();

    await db.insert(sessions).values([
      {
        userId: user.id,
        refreshTokenHash: hashToken("refresh-a"),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
      {
        userId: user.id,
        refreshTokenHash: hashToken("refresh-b"),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    ]);

    await revokeAllUserSessions(user.id);

    const active = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, user.id), isNull(sessions.revokedAt)));
    expect(active.length).toBe(0);
  });

  it("migrates Guest localStorage profile & daily plan seamlessly on account creation", async () => {
    const db = await ensureDbReady();
    const [user] = await db
      .insert(users)
      .values({
        email: "guest-sync@nutriday.id",
        passwordHash: await hashPassword("GuestSync123"),
        fullName: "Guest Sync User",
        role: "user",
      })
      .returning();

    const mealList = await db.select().from(meals).limit(3);
    expect(mealList.length).toBe(3);

    const syncRes = await syncGuestDataToUser(user.id, {
      profile: {
        gender: "female",
        age: 29,
        weightKg: 54,
        heightCm: 160,
        activityLevel: "light",
        dietMode: "cutting",
        includeSnack: false,
        allergens: ["halal", "nut_free"],
      },
      plan: {
        planDate: "2026-12-02",
        dietMode: "cutting",
        targetKcal: 1350,
        targetProteinG: 108,
        waterMlConsumed: 1500,
        items: [
          {
            mealId: mealList[0].id,
            slotType: "breakfast",
            carbScale: 1.0,
            proteinScale: 1.25,
            isLocked: true,
            isConsumed: false,
          },
          {
            mealId: mealList[1].id,
            slotType: "lunch",
            carbScale: 0.75,
            proteinScale: 1.5,
            isLocked: false,
            isConsumed: false,
          },
        ],
      },
    });

    expect(syncRes.syncedProfile).toBe(true);
    expect(syncRes.syncedPlan).toBe(true);

    const [savedProfile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id));
    expect(savedProfile).toBeTruthy();
    expect(savedProfile.allergens).toEqual(["halal", "nut_free"]);
    // Cutting safety floor verified on DB write too
    expect(savedProfile.targetKcal).toBeGreaterThanOrEqual(1200);

    const [savedPlan] = await db
      .select()
      .from(dailyPlans)
      .where(eq(dailyPlans.userId, user.id));
    expect(savedPlan.waterMlConsumed).toBe(1500);

    const savedItems = await db
      .select()
      .from(dailyPlanItems)
      .where(eq(dailyPlanItems.dailyPlanId, savedPlan.id));
    expect(savedItems.length).toBe(2);
    expect(Number(savedItems[0].proteinScale)).toBeCloseTo(1.25, 2);
  });

  it("rejects disposable and malformed email domains", async () => {
    const disposable = await validateEmailDomain("fakeuser@mailinator.com");
    expect(disposable.valid).toBe(false);

    const malformed = await validateEmailDomain("not-an-email");
    expect(malformed.valid).toBe(false);

    const validGmail = await validateEmailDomain("realuser@gmail.com");
    expect(validGmail.valid).toBe(true);
  });
});
