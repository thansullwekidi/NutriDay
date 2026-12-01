import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import { createVerificationToken, getClientIp } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";
import {
  checkRateLimit,
  FORGOT_PW_MAX_REQUESTS,
  FORGOT_PW_WINDOW_MS,
  recordRateLimitHit,
} from "@/lib/rate-limit";

const forgotSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Format email tidak valid." }, { status: 400 });
    }

    const { email } = parsed.data;
    const ip = getClientIp(req);
    const rateKey = `forgot:${ip}:${email}`;

    const limit = checkRateLimit(rateKey, FORGOT_PW_MAX_REQUESTS, FORGOT_PW_WINDOW_MS);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: "Batas permintaan reset kata sandi (maks. 3x per jam) tercapai. Silakan coba lagi nanti.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    recordRateLimitHit(rateKey, FORGOT_PW_WINDOW_MS);

    const db = await ensureDbReady();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let devResetLink: string | undefined;
    if (user) {
      const { rawToken } = await createVerificationToken(user.id, "password_reset");
      const sent = await sendPasswordResetEmail(user.email, user.fullName, rawToken);
      devResetLink = sent.previewLink;
    }

    // Always return generic response to prevent email enumeration
    return NextResponse.json({
      success: true,
      message:
        "Jika email terdaftar, tautan reset kata sandi telah dikirim (berlaku 15 menit).",
      ...(devResetLink ? { devResetLink } : {}),
    });
  } catch (err) {
    console.error("[POST /api/auth/forgot-password]", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses permintaan." },
      { status: 500 }
    );
  }
}
