import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Kebijakan Privasi — NutriDay",
  description: "Kebijakan privasi dan perlindungan data pengguna NutriDay.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke Beranda
      </Link>

      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Kebijakan Privasi NutriDay
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Terakhir diperbarui: Desember 2026
            </p>
          </div>
        </div>

        <div className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section>
            <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
              1. Informasi yang Kami Kumpulkan
            </h2>
            <p>
              NutriDay hanya mengumpulkan informasi yang diperlukan untuk menyediakan layanan
              perencanaan kalori dan nutrisi harian secara personal:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Data Akun:</strong> Nama lengkap, alamat email, dan foto profil (apabila
                Anda masuk menggunakan Google OAuth dengan izin dasar <code>openid</code>,{" "}
                <code>email</code>, dan <code>profile</code>).
              </li>
              <li>
                <strong>Data Profil Nutrisi:</strong> Usia, jenis kelamin, berat badan, tinggi
                badan, tingkat aktivitas, target berat badan, preferensi diet, dan alergen yang
                Anda masukkan secara sukarela.
              </li>
              <li>
                <strong>Catatan Harian:</strong> Menu makanan, makanan kustom, konsumsi air, dan
                catatan penimbangan berat badan mingguan.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
              2. Penggunaan Informasi
            </h2>
            <p>
              Data Anda digunakan semata-mata untuk menghitung kebutuhan kalori/makro (BMR &amp;
              TDEE), menyusun rekomendasi menu sesuai alergen Anda, serta menyimpan riwayat progres
              harian dan mingguan di akun pribadi Anda. Kami <strong>tidak pernah menjual</strong>{" "}
              atau membagikan data pribadi Anda kepada pihak ketiga untuk keperluan iklan.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
              3. Keamanan &amp; Penyimpanan Data
            </h2>
            <p>
              Kata sandi disimpan menggunakan hashing kriptografis (bcrypt), sesi autentikasi
              dilindungi menggunakan cookie <code>HttpOnly</code> &amp; <code>Secure</code>, dan
              database PostgreSQL dilindungi enkripsi TLS serta Row Level Security (RLS).
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
              4. Hak Pengguna &amp; Kontak
            </h2>
            <p>
              Anda dapat memperbarui profil, mencabut sesi aktif, atau menghapus akun secara
              mandiri langsung melalui halaman <strong>Profil &amp; Keamanan</strong> di dalam
              aplikasi NutriDay. Untuk pertanyaan terkait privasi, hubungi pengelola NutriDay
              melalui{" "}
              <a
                href={`mailto:${process.env.NEXT_PUBLIC_CONTACT_EMAIL || "support@nutriday.id"}`}
                className="font-semibold text-emerald-700 underline dark:text-emerald-400"
              >
                {process.env.NEXT_PUBLIC_CONTACT_EMAIL || "support@nutriday.id"}
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
