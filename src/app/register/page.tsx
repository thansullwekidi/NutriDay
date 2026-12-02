"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Leaf,
  Check,
  RefreshCw,
  MailCheck,
} from "lucide-react";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
      />
    </svg>
  );
}

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [devVerifyLink, setDevVerifyLink] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);

  const hasMinLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(null);
    setResendFeedback(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password }),
      });

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Registrasi gagal.");
        if (json.code === "EMAIL_NOT_VERIFIED" && json.email) {
          setUnverifiedEmail(json.email);
        }
        setLoading(false);
        return;
      }

      setPendingVerificationEmail(json.email || email);
      if (json.devVerifyLink) {
        setDevVerifyLink(json.devVerifyLink);
      }
      setLoading(false);
    } catch {
      setError("Koneksi gagal. Silakan coba lagi.");
      setLoading(false);
    }
  }

  async function handleResend(targetEmail: string) {
    setResendLoading(true);
    setResendFeedback(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResendFeedback(json.error || "Gagal mengirim ulang tautan verifikasi.");
      } else {
        setResendFeedback(
          json.message || "Tautan verifikasi baru telah dikirim ke inbox email Anda."
        );
        if (json.devVerifyLink) {
          setDevVerifyLink(json.devVerifyLink);
        }
        setPendingVerificationEmail(targetEmail);
        setError(null);
        setUnverifiedEmail(null);
      }
    } catch {
      setResendFeedback("Koneksi gagal saat mengirim ulang email.");
    } finally {
      setResendLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-4xl items-center justify-center px-4 py-10 sm:px-6">
      <div className="card-fresh grid w-full grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-12">
        {/* Left Fresh Onboarding Visual Panel */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-[#0F4C5C] via-[#0F5C43] to-[#10B981] p-8 text-white lg:col-span-5">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-[#FBBF24]/15 blur-2xl" />

          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
              <Leaf className="h-3.5 w-3.5 text-[#A7F3D0]" />
              Mulai Perjalanan Sehat
            </div>

            <h2 className="mt-6 text-2xl font-bold leading-snug sm:text-3xl">
              Tiga langkah cepat menuju target berat ideal.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-white/80">
              Gratis digunakan. Akun dilindungi verifikasi email asli atau Google
              agar data kesehatan Anda tetap aman.
            </p>
          </div>

          <ol className="relative mt-8 space-y-3 text-xs">
            {[
              { step: "1", title: "Daftar & verifikasi email asli / Google" },
              { step: "2", title: "Atur target berat, mode diet & aktivitas" },
              { step: "3", title: "Catat makanan & pantau progres mingguan" },
            ].map((item) => (
              <li
                key={item.step}
                className="flex items-center gap-3 rounded-2xl bg-white/10 px-3.5 py-2.5 font-medium backdrop-blur-xs"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20 text-[11px] font-bold">
                  {item.step}
                </span>
                <span>{item.title}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Right Register Form */}
        <div className="p-5 sm:p-10 lg:col-span-7">
          {pendingVerificationEmail ? (
            <div className="space-y-5 py-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#047857]">
                <MailCheck className="h-6 w-6" />
              </div>

              <div>
                <h1 className="text-2xl font-bold text-[#111827]">
                  Cek Inbox Email Anda
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#52606D]">
                  Kami telah mengirim tautan verifikasi ke{" "}
                  <strong className="text-[#111827]">{pendingVerificationEmail}</strong>.
                  Klik tautan tersebut dalam waktu <strong>15 menit</strong> untuk
                  mengaktifkan akun NutriDay Anda.
                </p>
              </div>

              <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 text-xs leading-relaxed text-[#047857]">
                <p className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> Wajib Verifikasi Email Asli
                </p>
                <p className="mt-1">
                  Akun belum dapat digunakan untuk masuk sebelum Anda mengklik tautan
                  verifikasi di inbox (cek juga folder <strong>Spam</strong> atau{" "}
                  <strong>Promosi</strong> jika belum terlihat).
                </p>
              </div>

              {devVerifyLink && (
                <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
                  <p className="font-bold">Mode Dev Lokal — Tautan Verifikasi:</p>
                  <a
                    href={devVerifyLink}
                    className="mt-1 block break-all font-mono text-[11px] underline"
                  >
                    {devVerifyLink}
                  </a>
                </div>
              )}

              {resendFeedback && (
                <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1D4ED8]">
                  {resendFeedback}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={resendLoading}
                  onClick={() => handleResend(pendingVerificationEmail)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-[#D4DDD6] bg-white py-3 text-sm font-semibold text-[#111827] transition hover:border-[#10B981] hover:bg-[#F8FAF8] disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${resendLoading ? "animate-spin" : ""}`} />
                  {resendLoading ? "Mengirim..." : "Kirim Ulang Verifikasi"}
                </button>
                <Link
                  href="/login"
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                >
                  Ke Halaman Masuk <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-bold text-[#111827]">
                  Buat Akun NutriDay
                </h1>
                <p className="mt-1 text-sm text-[#52606D]">
                  Gunakan akun Google atau email aktif yang bisa menerima verifikasi.
                </p>
              </div>

              {error && (
                <div className="mt-5 space-y-2.5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
                  <p>{error}</p>
                  {unverifiedEmail && (
                    <button
                      type="button"
                      disabled={resendLoading}
                      onClick={() => handleResend(unverifiedEmail)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${resendLoading ? "animate-spin" : ""}`} />
                      {resendLoading ? "Mengirim ulang..." : "Kirim Ulang Email Verifikasi"}
                    </button>
                  )}
                </div>
              )}

              {resendFeedback && !pendingVerificationEmail && (
                <div className="mt-4 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1D4ED8]">
                  {resendFeedback}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                    Nama Lengkap
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nama lengkap Anda"
                      className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-3 pl-10 pr-4 text-sm text-[#111827] transition focus:border-[#10B981] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                    Alamat Email Aktif
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@gmail.com"
                      className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-3 pl-10 pr-4 text-sm text-[#111827] transition focus:border-[#10B981] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#64748B]">
                    Tautan verifikasi akan dikirim ke inbox email asli Anda sebelum akun aktif.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#334155]">
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Contoh: Sehat2026"
                      className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-3 pl-10 pr-11 text-sm text-[#111827] transition focus:border-[#10B981] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#94A3B8] hover:text-[#334155]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  {/* Live Password Strength Checklist */}
                  <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                    {[
                      { ok: hasMinLen, label: "Min. 8 karakter" },
                      { ok: hasLetter, label: "Ada huruf" },
                      { ok: hasNumber, label: "Ada angka" },
                    ].map((rule) => (
                      <span
                        key={rule.label}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium transition ${
                          rule.ok
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : "bg-[#F1F5F3] text-[#64748B]"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        {rule.label}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                >
                  {loading ? "Mengirim Verifikasi..." : "Daftar & Kirim Verifikasi"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-[#94A3B8]">
                <span className="h-px flex-1 bg-[#E5EAE6]" />
                <span className="shrink-0">atau daftar dengan</span>
                <span className="h-px flex-1 bg-[#E5EAE6]" />
              </div>

              <a
                href="/api/auth/oauth/google?next=/setup"
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#D4DDD6] bg-white px-4 py-3 text-center text-sm font-semibold text-[#111827] transition hover:border-[#10B981] hover:bg-[#F8FAF8]"
              >
                <GoogleIcon />
                <span className="leading-tight">Daftar dengan Google</span>
              </a>

              <p className="mt-6 text-center text-sm text-[#52606D]">
                Sudah punya akun?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-[#0F5C43] hover:underline"
                >
                  Masuk di sini
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
