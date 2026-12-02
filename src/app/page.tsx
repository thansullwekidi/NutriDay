import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Lock,
  Sliders,
  Utensils,
  ShieldCheck,
  Flame,
  Droplets,
  TrendingDown,
  TrendingUp,
  HeartPulse,
} from "lucide-react";
import { getAuthUser } from "@/lib/auth";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { MedicalDisclaimer } from "@/components/MedicalDisclaimer";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getAuthUser();

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-between">
      <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-6">
          <InstallAppBanner />
        </div>
        {/* Fresh Asymmetric Hero (Zero Food Photos — Crisp Visual UI Specimen) */}
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-1 text-xs font-semibold text-[#047857]">
              <Lock className="h-3 w-3" />
              Perencana Kalori &amp; Menu Harian Pribadi
            </span>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-[#111827] sm:text-5xl sm:leading-[1.12]">
              Pantau kalori dan menu harian Anda dengan{" "}
              <span className="bg-gradient-to-r from-[#0F5C43] to-[#10B981] bg-clip-text text-transparent">
                lebih segar &amp; terukur
              </span>
              .
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#52606D]">
              Tentukan target berat badan dan estimasi waktunya, catat makanan Anda
              sendiri atau pilih dari 36 rekomendasi menu Bulking, Cutting, dan
              Harian Sehat.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {user ? (
                <Link
                  href="/planner"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                >
                  Buka Menu Hari Ini
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-7 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
                  >
                    Daftar Akun Gratis
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-2xl border border-[#D4DDD6] bg-white px-7 py-3.5 text-sm font-semibold text-[#111827] transition hover:border-[#10B981] hover:text-[#0F5C43]"
                  >
                    Sudah Punya Akun? Masuk
                  </Link>
                </>
              )}
            </div>

            {!user && (
              <p className="mt-4 text-xs text-[#64748B]">
                Daftar atau masuk terlebih dahulu untuk membuka kalkulator target,
                menu harian, dan grafik progres pribadi Anda.
              </p>
            )}
          </div>

          {/* Right: Crisp Live-Style Nutrition Ring Specimen Card */}
          <div className="lg:col-span-5">
            <div className="card-fresh rounded-3xl p-6">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                  <Flame className="h-4 w-4 text-[#F97316]" /> Ringkasan Harian
                </span>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                  Zona Ideal · 96%
                </span>
              </div>

              <div className="my-5 flex items-center gap-5">
                <div className="relative h-24 w-24 shrink-0">
                  <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="#F1F5F9"
                      strokeWidth="9"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={251.3}
                      strokeDashoffset={251.3 * 0.08}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-base font-bold tabular-nums text-[#111827]">
                      1.960
                    </span>
                    <span className="text-[10px] text-[#64748B]">kkal</span>
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 text-xs">
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium text-[#047857]">Protein</span>
                      <span className="tabular-nums font-semibold">136g / 140g</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F1F5F9]">
                      <div className="h-full w-[94%] rounded-full bg-[#10B981]" />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium text-[#B45309]">Karbohidrat</span>
                      <span className="tabular-nums font-semibold">215g / 230g</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F1F5F9]">
                      <div className="h-full w-[90%] rounded-full bg-[#F59E0B]" />
                    </div>
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium text-[#6D28D9]">Lemak</span>
                      <span className="tabular-nums font-semibold">52g / 56g</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F1F5F9]">
                      <div className="h-full w-[88%] rounded-full bg-[#8B5CF6]" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#F0F9FF] px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-[#0369A1]">
                  <Droplets className="h-3.5 w-3.5" /> Hidrasi Harian
                </span>
                <span className="font-bold tabular-nums text-[#0C4A6E]">
                  2.000 / 2.450 ml
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
                <div className="flex items-center justify-center gap-1 rounded-xl bg-[#ECFDF5] py-2 text-[#047857]">
                  <TrendingDown className="h-3.5 w-3.5" /> Cutting
                </div>
                <div className="flex items-center justify-center gap-1 rounded-xl bg-[#FFF7ED] py-2 text-[#C2410C]">
                  <TrendingUp className="h-3.5 w-3.5" /> Bulking
                </div>
                <div className="flex items-center justify-center gap-1 rounded-xl bg-[#F0FDFA] py-2 text-[#0F766E]">
                  <HeartPulse className="h-3.5 w-3.5" /> Sehat
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3 Fresh Color-Accented Feature Cards */}
        <section className="mt-16 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="card-fresh card-fresh-hover rounded-3xl p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#111827]">
              Target Berat &amp; Batas Aman
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#52606D]">
              Hitung estimasi minggu menuju berat impian dengan batas aman Cutting
              minimal 1.200 kkal / BMR.
            </p>
          </div>

          <div className="card-fresh card-fresh-hover rounded-3xl p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF7ED] text-[#EA580C]">
              <Utensils className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#111827]">
              Bebas Custom + 36 Menu
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#52606D]">
              Mulai dari kosong, ketik makanan Anda sendiri, atau pilih dari 36 menu
              terpisah untuk Bulking, Cutting, dan Sehat.
            </p>
          </div>

          <div className="card-fresh card-fresh-hover rounded-3xl p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F0F9FF] text-[#0284C7]">
              <Sliders className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#111827]">
              Real-Time &amp; Timbang Mingguan
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#52606D]">
              Check-in makan &amp; air harian secara real-time ditambah pengingat
              timbang 1× seminggu.
            </p>
          </div>
        </section>
      </div>

      <MedicalDisclaimer />
    </div>
  );
}
