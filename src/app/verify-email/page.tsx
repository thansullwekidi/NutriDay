"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

function VerifyContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("Memverifikasi tautan email Anda...");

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
        } else {
          setStatus("error");
          setMessage(json.error || "Token tidak valid atau sudah kedaluwarsa.");
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Terjadi gangguan jaringan saat verifikasi.");
      });
  }, [token]);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="border border-[#E2DACB] bg-[#FFFDF8] p-8 text-center">
        {status === "loading" && (
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#1C4B3A]" />
        )}
        {status === "ok" && (
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#1C6748]" />
        )}
        {status === "error" && (
          <XCircle className="mx-auto h-10 w-10 text-[#B1362D]" />
        )}

        <h1 className="mt-4 font-editorial text-2xl font-semibold text-[#1A1916]">
          {status === "ok"
            ? "Email Terverifikasi"
            : status === "error"
            ? "Verifikasi Gagal"
            : "Memverifikasi Email"}
        </h1>
        <p className="mt-2 text-sm text-[#5C574E]">{message}</p>

        <div className="mt-6">
          <Link
            href="/planner"
            className="inline-block bg-[#1C4B3A] px-6 py-2.5 text-sm font-semibold text-[#FFFDF8]"
          >
            Buka Perencana Harian
          </Link>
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
