"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Lock, Eye, EyeOff, ShieldCheck } from "lucide-react";

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirm) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mengatur ulang kata sandi.");
        setLoading(false);
        return;
      }
      setDone(true);
    } catch {
      setError("Koneksi gagal.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="card-fresh rounded-3xl p-7 sm:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#111827]">
          Buat Kata Sandi Baru
        </h1>

        {done ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs text-[#047857]">
              <p className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4" /> Kata sandi diperbarui!
              </p>
              <p className="mt-1">
                Seluruh sesi aktif di perangkat lain telah dicabut otomatis demi
                keamanan akun Anda.
              </p>
            </div>
            <Link
              href="/login"
              className="block w-full rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] py-3.5 text-center text-sm font-semibold text-white"
            >
              Masuk dengan Kata Sandi Baru
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-1.5 text-sm text-[#52606D]">
              Minimal 8 karakter dengan kombinasi huruf dan angka.
            </p>

            {error && (
              <div className="mt-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Kata Sandi Baru
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type={showPw ? "text" : "password"}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-3 pl-10 pr-11 text-sm focus:border-[#10B981] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                  Konfirmasi Kata Sandi Baru
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type={showPw ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-3 pl-10 pr-4 text-sm focus:border-[#10B981] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !token}
                className="w-full rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
              >
                {loading ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Memuat...</div>}>
      <ResetForm />
    </Suspense>
  );
}
