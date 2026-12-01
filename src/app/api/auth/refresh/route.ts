import { NextResponse } from "next/server";
import { rotateRefreshToken } from "@/lib/auth";

export async function POST() {
  const user = await rotateRefreshToken();
  if (!user) {
    return NextResponse.json(
      { error: "Sesi tidak valid atau telah kedaluwarsa." },
      { status: 401 }
    );
  }
  return NextResponse.json({ user });
}
