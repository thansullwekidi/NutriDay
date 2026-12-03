import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { ensureDbReady } from "@/db";
import { oauthAccounts, users } from "@/db/schema";
import { createSessionAndSetCookies, getCookieOptions } from "@/lib/auth";

export async function GET(req: Request) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("nutriday_oauth_state")?.value;
  const nextPath = cookieStore.get("nutriday_oauth_next")?.value || "/planner";

  cookieStore.set("nutriday_oauth_state", "", getCookieOptions(0));
  cookieStore.set("nutriday_oauth_next", "", getCookieOptions(0));

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/login?oauthError=invalid_state", appUrl));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?oauthError=not_configured", appUrl));
  }

  try {
    const redirectUri = `${appUrl}/api/auth/oauth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/login?oauthError=token_exchange", appUrl));
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL("/login?oauthError=no_token", appUrl));
    }

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      return NextResponse.redirect(new URL("/login?oauthError=profile_fetch", appUrl));
    }

    const googleUser = (await profileRes.json()) as {
      sub: string;
      email: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    const email = googleUser.email.toLowerCase();
    const db = await ensureDbReady();

    // 1. Check existing linked oauth_accounts
    const [existingLink] = await db
      .select()
      .from(oauthAccounts)
      .where(
        and(
          eq(oauthAccounts.provider, "google"),
          eq(oauthAccounts.providerAccountId, googleUser.sub)
        )
      )
      .limit(1);

    let targetUser;

    if (existingLink) {
      const [u] = await db
        .select()
        .from(users)
        .where(eq(users.id, existingLink.userId))
        .limit(1);
      targetUser = u;
    } else {
      // 2. Account linking check: match verified email account (PRD 3.2)
      const [existingEmailUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existingEmailUser) {
        if (!existingEmailUser.emailVerifiedAt) {
          return NextResponse.redirect(
            new URL("/login?oauthError=email_unverified_conflict", appUrl)
          );
        }
        await db.insert(oauthAccounts).values({
          userId: existingEmailUser.id,
          provider: "google",
          providerAccountId: googleUser.sub,
        });
        targetUser = existingEmailUser;
      } else {
        const [created] = await db
          .insert(users)
          .values({
            email,
            passwordHash: null,
            fullName: googleUser.name || email.split("@")[0],
            avatarUrl: googleUser.picture || null,
            role: "user",
            emailVerifiedAt: googleUser.email_verified ? new Date() : null,
          })
          .returning();

        await db.insert(oauthAccounts).values({
          userId: created.id,
          provider: "google",
          providerAccountId: googleUser.sub,
        });
        targetUser = created;
      }
    }

    if (!targetUser) {
      return NextResponse.redirect(new URL("/login?oauthError=user_failed", appUrl));
    }

    // Always sync latest Google profile photo for new, linked, and returning Google users
    const googlePicture =
      typeof googleUser.picture === "string" && googleUser.picture.trim().startsWith("https://")
        ? googleUser.picture.trim()
        : null;
    if (googlePicture && targetUser.avatarUrl !== googlePicture) {
      const [updated] = await db
        .update(users)
        .set({ avatarUrl: googlePicture, updatedAt: new Date() })
        .where(eq(users.id, targetUser.id))
        .returning();
      if (updated) {
        targetUser = updated;
      }
    }

    await createSessionAndSetCookies(targetUser);
    const safeNext =
      nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.includes("://")
        ? nextPath
        : "/planner";
    return NextResponse.redirect(new URL(`${safeNext}?oauthSync=1`, appUrl));
  } catch (err) {
    console.error("[GET /api/auth/oauth/google/callback]", err);
    return NextResponse.redirect(new URL("/login?oauthError=unexpected", appUrl));
  }
}
