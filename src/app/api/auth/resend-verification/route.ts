import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import { createVerificationToken, getClientIp } from "@/lib/auth";
import { isEmailProviderConfigured, sendVerificationEmail } from "@/lib/email";
import { checkRateLimit, recordRateLimitHit } from "@/lib/rate-limit";

const RESEND_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_MAX = 3;

const resendSchema = z.object({
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid." },
        { status: 400 }
      );
    }

    const { email } = parsed.data;
    const ip = getClientIp(req);
    const rateKey = `resend-verify:${ip}:${email}`;

    const limit = checkRateLimit(rateKey, RESEND_MAX, RESEND_WINDOW_MS);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan kirim ulang. Coba lagi dalam ${Math.ceil(limit.retryAfterSeconds / 60)} menit.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) },
        }
      );
    }

    if (process.env.NODE_ENV === "production" && !isEmailProviderConfigured()) {
      return NextResponse.json(
        {
          error:
            "Layanan verifikasi email belum diaktifkan di server. Silakan gunakan tombol Masuk/Daftar dengan Google.",
        },
        { status: 503 }
      );
    }

    recordRateLimitHit(rateKey, RESEND_WINDOW_MS);

    const db = await ensureDbReady();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let devVerifyLink: string | undefined;

    if (user && !user.emailVerifiedAt) {
      const { rawToken } = await createVerificationToken(user.id, "email_verify");
      const sent = await sendVerificationEmail(user.email, user.fullName, rawToken);
      if (process.env.NODE_ENV === "production" && !sent.sent) {
        return NextResponse.json(
          { error: "Gagal mengirim ulang email verifikasi. Coba lagi sebentar lagi." },
          { status: 502 }
        );
      }
      devVerifyLink = sent.previewLink;
    }

    return NextResponse.json({
      success: true,
      message:
        "Jika email terdaftar dan belum terverifikasi, tautan verifikasi baru telah dikirim ke inbox Anda (cek juga folder Spam).",
      ...(devVerifyLink ? { devVerifyLink } : {}),
    });
  } catch (err) {
    console.error("[POST /api/auth/resend-verification]", err);
    return NextResponse.json(
      { error: "Gagal memproses pengiriman ulang verifikasi." },
      { status: 500 }
    );
  }
}
