import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import {
  createVerificationToken,
  getClientIp,
  hashPassword,
} from "@/lib/auth";
import {
  isEmailProviderConfigured,
  sendVerificationEmail,
  validateEmailDomain,
} from "@/lib/email";
import { guestDataSchema, syncGuestDataToUser } from "@/lib/guest-sync";
import { checkRateLimit, recordRateLimitHit } from "@/lib/rate-limit";

const REGISTER_WINDOW_MS = 15 * 60 * 1000;
const REGISTER_MAX_PER_IP = 10;

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter").max(120),
  email: z.string().trim().email("Format email tidak valid").toLowerCase(),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter")
    .regex(/[A-Za-z]/, "Kata sandi harus mengandung huruf")
    .regex(/[0-9]/, "Kata sandi harus mengandung angka"),
  guestData: guestDataSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rateKey = `register:${ip}`;
    const limit = checkRateLimit(rateKey, REGISTER_MAX_PER_IP, REGISTER_WINDOW_MS);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan pendaftaran. Silakan coba beberapa menit lagi." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Data registrasi tidak valid",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { fullName, email, password, guestData } = parsed.data;

    // 1. Reject nonexistent / disposable email domains before creating an account
    const domainCheck = await validateEmailDomain(email);
    if (!domainCheck.valid) {
      return NextResponse.json(
        { error: domainCheck.reason || "Domain email tidak valid." },
        { status: 400 }
      );
    }

    // 2. In production, require a real email transport (Gmail SMTP / Resend) so fake emails cannot bypass verification
    if (process.env.NODE_ENV === "production" && !isEmailProviderConfigured()) {
      return NextResponse.json(
        {
          error:
            "Layanan verifikasi email belum diaktifkan di server. Silakan gunakan tombol 'Daftar dengan Google' untuk mendaftar dengan akun Gmail asli Anda.",
          code: "SMTP_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const db = await ensureDbReady();

    const existing = await db
      .select({ id: users.id, emailVerifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      if (!existing[0].emailVerifiedAt) {
        return NextResponse.json(
          {
            error:
              "Alamat email ini sudah terdaftar namun belum diverifikasi. Silakan cek inbox/spam email Anda atau kirim ulang tautan verifikasi.",
            code: "EMAIL_NOT_VERIFIED",
            email,
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain." },
        { status: 409 }
      );
    }

    recordRateLimitHit(rateKey, REGISTER_WINDOW_MS);

    const passwordHash = await hashPassword(password);
    const [newUser] = await db
      .insert(users)
      .values({
        fullName,
        email,
        passwordHash,
        role: "user",
        emailVerifiedAt: null,
      })
      .returning();

    // Auto-sync guest data if provided
    const syncResult = guestData
      ? await syncGuestDataToUser(newUser.id, guestData)
      : { syncedProfile: false, syncedPlan: false };

    // Create 15-min email verification token & dispatch real verification email
    const { rawToken } = await createVerificationToken(newUser.id, "email_verify");
    const emailResult = await sendVerificationEmail(newUser.email, newUser.fullName, rawToken);

    if (process.env.NODE_ENV === "production" && !emailResult.sent) {
      // Roll back unverified user so failed SMTP delivery does not leave a stuck account
      await db.delete(users).where(eq(users.id, newUser.id));
      return NextResponse.json(
        {
          error:
            "Gagal mengirim email verifikasi ke alamat tersebut. Pastikan alamat email aktif atau gunakan tombol Daftar dengan Google.",
        },
        { status: 502 }
      );
    }

    // IMPORTANT: Do NOT create session cookies until the user proves ownership by clicking the email link!
    return NextResponse.json(
      {
        requiresVerification: true,
        email: newUser.email,
        message:
          "Tautan verifikasi telah dikirim ke inbox email Anda. Buka inbox/spam dan klik tautan tersebut (berlaku 15 menit) untuk mengaktifkan akun.",
        synced: syncResult,
        verificationEmailSent: emailResult.sent,
        ...(emailResult.previewLink ? { devVerifyLink: emailResult.previewLink } : {}),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mendaftarkan akun." },
      { status: 500 }
    );
  }
}
