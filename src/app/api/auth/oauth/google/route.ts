import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { generateSecureToken, getCookieOptions } from "@/lib/auth";

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const url = new URL(req.url);
  const nextPath = url.searchParams.get("next") || "/planner";

  if (!clientId) {
    const loginUrl = new URL("/login", appUrl);
    loginUrl.searchParams.set("oauthError", "not_configured");
    return NextResponse.redirect(loginUrl);
  }

  const state = generateSecureToken();
  const cookieStore = await cookies();
  cookieStore.set("nutriday_oauth_state", state, getCookieOptions(600));
  cookieStore.set("nutriday_oauth_next", nextPath, getCookieOptions(600));

  const redirectUri = `${appUrl}/api/auth/oauth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
}
