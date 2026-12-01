import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { users } from "@/db/schema";
import { consumeVerificationToken } from "@/lib/auth";

const verifySchema = z.object({
  token: z.string().min(10, "Token verifikasi tidak valid"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Token verifikasi tidak valid." },
        { status: 400 }
      );
    }

    const result = await consumeVerificationToken(parsed.data.token, "email_verify");
    if (!result) {
      return NextResponse.json(
        { error: "Tautan verifikasi tidak valid atau sudah kedaluwarsa (15 menit)." },
        { status: 400 }
      );
    }

    const db = await ensureDbReady();
    await db
      .update(users)
      .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, result.userId));

    return NextResponse.json({
      success: true,
      message: "Email berhasil diverifikasi.",
    });
  } catch (err) {
    console.error("[POST /api/auth/verify-email]", err);
    return NextResponse.json(
      { error: "Gagal memverifikasi email." },
      { status: 500 }
    );
  }
}
