"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2, ArrowRight } from "lucide-react";
import { usePlannerStore } from "@/store/planner-store";

function VerifyContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const setUser = usePlannerStore((s) => s.setUser);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("Memverifikasi tautan email Anda...");
  const [nextHref, setNextHref] = useState("/setup");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Token verifikasi tidak ditemukan pada tautan.");
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (res.ok) {
          setStatus("ok");
          setMessage(json.message || "Email Anda berhasil diverifikasi.");
          if (json.user) {
            setUser(json.user);
          }
          try {
            const meRes = await fetch("/api/auth/me", { cache: "no-store" });
            const meJson = meRes.ok ? await meRes.json() : null;
            if (meJson?.profile) {
              setNextHref("/planner");
            }
          } catch {}
        } else {
          setStatus("error");
          setMessage(json.error || "Token tidak valid atau sudah kedaluwarsa.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Terjadi gangguan jaringan saat verifikasi.");
      });
  }, [token, setUser]);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="card-fresh rounded-3xl p-8 text-center">
        {status === "loading" && (
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#0F5C43]" />
        )}
        {status === "ok" && (
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#10B981]" />
        )}
        {status === "error" && (
          <XCircle className="mx-auto h-12 w-12 text-[#EF4444]" />
        )}

        <h1 className="mt-4 text-2xl font-bold text-[#111827]">
          {status === "ok"
            ? "Email Terverifikasi!"
            : status === "error"
            ? "Verifikasi Gagal"
            : "Memverifikasi Email"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#52606D]">{message}</p>

        <div className="mt-6">
          {status === "ok" ? (
            <Link
              href={nextHref}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            >
              {nextHref === "/planner" ? "Buka Perencana Harian" : "Lanjut Atur Target Kalori"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : status === "error" ? (
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#D4DDD6] bg-white px-6 py-3 text-sm font-semibold text-[#111827] transition hover:border-[#10B981]"
            >
              Kembali ke Halaman Masuk
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Memuat...</div>}>
      <VerifyContent />
    </Suspense>
  );
}
