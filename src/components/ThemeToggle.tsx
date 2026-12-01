"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.classList.add("dark");
      window.localStorage.setItem("nutriday_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      window.localStorage.setItem("nutriday_theme", "light");
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Aktifkan Mode Terang" : "Aktifkan Mode Gelap"}
      title={dark ? "Mode Terang" : "Mode Gelap"}
      className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DDE6DF] bg-[#F6FAF7] text-[#334155] transition hover:border-[#10B981] hover:text-[#0F5C43] dark:border-[#24362E] dark:bg-[#182520] dark:text-[#FBBF24] dark:hover:border-[#34D399]"
    >
      {!mounted ? (
        <Moon className="h-4 w-4 opacity-60" />
      ) : dark ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </button>
  );
}
