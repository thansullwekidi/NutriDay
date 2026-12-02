import crypto from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { sessions, users, verificationTokens } from "@/db/schema";

export const ACCESS_COOKIE = "nutriday_access";
export const REFRESH_COOKIE = "nutriday_refresh";
const BCRYPT_COST = 12;
const ACCESS_TTL_SEC = 15 * 60; // 15 minutes
const REFRESH_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes for email verify & password reset

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("JWT_SECRET environment variable is required in production.");
    }
    return new TextEncoder().encode("nutriday-dev-jwt-secret-local-only-32chars-min");
  }
  return new TextEncoder().encode(secret);
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export interface AccessTokenPayload {
  sub: string;
  sid?: string;
  email: string;
  role: "user" | "admin";
  fullName: string;
}

export async function signAccessToken(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({
    sid: payload.sid,
    email: payload.email,
    role: payload.role,
    fullName: payload.fullName,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(getJwtSecret());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return {
      sub: payload.sub,
      sid: typeof payload.sid === "string" ? payload.sid : undefined,
      email: payload.email,
      role: payload.role === "admin" ? "admin" : "user",
      fullName: typeof payload.fullName === "string" ? payload.fullName : "",
    };
  } catch {
    return null;
  }
}

export function getCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function createSessionAndSetCookies(user: {
  id: string;
  email: string;
  role: string;
  fullName: string;
}) {
  const db = await ensureDbReady();
  const rawRefresh = generateSecureToken();
  const refreshHash = hashToken(rawRefresh);
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SEC * 1000);

  let userAgent: string | null = null;
  let ipAddress: string | null = null;
  try {
    const hdrs = await headers();
    userAgent = hdrs.get("user-agent")?.slice(0, 500) ?? null;
    ipAddress =
      hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      hdrs.get("x-real-ip") ||
      "127.0.0.1";
  } catch {
    // Non-request context (unit tests)
  }

  const [createdSession] = await db
    .insert(sessions)
    .values({
      userId: user.id,
      refreshTokenHash: refreshHash,
      userAgent,
      ipAddress,
      expiresAt,
    })
    .returning({ id: sessions.id });

  const accessToken = await signAccessToken({
    sub: user.id,
    sid: createdSession.id,
    email: user.email,
    role: user.role === "admin" ? "admin" : "user",
    fullName: user.fullName,
  });

  const cookieStore = await cookies();
  cookieStore.set(ACCESS_COOKIE, accessToken, getCookieOptions(ACCESS_TTL_SEC));
  cookieStore.set(REFRESH_COOKIE, rawRefresh, getCookieOptions(REFRESH_TTL_SEC));

  return { accessToken, rawRefresh };
}

export async function clearAuthCookies() {
  const cookieStore = await cookies();
  cookieStore.set(ACCESS_COOKIE, "", getCookieOptions(0));
  cookieStore.set(REFRESH_COOKIE, "", getCookieOptions(0));
}

export async function revokeSessionByRawRefresh(rawRefresh: string | undefined) {
  if (!rawRefresh) return;
  const db = await ensureDbReady();
  const refreshHash = hashToken(rawRefresh);
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.refreshTokenHash, refreshHash), isNull(sessions.revokedAt)));
}

export async function revokeAllUserSessions(userId: string) {
  const db = await ensureDbReady();
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

export async function rotateRefreshToken() {
  const cookieStore = await cookies();
  const rawRefresh = cookieStore.get(REFRESH_COOKIE)?.value;
  if (!rawRefresh) return null;

  const db = await ensureDbReady();
  const refreshHash = hashToken(rawRefresh);
  const now = new Date();

  const [session] = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.refreshTokenHash, refreshHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now)
      )
    )
    .limit(1);

  if (!session) {
    await clearAuthCookies();
    return null;
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) {
    await clearAuthCookies();
    return null;
  }

  // Revoke old refresh token and issue a fresh rotated pair
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.id, session.id));

  await createSessionAndSetCookies(user);

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    role: user.role === "admin" ? ("admin" as const) : ("user" as const),
    emailVerifiedAt: user.emailVerifiedAt,
  };
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: "user" | "admin";
  emailVerifiedAt: Date | null;
}

export async function getAuthUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  const db = await ensureDbReady();

  if (accessToken) {
    const payload = await verifyAccessToken(accessToken);
    if (payload) {
      // Enforce immediate session revocation even before the 15-min access JWT expires
      let sessionActive = true;
      if (payload.sid) {
        const [activeSession] = await db
          .select({ id: sessions.id })
          .from(sessions)
          .where(
            and(
              eq(sessions.id, payload.sid),
              eq(sessions.userId, payload.sub),
              isNull(sessions.revokedAt),
              gt(sessions.expiresAt, new Date())
            )
          )
          .limit(1);
        sessionActive = Boolean(activeSession);
      }

      if (sessionActive) {
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.id, payload.sub))
          .limit(1);
        if (user) {
          return {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            avatarUrl: user.avatarUrl,
            role: user.role === "admin" ? "admin" : "user",
            emailVerifiedAt: user.emailVerifiedAt,
          };
        }
      }
    }
  }

  // Fallback: check valid refresh token session (read-only lookup for Server Components / API routes)
  const rawRefresh = cookieStore.get(REFRESH_COOKIE)?.value;
  if (!rawRefresh) return null;

  const refreshHash = hashToken(rawRefresh);
  const [session] = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.refreshTokenHash, refreshHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!session) return null;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    role: user.role === "admin" ? "admin" : "user",
    emailVerifiedAt: user.emailVerifiedAt,
  };
}

export async function createVerificationToken(
  userId: string,
  type: "email_verify" | "password_reset"
): Promise<{ rawToken: string; expiresAt: Date }> {
  const db = await ensureDbReady();
  const rawToken = generateSecureToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);

  await db.insert(verificationTokens).values({
    userId,
    tokenHash,
    type,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function consumeVerificationToken(
  rawToken: string,
  expectedType: "email_verify" | "password_reset"
): Promise<{ userId: string } | null> {
  const db = await ensureDbReady();
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  const [record] = await db
    .select()
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.tokenHash, tokenHash),
        eq(verificationTokens.type, expectedType),
        isNull(verificationTokens.usedAt),
        gt(verificationTokens.expiresAt, now)
      )
    )
    .limit(1);

  if (!record) return null;

  await db
    .update(verificationTokens)
    .set({ usedAt: new Date() })
    .where(eq(verificationTokens.id, record.id));

  return { userId: record.userId };
}

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}
