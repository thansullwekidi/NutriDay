import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import {
  createSessionAndSetCookies,
  getClientIp,
  verifyPassword,
} from "@/lib/auth";
import {
  checkRateLimit,
  clearRateLimit,
  LOGIN_MAX_FAILS,
  LOGIN_WINDOW_MS,
  recordRateLimitHit,
} from "@/lib/rate-limit";
import { guestDataSchema, syncGuestDataToUser } from "@/lib/guest-sync";

const GENERIC_LOGIN_ERROR = "Email atau kata sandi tidak sesuai";

const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z.string().min(1, "Kata sandi wajib diisi"),
  guestData: guestDataSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 400 });
    }

    const { email, password, guestData } = parsed.data;
    const ip = getClientIp(req);
    const rateKey = `login:${ip}:${email}`;

    const limit = checkRateLimit(rateKey, LOGIN_MAX_FAILS, LOGIN_WINDOW_MS);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${Math.ceil(limit.retryAfterSeconds / 60)} menit.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    const db = await ensureDbReady();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !user.passwordHash) {
      recordRateLimitHit(rateKey, LOGIN_WINDOW_MS);
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      recordRateLimitHit(rateKey, LOGIN_WINDOW_MS);
      return NextResponse.json({ error: GENERIC_LOGIN_ERROR }, { status: 401 });
    }

    clearRateLimit(rateKey);

    // Enforce real email ownership: block login if email has not been verified yet
    if (!user.emailVerifiedAt) {
      return NextResponse.json(
        {
          error:
            "Email Anda belum diverifikasi. Silakan cek inbox/spam email Anda dan klik tautan verifikasi terlebih dahulu.",
          code: "EMAIL_NOT_VERIFIED",
          email: user.email,
        },
        { status: 403 }
      );
    }

    const syncResult = guestData
      ? await syncGuestDataToUser(user.id, guestData)
      : { syncedProfile: false, syncedPlan: false };

    await createSessionAndSetCookies(user);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        role: user.role,
        emailVerifiedAt: user.emailVerifiedAt,
      },
      synced: syncResult,
    });
  } catch (err) {
    console.error("[POST /api/auth/login]", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login." },
      { status: 500 }
    );
  }
}
