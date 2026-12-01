import React from "react";

export function MedicalDisclaimer({ className = "" }: { className?: string }) {
  return (
    <footer
      className={`border-t border-[#E6E6E2] bg-white/70 py-5 text-xs text-[#71717A] ${className}`}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="max-w-2xl leading-relaxed">
          Perhitungan kalori (Mifflin-St Jeor) bersifat edukatif untuk orang dewasa
          sehat dan bukan pengganti saran dokter atau ahli gizi klinis.
        </p>
        <span className="shrink-0">© {new Date().getFullYear()} NutriDay</span>
      </div>
    </footer>
  );
}
