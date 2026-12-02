"use client";

import React from "react";
import { X, HelpCircle, CheckCircle2, Sparkles, Droplets, Scale, Smartphone, Share } from "lucide-react";

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickGuideModal({ open, onClose }: QuickGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="card-fresh relative max-h-[86vh] w-full overflow-y-auto rounded-t-3xl p-6 shadow-2xl sm:max-w-md sm:rounded-3xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panduan"
          className="absolute right-4 top-4 rounded-xl p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-[#0F5C43]">
          <HelpCircle className="h-5 w-5" />
          <h2 className="text-lg font-bold text-[#111827]">Cara Pakai NutriDay</h2>
        </div>
        <p className="mt-1 text-xs text-[#64748B]">
          Cukup 3 langkah ringan setiap hari — tidak perlu ribet.
        </p>

        <ol className="mt-5 space-y-3 text-xs">
          <li className="flex items-start gap-3 rounded-2xl bg-[#F8FAF8] p-3.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="font-bold text-[#111827]">1. Catat atau Isi Menu</p>
              <p className="mt-0.5 leading-relaxed text-[#52606D]">
                Klik <strong>Tambah Cepat</strong> (1 klik untuk makanan sehari-hari), pilih{" "}
                <strong>Rekomendasi</strong>, <strong>Salin Kemarin</strong>, atau{" "}
                <strong>Isi Otomatis</strong>.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-2xl bg-[#F8FAF8] p-3.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <p className="font-bold text-[#111827]">2. Centang &ldquo;Sudah Dimakan&rdquo;</p>
              <p className="mt-0.5 leading-relaxed text-[#52606D]">
                Setelah makan, klik tombol centang di kartu makanan supaya kalori masuk ke progres hari ini &amp; riwayat Anda.
              </p>
            </div>
          </li>

          <li className="flex items-start gap-3 rounded-2xl bg-[#F8FAF8] p-3.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
              <Droplets className="h-4 w-4" />
            </span>
            <div>
              <p className="font-bold text-[#111827]">3. Catat Air &amp; Timbang 1× Seminggu</p>
              <p className="mt-0.5 leading-relaxed text-[#52606D]">
                Tekan <strong>+</strong> tiap minum segelas air, lalu catat berat badan seminggu sekali di menu <strong>Riwayat</strong>.
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-5 border-t border-[#E5EAE6] pt-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#334155]">
            <Scale className="h-3.5 w-3.5 text-[#0F5C43]" />
            Kamus Singkat (Bahasa Sederhana)
          </p>
          <dl className="mt-2.5 space-y-2 text-xs text-[#52606D]">
            <div>
              <dt className="inline font-bold text-[#111827]">Kalori (kkal): </dt>
              <dd className="inline">Satuan energi dari makanan untuk aktivitas seharian.</dd>
            </div>
            <div>
              <dt className="inline font-bold text-[#111827]">Protein: </dt>
              <dd className="inline">Membantu jaga massa otot dan bikin kenyang lebih lama.</dd>
            </div>
            <div>
              <dt className="inline font-bold text-[#111827]">Cutting / Bulking / Sehat: </dt>
              <dd className="inline">
                Cutting = kurangi berat badan, Bulking = tambah berat/otot, Harian Sehat = jaga berat tetap stabil.
              </dd>
            </div>
            <div>
              <dt className="inline font-bold text-[#111827]">TDEE &amp; BMR: </dt>
              <dd className="inline">
                Kebutuhan energi tubuh harian Anda berdasarkan berat, tinggi, usia, dan aktivitas. NutriDay menghitungkan semuanya otomatis.
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 rounded-2xl border border-[#DCE5DE] bg-[#F8FAF8] p-3.5 text-xs text-[#52606D]">
          <p className="flex items-center gap-1.5 font-bold text-[#111827]">
            <Smartphone className="h-3.5 w-3.5 text-[#0F5C43]" />
            Pasang NutriDay di Layar Utama HP
          </p>
          <p className="mt-1.5 leading-relaxed">
            <strong>iPhone (wajib di Safari):</strong> ketuk ikon{" "}
            <Share className="mx-0.5 inline h-3 w-3 text-[#0284C7]" />{" "}
            <strong>Share</strong> di bawah layar → gulir ke bawah → pilih{" "}
            <strong>Tambahkan ke Layar Utama</strong> → <strong>Tambah</strong>.
          </p>
          <p className="mt-1 leading-relaxed">
            <strong>Android (Chrome):</strong> ketuk menu <strong>⋮</strong> kanan atas → pilih{" "}
            <strong>Tambahkan ke layar utama / Install app</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-2xl bg-[#0F5C43] py-3 text-xs font-semibold text-white transition hover:bg-[#0B4633]"
        >
          Mengerti, Mulai Pakai
        </button>
      </div>
    </div>
  );
}
