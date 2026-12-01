import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  clearAuthCookies,
  REFRESH_COOKIE,
  revokeSessionByRawRefresh,
} from "@/lib/auth";

export async function POST() {
  const cookieStore = await cookies();
  const rawRefresh = cookieStore.get(REFRESH_COOKIE)?.value;
  await revokeSessionByRawRefresh(rawRefresh);
  await clearAuthCookies();
  return NextResponse.json({ success: true });
}
