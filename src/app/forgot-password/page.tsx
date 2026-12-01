"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck, Mail, KeyRound } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [devResetLink, setDevResetLink] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Permintaan gagal.");
      } else {
        setMessage(json.message);
        if (json.devResetLink) setDevResetLink(json.devResetLink);
      }
    } catch {
      setError("Koneksi gagal.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="card-fresh rounded-3xl p-7 sm:p-8">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F5C43]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Masuk
        </Link>

        <div className="mt-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
          <KeyRound className="h-5 w-5" />
        </div>

        <h1 className="mt-4 text-2xl font-bold text-[#111827]">
          Lupa Kata Sandi?
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#52606D]">
          Masukkan email akun Anda. Kami akan membuatkan tautan sekali pakai yang
          berlaku selama 15 menit.
        </p>

        {error && (
          <div className="mt-4 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
            {error}
          </div>
        )}

        {message && (
          <div className="mt-4 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs text-[#047857]">
            <p className="flex items-center gap-1.5 font-bold">
              <MailCheck className="h-4 w-4" /> Permintaan Diproses
            </p>
            <p className="mt-1">{message}</p>
            {devResetLink && (
              <a
                href={devResetLink}
                className="mt-2 block break-all font-mono text-[11px] underline"
              >
                {devResetLink}
              </a>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-3 pl-10 pr-4 text-sm text-[#111827] focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            {loading ? "Mengirim..." : "Kirim Tautan Reset"}
          </button>
        </form>
      </div>
    </div>
  );
}
