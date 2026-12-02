import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const ACCESS_COOKIE = "nutriday_access";
const REFRESH_COOKIE = "nutriday_refresh";

// All feature pages require authentication first (Login-First Gate)
const PROTECTED_USER_PREFIXES = [
  "/setup",
  "/planner",
  "/meals",
  "/history",
  "/profile",
];
const PROTECTED_ADMIN_PREFIXES = ["/admin"];

function getJwtSecret(): Uint8Array | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      return null;
    }
    return new TextEncoder().encode("nutriday-dev-jwt-secret-local-only-32chars-min");
  }
  return new TextEncoder().encode(secret);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isUserProtected = PROTECTED_USER_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isAdminProtected = PROTECTED_ADMIN_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );

  if (!isUserProtected && !isAdminProtected) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  let role: string | null = null;
  let hasValidAccess = false;

  if (accessToken) {
    const jwtSecret = getJwtSecret();
    if (jwtSecret) {
      try {
        const { payload } = await jwtVerify(accessToken, jwtSecret);
        hasValidAccess = true;
        role = typeof payload.role === "string" ? payload.role : "user";
      } catch {
        hasValidAccess = false;
      }
    }
  }

  if (!hasValidAccess && !refreshToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminProtected && hasValidAccess && role !== "admin") {
    return NextResponse.redirect(new URL("/planner", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/setup/:path*",
    "/planner/:path*",
    "/meals/:path*",
    "/history/:path*",
    "/profile/:path*",
    "/admin/:path*",
  ],
};
