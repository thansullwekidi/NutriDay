"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  UtensilsCrossed,
  BarChart3,
  User,
  ShieldCheck,
  Leaf,
} from "lucide-react";
import { usePlannerStore } from "@/store/planner-store";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserAvatar } from "@/components/UserAvatar";

const NAV_ITEMS = [
  { href: "/planner", label: "Menu Hari Ini", icon: CalendarDays },
  { href: "/meals", label: "Daftar Makanan", icon: UtensilsCrossed },
  { href: "/history", label: "Riwayat", icon: BarChart3 },
];

export function Navbar() {
  const pathname = usePathname();
  const user = usePlannerStore((s) => s.user);
  const setUser = usePlannerStore((s) => s.setUser);
  const [checkedAuth, setCheckedAuth] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        setUser(data?.user ?? null);
        setCheckedAuth(true);
      })
      .catch(() => {
        if (active) setCheckedAuth(true);
      });
    return () => {
      active = false;
    };
  }, [pathname, setUser]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E5EAE6]/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          {/* Fresh Brand Mark */}
          <Link
            href={user ? "/planner" : "/"}
            className="group flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#111827]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#10B981] to-[#0F5C43] text-white shadow-xs transition group-hover:scale-105">
              <Leaf className="h-4 w-4" strokeWidth={2.3} />
            </span>
            <span>
              Nutri<span className="text-[#0F5C43]">Day</span>
            </span>
          </Link>

          {/* Feature Links ONLY visible after Login */}
          {user && (
            <nav
              className="hidden items-center gap-1 rounded-2xl bg-[#F2F6F3] p-1 md:flex"
              aria-label="Menu utama"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-sm font-medium transition ${
                      active
                        ? "bg-white text-[#0F5C43] shadow-xs"
                        : "text-[#52606D] hover:text-[#111827]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
              {user.role === "admin" && (
                <Link
                  href="/admin/meals"
                  className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    pathname.startsWith("/admin")
                      ? "bg-[#0F5C43] text-white shadow-xs"
                      : "text-[#52606D] hover:text-[#111827]"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}
            </nav>
          )}

          {/* Right Auth Actions + Dark Mode Toggle */}
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {!checkedAuth ? (
              <div className="h-9 w-24 animate-pulse rounded-xl bg-[#E9EFEA]" />
            ) : user ? (
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-full border border-[#DDE6DF] bg-[#F6FAF7] py-1 pl-1.5 pr-3.5 text-xs font-semibold text-[#111827] transition hover:border-[#10B981] hover:bg-white"
              >
                <UserAvatar
                  name={user.fullName}
                  avatarUrl={user.avatarUrl}
                  size="sm"
                />
                <span className="max-w-[105px] truncate">{user.fullName}</span>
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-medium text-[#334155] transition hover:bg-[#F1F5F9]"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:opacity-95"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation ONLY when logged in */}
      {user && (
        <nav
          className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E5EAE6] bg-white/95 backdrop-blur-md md:hidden"
          aria-label="Navigasi seluler"
        >
          {(() => {
            const mobileItems = [
              { href: "/planner", label: "Hari Ini", icon: CalendarDays },
              { href: "/meals", label: "Makanan", icon: UtensilsCrossed },
              { href: "/history", label: "Riwayat", icon: BarChart3 },
              ...(user.role === "admin"
                ? [{ href: "/admin/meals", label: "Admin", icon: ShieldCheck }]
                : []),
              { href: "/profile", label: "Profil", icon: User },
            ];
            return (
              <div
                className={`grid h-16 ${
                  mobileItems.length === 5 ? "grid-cols-5" : "grid-cols-4"
                }`}
              >
                {mobileItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/admin/meals"
                      ? pathname.startsWith("/admin")
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
                        active ? "text-[#0F5C43]" : "text-[#94A3B8]"
                      }`}
                    >
                      <span
                        className={`rounded-lg p-1 ${active ? "bg-[#ECFDF5]" : ""}`}
                      >
                        {item.href === "/profile" && user.avatarUrl ? (
                          <UserAvatar
                            name={user.fullName}
                            avatarUrl={user.avatarUrl}
                            size="xs"
                            className={active ? "ring-2 ring-[#0F5C43]" : "ring-1 ring-[#CBD5E1]"}
                          />
                        ) : (
                          <Icon className="h-4 w-4" strokeWidth={active ? 2.3 : 1.8} />
                        )}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })()}
        </nav>
      )}
    </>
  );
}
