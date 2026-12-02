"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Leaf,
  Target,
  Utensils,
  Scale,
  RefreshCw,
} from "lucide-react";
import { usePlannerStore } from "@/store/planner-store";

const OAUTH_MESSAGES: Record<string, string> = {
  not_configured:
    "Google OAuth belum dikonfigurasi di server. Gunakan email & kata sandi.",
  invalid_state: "Sesi login Google tidak valid. Silakan coba lagi.",
  email_unverified_conflict:
    "Email ini sudah terdaftar namun belum diverifikasi. Silakan klik tautan verifikasi di inbox email Anda terlebih dahulu.",
};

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

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setUser = usePlannerStore((s) => s.setUser);

  const nextUrl = searchParams.get("next") || "/planner";
  const oauthError = searchParams.get("oauthError");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(
    oauthError ? OAUTH_MESSAGES[oauthError] || "Login Google gagal." : null
  );
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleResendVerification(targetEmail: string) {
    setResendLoading(true);
    setResendFeedback(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const json = await res.json();
      setResendFeedback(
        json.message ||
          json.error ||
          "Tautan verifikasi baru telah dikirim ke inbox email Anda."
      );
    } catch {
      setResendFeedback("Koneksi gagal saat mengirim ulang verifikasi.");
    } finally {
      setResendLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setUnverifiedEmail(null);
    setResendFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Email atau kata sandi tidak sesuai");
        if (json.code === "EMAIL_NOT_VERIFIED" && json.email) {
          setUnverifiedEmail(json.email);
        }
        setLoading(false);
        return;
      }

      setUser(json.user);

      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      const meJson = meRes.ok ? await meRes.json() : null;
      const isSafeNext =
        nextUrl.startsWith("/") && !nextUrl.startsWith("//") && !nextUrl.includes("://");
      const target = meJson?.profile ? (isSafeNext ? nextUrl : "/planner") : "/setup";

      router.push(target);
      router.refresh();
    } catch {
      setError("Koneksi gagal. Silakan coba lagi.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-4xl items-center justify-center px-4 py-10 sm:px-6">
      <div className="card-fresh grid w-full grid-cols-1 overflow-hidden rounded-3xl lg:grid-cols-12">
        {/* Left Fresh Visual Panel */}
        <div className="relative flex flex-col justify-between bg-gradient-to-br from-[#064E3B] via-[#0F5C43] to-[#0D9488] p-8 text-white lg:col-span-5">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 h-48 w-48 rounded-full bg-[#34D399]/15 blur-2xl" />

          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
              <Leaf className="h-3.5 w-3.5 text-[#6EE7B7]" />
              NutriDay
            </div>

            <h2 className="mt-6 text-2xl font-bold leading-snug sm:text-3xl">
              Selamat datang di NutriDay
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-white/80">
              Masuk untuk melanjutkan catatan makan harian, hidrasi, dan progres
              berat mingguan Anda.
            </p>
          </div>

          <div className="relative mt-8 space-y-3">
            {[
              {
                icon: Target,
                text: "Target kalori & batas aman otomatis",
              },
              {
                icon: Utensils,
                text: "36 rekomendasi menu + bebas custom makanan",
              },
              {
                icon: Scale,
                text: "Riwayat real-time & timbang 1× seminggu",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  className="flex items-center gap-3 rounded-2xl bg-white/10 px-3.5 py-2.5 text-xs font-medium backdrop-blur-xs"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#A7F3D0]" />
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-5 sm:p-10 lg:col-span-7">
          <div>
            <h1 className="text-2xl font-bold text-[#111827]">Masuk ke Akun</h1>
            <p className="mt-1 text-sm text-[#52606D]">
              Masukkan email dan kata sandi akun NutriDay Anda.
            </p>
          </div>

          {error && (
            <div className="mt-5 space-y-2.5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
              <p>{error}</p>
              {unverifiedEmail && (
                <button
                  type="button"
                  disabled={resendLoading}
                  onClick={() => handleResendVerification(unverifiedEmail)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resendLoading ? "animate-spin" : ""}`} />
                  {resendLoading ? "Mengirim ulang..." : "Kirim Ulang Email Verifikasi"}
                </button>
              )}
            </div>
          )}

          {resendFeedback && (
            <div className="mt-4 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1D4ED8]">
              {resendFeedback}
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
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-3 pl-10 pr-4 text-sm text-[#111827] transition focus:border-[#10B981] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-[#334155]">
                  Kata Sandi
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[#0F5C43] hover:underline"
                >
                  Lupa kata sandi?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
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
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            >
              {loading ? "Memverifikasi..." : "Masuk Sekarang"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[#94A3B8]">
            <span className="h-px flex-1 bg-[#E5EAE6]" />
            <span className="shrink-0">atau masuk dengan</span>
            <span className="h-px flex-1 bg-[#E5EAE6]" />
          </div>

          <a
            href={`/api/auth/oauth/google?next=${encodeURIComponent(nextUrl)}`}
            className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[#D4DDD6] bg-white px-4 py-3 text-center text-sm font-semibold text-[#111827] transition hover:border-[#10B981] hover:bg-[#F8FAF8]"
          >
            <GoogleIcon />
            <span className="leading-tight">Lanjutkan dengan Google</span>
          </a>

          <p className="mt-6 text-center text-sm text-[#52606D]">
            Belum punya akun?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#0F5C43] hover:underline"
            >
              Daftar gratis sekarang
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Memuat...</div>}>
      <LoginForm />
    </Suspense>
  );
}
