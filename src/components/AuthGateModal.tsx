"use client";

import React, { useState } from "react";
import { X, Lock, CheckCircle2, ArrowRight } from "lucide-react";
import { usePlannerStore } from "@/store/planner-store";
import {
  buildGuestSyncPayload,
  clearGuestData,
} from "@/lib/guest-storage";

interface AuthGateModalProps {
  onSuccess?: () => void;
}

export function AuthGateModal({ onSuccess }: AuthGateModalProps) {
  const open = usePlannerStore((s) => s.authModalOpen);
  const reason = usePlannerStore((s) => s.authModalReason);
  const close = usePlannerStore((s) => s.closeAuthModal);
  const setUser = usePlannerStore((s) => s.setUser);

  const [tab, setTab] = useState<"register" | "login">("register");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const headingByReason = {
    save: "Simpan jadwal harian Anda secara permanen",
    checkin: "Aktifkan Daily Check-In & pantau kepatuhan",
    general: "Sinkronkan rencana nutrisi lintas perangkat",
  }[reason];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const guestData = buildGuestSyncPayload();
      const endpoint = tab === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        tab === "register"
          ? { fullName, email, password, guestData }
          : { email, password, guestData };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Autentikasi gagal. Periksa kembali data Anda.");
        setLoading(false);
        return;
      }

      // Guest-to-Account Auto-Sync completed -> wipe localStorage guest bundle
      clearGuestData();
      setUser(json.user);
      close();
      onSuccess?.();
    } catch {
      setError("Koneksi gagal. Silakan coba kembali.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1916]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-gate-title"
    >
      <div className="relative w-full max-w-md border border-[#E2DACB] bg-[#FFFDF8] p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={close}
          aria-label="Tutup"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#8A8377] transition hover:bg-[#EFEAE0] hover:text-[#1A1916]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#BF5A36]">
            Sinkronisasi Otomatis
          </p>
          <h2
            id="auth-gate-title"
            className="mt-1 font-editorial text-2xl font-semibold leading-snug text-[#1A1916]"
          >
            {headingByReason}
          </h2>
          <p className="mt-2 text-sm text-[#5C574E]">
            Semua menu dan takaran porsi yang sudah Anda susun di halaman ini akan
            otomatis tersimpan ke akun Anda — tidak ada data yang hilang.
          </p>
        </div>

        {/* Tabs */}
        <div className="mb-5 grid grid-cols-2 border border-[#E2DACB] bg-[#EFEAE0] p-1">
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`py-2 text-xs font-semibold uppercase tracking-wider transition ${
              tab === "register"
                ? "bg-[#FFFDF8] text-[#1C4B3A] shadow-xs"
                : "text-[#5C574E] hover:text-[#1A1916]"
            }`}
          >
            Daftar Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`py-2 text-xs font-semibold uppercase tracking-wider transition ${
              tab === "login"
                ? "bg-[#FFFDF8] text-[#1C4B3A] shadow-xs"
                : "text-[#5C574E] hover:text-[#1A1916]"
            }`}
          >
            Sudah Punya Akun
          </button>
        </div>

        {error && (
          <div className="mb-4 border border-[#E4A6A0] bg-[#FAE9E7] px-3.5 py-2.5 text-xs text-[#B1362D]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === "register" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5C574E]">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Nadia Kusuma"
                className="w-full border border-[#D8CFC0] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#1A1916] focus:border-[#1C4B3A] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C574E]">
              Alamat Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full border border-[#D8CFC0] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#1A1916] focus:border-[#1C4B3A] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C574E]">
              Kata Sandi{" "}
              {tab === "register" && (
                <span className="text-[#8A8377]">(min. 8 karakter, huruf &amp; angka)</span>
              )}
            </label>
            <input
              type="password"
              required
              minLength={tab === "register" ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full border border-[#D8CFC0] bg-[#FFFDF8] px-3.5 py-2.5 text-sm text-[#1A1916] focus:border-[#1C4B3A] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 bg-[#1C4B3A] px-4 py-3 text-sm font-semibold text-[#FFFDF8] transition hover:bg-[#14382B] disabled:opacity-60"
          >
            {loading
              ? "Menyimpan & Menyinkronkan..."
              : tab === "register"
              ? "Daftar & Simpan Jadwal"
              : "Masuk & Sinkronkan Jadwal"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] font-mono uppercase text-[#8A8377]">
          <span className="h-px flex-1 bg-[#E2DACB]" />
          atau
          <span className="h-px flex-1 bg-[#E2DACB]" />
        </div>

        <a
          href="/api/auth/oauth/google?next=/planner"
          className="flex w-full items-center justify-center gap-2 border border-[#D8CFC0] bg-[#F6F3EC] px-4 py-2.5 text-sm font-medium text-[#1A1916] transition hover:border-[#1C4B3A]"
        >
          Lanjutkan dengan Google
        </a>

        <div className="mt-4 flex items-center justify-between text-[11px] text-[#8A8377]">
          <span className="flex items-center gap-1">
            <Lock className="h-3 w-3" /> Sesi terenkripsi HTTP-only
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3 text-[#1C6748]" /> Data tamu aman
          </span>
        </div>
      </div>
    </div>
  );
}
