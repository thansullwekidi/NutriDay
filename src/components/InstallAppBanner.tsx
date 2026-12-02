"use client";

import React, { useEffect, useState } from "react";
import { Share, Download, Smartphone, X } from "lucide-react";

const DISMISS_KEY = "nutriday_pwa_banner_dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppBanner() {
  const [platform, setPlatform] = useState<"none" | "android" | "ios-safari" | "ios-other">("none");
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DISMISS_KEY);
      if (saved === "1") return;
    } catch {}

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
    if (isStandalone) return;

    const ua = nav.userAgent || "";
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|FBAN|FBAV|Instagram|Line|MicroMessenger/i.test(ua);

    if (isIOS) {
      setPlatform(isSafari ? "ios-safari" : "ios-other");
      setDismissed(false);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setPlatform("android");
      setDismissed(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (dismissed || platform === "none") return null;

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
  }

  async function handleAndroidInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      handleDismiss();
    }
    setDeferredPrompt(null);
  }

  return (
    <div className="card-fresh relative mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[#DCE5DE] bg-white px-3.5 py-2.5 text-xs shadow-xs">
      <div className="flex items-center gap-2.5 pr-5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#0F5C43]">
          <Smartphone className="h-4 w-4" />
        </span>

        {platform === "android" && (
          <p className="text-[#334155]">
            <strong className="text-[#111827]">Pasang NutriDay di HP</strong> biar buka harian cukup 1 tap.
          </p>
        )}

        {platform === "ios-safari" && (
          <p className="leading-snug text-[#334155]">
            <strong className="text-[#111827]">Pasang di iPhone:</strong> ketuk{" "}
            <Share className="mx-0.5 inline h-3.5 w-3.5 text-[#0284C7]" />{" "}
            <strong>Share</strong> lalu gulir ke bawah pilih{" "}
            <strong>Tambahkan ke Layar Utama</strong>.
          </p>
        )}

        {platform === "ios-other" && (
          <p className="leading-snug text-[#334155]">
            <strong className="text-[#111827]">Pasang di iPhone:</strong> buka link ini lewat{" "}
            <strong>Safari</strong>, lalu ketuk{" "}
            <Share className="mx-0.5 inline h-3.5 w-3.5 text-[#0284C7]" />{" "}
            <strong>Share → Tambahkan ke Layar Utama</strong>.
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {platform === "android" && (
          <button
            type="button"
            onClick={handleAndroidInstall}
            className="inline-flex items-center gap-1 rounded-xl bg-[#0F5C43] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B4633]"
          >
            <Download className="h-3.5 w-3.5" />
            Pasang
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Tutup info install"
          className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#334155]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
