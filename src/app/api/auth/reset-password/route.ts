import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import {
  clearAuthCookies,
  consumeVerificationToken,
  hashPassword,
  revokeAllUserSessions,
} from "@/lib/auth";

const resetSchema = z.object({
  token: z.string().min(10, "Token tidak valid"),
  newPassword: z
    .string()
    .min(8, "Kata sandi baru minimal 8 karakter")
    .regex(/[A-Za-z]/, "Kata sandi harus mengandung huruf")
    .regex(/[0-9]/, "Kata sandi harus mengandung angka"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid." },
        { status: 400 }
      );
    }

    const result = await consumeVerificationToken(parsed.data.token, "password_reset");
    if (!result) {
      return NextResponse.json(
        { error: "Tautan reset kata sandi tidak valid, sudah digunakan, atau kedaluwarsa." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    const newHash = await hashPassword(parsed.data.newPassword);

    await db
      .update(users)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, result.userId));

    // Mandatory PRD 3.2: revoke ALL active sessions on password reset
    await revokeAllUserSessions(result.userId);
    await clearAuthCookies();

    return NextResponse.json({
      success: true,
      message: "Kata sandi berhasil diperbarui. Seluruh sesi aktif telah dicabut; silakan masuk kembali.",
    });
  } catch (err) {
    console.error("[POST /api/auth/reset-password]", err);
    return NextResponse.json(
      { error: "Gagal mengatur ulang kata sandi." },
      { status: 500 }
    );
  }
}
