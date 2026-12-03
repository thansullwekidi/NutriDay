"use client";

import React, { useState } from "react";

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  xs: "h-5 w-5 text-[10px]",
  sm: "h-6 w-6 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-14 w-14 text-lg",
};

function isSafeAvatarUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  );
}

export function UserAvatar({
  name,
  avatarUrl,
  size = "sm",
  className = "",
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const safeUrl = isSafeAvatarUrl(avatarUrl) ? avatarUrl.trim() : null;
  const showImage = Boolean(safeUrl && failedUrl !== safeUrl);
  const initial = (name || "U").trim().charAt(0).toUpperCase() || "U";
  const sizeClass = SIZE_CLASSES[size];

  if (showImage && safeUrl) {
    return (
      <img
        src={safeUrl}
        alt={`Foto profil ${name || "Pengguna"}`}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(safeUrl)}
        className={`shrink-0 rounded-full object-cover bg-[#ECFDF5] ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#10B981] to-[#0F5C43] font-bold text-white select-none ${sizeClass} ${className}`}
    >
      {initial}
    </span>
  );
}
