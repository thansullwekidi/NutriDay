import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import {
  createSessionAndSetCookies,
  createVerificationToken,
  hashPassword,
} from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { guestDataSchema, syncGuestDataToUser } from "@/lib/guest-sync";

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
    const db = await ensureDbReady();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "Alamat email ini sudah terdaftar. Silakan masuk atau gunakan email lain." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const [newUser] = await db
      .insert(users)
      .values({
        fullName,
        email,
        passwordHash,
        role: "user",
      })
      .returning();

    // Auto-sync guest data if provided (PRD 3.1)
    const syncResult = guestData
      ? await syncGuestDataToUser(newUser.id, guestData)
      : { syncedProfile: false, syncedPlan: false };

    // Create 15-min email verification token & dispatch email
    const { rawToken } = await createVerificationToken(newUser.id, "email_verify");
    const emailResult = await sendVerificationEmail(newUser.email, newUser.fullName, rawToken);

    // Issue HTTP-only session cookies
    await createSessionAndSetCookies(newUser);

    return NextResponse.json(
      {
        user: {
          id: newUser.id,
          email: newUser.email,
          fullName: newUser.fullName,
          role: newUser.role,
          emailVerifiedAt: newUser.emailVerifiedAt,
        },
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
