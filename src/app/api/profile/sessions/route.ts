import { NextResponse } from "next/server";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { sessions } from "@/db/schema";
import {
  createSessionAndSetCookies,
  getAuthUser,
  revokeAllUserSessions,
} from "@/lib/auth";

export async function GET() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  const db = await ensureDbReady();
  const activeSessions = await db
    .select({
      id: sessions.id,
      userAgent: sessions.userAgent,
      ipAddress: sessions.ipAddress,
      createdAt: sessions.createdAt,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .where(
      and(
        eq(sessions.userId, user.id),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date())
      )
    )
    .orderBy(desc(sessions.createdAt));

  return NextResponse.json({ sessions: activeSessions });
}

export async function DELETE() {
  const user = await getAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 });
  }

  await revokeAllUserSessions(user.id);
  await createSessionAndSetCookies(user);

  return NextResponse.json({
    success: true,
    message: "Semua sesi di perangkat lain telah dicabut.",
  });
}
