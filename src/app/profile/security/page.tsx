"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Laptop, Trash2, CheckCircle2 } from "lucide-react";
import { usePlannerStore } from "@/store/planner-store";

interface SessionItem {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
}

export default function ProfileSecurityPage() {
  const router = useRouter();
  const setUser = usePlannerStore((s) => s.setUser);

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const [sessionMsg, setSessionMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  function loadSessions() {
    fetch("/api/profile/sessions")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.sessions) setSessions(json.sessions);
      });
  }

  useEffect(() => {
    loadSessions();
  }, []);

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwErr(null);
    setPwMsg(null);
    setSavingPw(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPwErr(json.error || "Gagal mengganti kata sandi.");
      } else {
        setPwMsg(json.message);
        setCurrentPassword("");
        setNewPassword("");
        loadSessions();
      }
    } finally {
      setSavingPw(false);
    }
  }

  async function handleRevokeOthers() {
    const res = await fetch("/api/profile/sessions", { method: "DELETE" });
    if (res.ok) {
      setSessionMsg("Seluruh sesi perangkat lain telah dicabut.");
      loadSessions();
    }
  }

  async function handleDeleteAccount() {
    const res = await fetch("/api/profile", { method: "DELETE" });
    if (res.ok) {
      setUser(null);
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-[#E2DACB] pb-6">
        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-[#5C574E] hover:text-[#1C4B3A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Profil
        </Link>
        <h1 className="mt-3 font-editorial text-3xl font-semibold text-[#1A1916]">
          Keamanan Akun &amp; Sesi Aktif
        </h1>
        <p className="mt-1 text-sm text-[#5C574E]">
          Kelola kata sandi (bcrypt cost 12), pantau sesi HTTP-only aktif, atau
          hapus akun secara permanen.
        </p>
      </div>

      {/* Change Password */}
      <section className="border border-[#E2DACB] bg-[#FFFDF8] p-6">
        <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#1A1916]">
          <KeyRound className="h-4 w-4 text-[#1C4B3A]" /> Ganti Kata Sandi
        </h2>
        {pwMsg && (
          <div className="mt-4 flex items-center gap-2 border border-[#95C9AE] bg-[#E4F2EB] px-3.5 py-2.5 text-xs text-[#1C6748]">
            <CheckCircle2 className="h-4 w-4" /> {pwMsg}
          </div>
        )}
        {pwErr && (
          <div className="mt-4 border border-[#E4A6A0] bg-[#FAE9E7] px-3.5 py-2.5 text-xs text-[#B1362D]">
            {pwErr}
          </div>
        )}
        <form onSubmit={handlePasswordChange} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C574E]">
              Kata Sandi Saat Ini
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full border border-[#D8CFC0] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C574E]">
              Kata Sandi Baru (min. 8 karakter, huruf &amp; angka)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full border border-[#D8CFC0] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingPw}
            className="bg-[#1C4B3A] px-5 py-2.5 text-xs font-semibold text-[#FFFDF8] hover:bg-[#14382B] disabled:opacity-60"
          >
            {savingPw ? "Memperbarui..." : "Perbarui Kata Sandi"}
          </button>
        </form>
      </section>

      {/* Active Sessions */}
      <section className="border border-[#E2DACB] bg-[#FFFDF8] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#1A1916]">
            <Laptop className="h-4 w-4 text-[#1C4B3A]" /> Sesi Aktif ({sessions.length})
          </h2>
          <button
            type="button"
            onClick={handleRevokeOthers}
            className="border border-[#D8CFC0] px-3 py-1.5 text-xs font-medium text-[#1A1916] hover:border-[#B1362D] hover:text-[#B1362D]"
          >
            Keluar dari Semua Perangkat Lain
          </button>
        </div>

        {sessionMsg && (
          <p className="mt-3 text-xs text-[#1C6748]">{sessionMsg}</p>
        )}

        <div className="mt-4 divide-y divide-[#E2DACB]">
          {sessions.map((s) => (
            <div key={s.id} className="py-3 text-xs">
              <p className="font-medium text-[#1A1916] truncate">
                {s.userAgent || "Perangkat Browser"}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#8A8377]">
                IP: {s.ipAddress || "-"} · Masuk:{" "}
                {new Date(s.createdAt).toLocaleString("id-ID")}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Delete Account */}
      <section className="border border-[#E4A6A0] bg-[#FAE9E7]/60 p-6">
        <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-[#B1362D]">
          <Trash2 className="h-4 w-4" /> Hapus Akun Permanen
        </h2>
        <p className="mt-1.5 text-xs text-[#7B2822]">
          Seluruh profil, riwayat harian, dan sesi Anda akan dihapus permanen dari
          database dan tidak dapat dipulihkan.
        </p>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mt-4 border border-[#B1362D] px-4 py-2 text-xs font-semibold text-[#B1362D] hover:bg-[#B1362D] hover:text-[#FFFDF8]"
          >
            Hapus Akun Saya
          </button>
        ) : (
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="bg-[#B1362D] px-4 py-2 text-xs font-semibold text-[#FFFDF8]"
            >
              Ya, Hapus Permanen Sekarang
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="border border-[#D8CFC0] bg-[#FFFDF8] px-4 py-2 text-xs font-medium text-[#1A1916]"
            >
              Batal
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
