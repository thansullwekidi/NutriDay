"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
  Users,
  Activity,
  Database,
  Mail,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  XCircle,
  KeyRound,
  LogOut,
  Search,
  Utensils,
  Scale,
  Server,
  Clock,
  ShieldAlert,
} from "lucide-react";
import {
  SLOT_LABELS,
  type DietMode,
  type HydratedMeal,
  type MacroTotals,
  type SlotType,
} from "@/lib/nutrition";
import { UserAvatar } from "@/components/UserAvatar";

interface IngredientItem {
  id: string;
  name: string;
  category: string;
  kcal100g: number;
  protein100g: number;
  carbs100g: number;
  fat100g: number;
  fiber100g: number;
  stateType: "raw" | "cooked";
  allergenTags: string[];
  sourceRef: string;
}

type AdminMeal = HydratedMeal & { baseMacros: MacroTotals };

interface AdminOverviewData {
  kpis: {
    totalUsers: number;
    verifiedUsers: number;
    unverifiedUsers: number;
    googleUsers: number;
    activeSessions: number;
    totalPlans: number;
    totalWeightLogs: number;
    publishedMeals: number;
    customMeals: number;
    totalIngredients: number;
    dietDistribution: { bulking: number; cutting: number; healthy: number };
  };
  systemHealth: {
    dbOnline: boolean;
    dbLatencyMs: number;
    googleOAuthEnabled: boolean;
    emailProviderEnabled: boolean;
    smtpSender: string | null;
    jwtConfigured: boolean;
    appUrl: string;
    environment: string;
  };
  users: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl?: string | null;
    role: "user" | "admin";
    emailVerifiedAt: string | null;
    authMethod: string;
    createdAt: string;
    isCurrentAdmin: boolean;
    activeSessions: number;
    planCount: number;
    profile: {
      dietMode: string;
      targetKcal: number;
      weightKg: number;
      targetWeightKg: number;
      allergens: string[];
    } | null;
  }[];
  sessions: {
    id: string;
    userId: string;
    userEmail: string;
    userName: string;
    ipAddress: string;
    userAgent: string;
    status: "active" | "revoked" | "expired";
    createdAt: string;
    expiresAt: string;
    revokedAt: string | null;
  }[];
  emailLogs: {
    id: string;
    type: "email_verify" | "password_reset";
    userEmail: string;
    userName: string;
    status: "used" | "pending" | "expired";
    createdAt: string;
    usedAt: string | null;
    expiresAt: string;
  }[];
  recentPlans: {
    id: string;
    planDate: string;
    userEmail: string;
    userName: string;
    dietMode: string;
    targetKcal: number;
    waterMlConsumed: number;
    totalItems: number;
    consumedItems: number;
  }[];
  recentWeights: {
    id: string;
    logDate: string;
    userEmail: string;
    userName: string;
    weightKg: number;
    note: string | null;
  }[];
}

type AdminTab = "overview" | "users" | "logs" | "activity" | "meals" | "ingredients";

function formatDateTime(iso: string | null): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function shortUA(ua: string): string {
  if (!ua || ua === "-") return "Tidak diketahui";
  if (/android/i.test(ua)) return "Android Mobile";
  if (/iphone|ipad/i.test(ua)) return "iOS Mobile";
  if (/edg\//i.test(ua)) return "Edge Desktop";
  if (/chrome/i.test(ua)) return "Chrome Desktop";
  if (/firefox/i.test(ua)) return "Firefox Desktop";
  if (/safari/i.test(ua)) return "Safari Desktop";
  return ua.slice(0, 36);
}

const INFRA_LINKS = [
  {
    group: "Supabase Database",
    items: [
      {
        label: "Table Editor",
        url: "https://supabase.com/dashboard/project/ifnsxlgfzrsfgwnxyffl/editor",
      },
      {
        label: "SQL Editor",
        url: "https://supabase.com/dashboard/project/ifnsxlgfzrsfgwnxyffl/sql",
      },
      {
        label: "Postgres Logs",
        url: "https://supabase.com/dashboard/project/ifnsxlgfzrsfgwnxyffl/logs/explorer",
      },
    ],
  },
  {
    group: "Vercel Hosting",
    items: [
      {
        label: "Runtime API Logs",
        url: "https://vercel.com/sulthanfajrirb/nutriday/logs",
      },
      {
        label: "Deployments",
        url: "https://vercel.com/sulthanfajrirb/nutriday/deployments",
      },
      {
        label: "Environment Vars",
        url: "https://vercel.com/sulthanfajrirb/nutriday/settings/environment-variables",
      },
    ],
  },
  {
    group: "Gmail & GitHub",
    items: [
      {
        label: "Gmail Terkirim (Sent)",
        url: "https://mail.google.com/mail/u/1/#sent",
      },
      {
        label: "GitHub Repo",
        url: "https://github.com/thansullwekidi/NutriDay",
      },
    ],
  },
];

export default function AdminControlCenterPage() {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [meals, setMeals] = useState<AdminMeal[]>([]);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // User search/filter
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<"all" | "verified" | "unverified" | "admin">("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  // New Ingredient form
  const [ingName, setIngName] = useState("");
  const [ingCategory, setIngCategory] = useState("protein");
  const [ingKcal, setIngKcal] = useState(150);
  const [ingProtein, setIngProtein] = useState(20);
  const [ingCarbs, setIngCarbs] = useState(5);
  const [ingFat, setIngFat] = useState(5);
  const [ingState, setIngState] = useState<"raw" | "cooked">("raw");
  const [ingAllergens, setIngAllergens] = useState("");

  // New Meal form
  const [mealTitle, setMealTitle] = useState("");
  const [mealSlug, setMealSlug] = useState("");
  const [mealSlot, setMealSlot] = useState<SlotType>("lunch");
  const [mealPrep, setMealPrep] = useState(20);
  const [mealModes, setMealModes] = useState<DietMode[]>(["healthy"]);
  const [mealInstruction, setMealInstruction] = useState("");
  const [mealCoachTip, setMealCoachTip] = useState("");
  const [mealRows, setMealRows] = useState<
    {
      ingredientId: string;
      defaultGrams: number;
      urtLabel: string;
      macroRole: "carb" | "protein" | "veggie" | "fat_sauce";
    }[]
  >([]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  }

  async function loadAll(silent = false) {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [oRes, mRes, iRes] = await Promise.all([
        fetch("/api/admin/overview", { cache: "no-store" }),
        fetch("/api/admin/meals", { cache: "no-store" }),
        fetch("/api/admin/ingredients", { cache: "no-store" }),
      ]);

      if (oRes.status === 403 || mRes.status === 403 || iRes.status === 403) {
        setError("Akses ditolak. Halaman ini khusus untuk pengguna dengan role Admin.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const [oJson, mJson, iJson] = await Promise.all([
        oRes.json(),
        mRes.json(),
        iRes.json(),
      ]);

      if (!oRes.ok) {
        setError(oJson.error || "Gagal memuat data pusat kontrol admin.");
      } else {
        setOverview(oJson);
      }

      setMeals(mJson.meals || []);
      setIngredients(iJson.ingredients || []);

      if (iJson.ingredients?.length > 0 && mealRows.length === 0) {
        setMealRows([
          {
            ingredientId: iJson.ingredients[0].id,
            defaultGrams: 150,
            urtLabel: "1 porsi",
            macroRole: "protein",
          },
        ]);
      }
    } catch {
      setError("Koneksi gagal saat memuat data Admin.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredUsers = useMemo(() => {
    const list = overview?.users || [];
    const q = userSearch.trim().toLowerCase();
    return list.filter((u) => {
      if (userFilter === "verified" && !u.emailVerifiedAt) return false;
      if (userFilter === "unverified" && u.emailVerifiedAt) return false;
      if (userFilter === "admin" && u.role !== "admin") return false;
      if (
        q &&
        !u.email.toLowerCase().includes(q) &&
        !u.fullName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [overview, userSearch, userFilter]);

  async function handleUserAction(
    userId: string,
    payload: { role?: "user" | "admin"; verifyEmail?: boolean; revokeSessions?: boolean },
    successMsg: string
  ) {
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal memperbarui pengguna.");
      } else {
        showToast(successMsg);
        await loadAll(true);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteUser(userId: string, email: string) {
    if (!window.confirm(`Hapus permanen akun ${email} beserta seluruh data rencananya?`)) {
      return;
    }
    setBusyId(userId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menghapus pengguna.");
      } else {
        showToast(`Akun ${email} berhasil dihapus.`);
        await loadAll(true);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    setBusyId(sessionId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/sessions/${sessionId}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal mencabut sesi.");
      } else {
        showToast("Sesi login berhasil dicabut seketika.");
        await loadAll(true);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateIngredient(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/ingredients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: ingName,
        category: ingCategory,
        kcal100g: Number(ingKcal),
        protein100g: Number(ingProtein),
        carbs100g: Number(ingCarbs),
        fat100g: Number(ingFat),
        stateType: ingState,
        allergenTags: ingAllergens
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        sourceRef: "TKPI",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error);
      return;
    }
    setIngName("");
    setIngAllergens("");
    showToast("Bahan makanan baru ditambahkan.");
    await loadAll(true);
  }

  async function handleCreateMeal(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/admin/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: mealTitle,
        slug: mealSlug,
        slotType: mealSlot,
        dietModes: mealModes,
        prepTimeMin: Number(mealPrep),
        budgetTier: "standard",
        instructions: mealInstruction
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        coachTip: mealCoachTip || null,
        ingredients: mealRows.map((r) => ({
          ...r,
          defaultGrams: Number(r.defaultGrams),
          isScalable: r.macroRole === "carb" || r.macroRole === "protein",
        })),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error);
      return;
    }
    setMealTitle("");
    setMealSlug("");
    setMealInstruction("");
    setMealCoachTip("");
    showToast("Resep baru berhasil disimpan ke katalog.");
    await loadAll(true);
  }

  async function togglePublish(meal: AdminMeal) {
    await fetch(`/api/admin/meals/${meal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !meal.isPublished }),
    });
    showToast(meal.isPublished ? "Resep disembunyikan." : "Resep diterbitkan.");
    await loadAll(true);
  }

  async function handleDeleteMeal(id: string) {
    if (!window.confirm("Hapus resep ini dari katalog?")) return;
    const res = await fetch(`/api/admin/meals/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const j = await res.json();
      setError(j.error);
      return;
    }
    showToast("Resep berhasil dihapus.");
    await loadAll(true);
  }

  const tabs: { id: AdminTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: "overview", label: "Ringkasan & Sistem", icon: Server },
    { id: "users", label: "Pengguna", icon: Users, badge: overview?.kpis.totalUsers },
    { id: "logs", label: "Log Sesi & Email", icon: KeyRound, badge: overview?.kpis.activeSessions },
    { id: "activity", label: "Aktivitas & Berat", icon: Activity },
    { id: "meals", label: "Katalog Resep", icon: Utensils, badge: meals.length },
    { id: "ingredients", label: "Bahan TKPI", icon: Database, badge: ingredients.length },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="card-fresh rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#047857]">
              <ShieldCheck className="h-3.5 w-3.5" /> Pusat Kontrol Admin · Full Akses
            </div>
            <h1 className="mt-2 text-2xl font-bold text-[#111827] sm:text-3xl">
              Dashboard Owner NutriDay
            </h1>
            <p className="mt-1 text-sm text-[#52606D]">
              Pantau pengguna, sesi login real-time, log email verifikasi, aktivitas nutrisi, status sistem, serta katalog menu &amp; bahan dari satu tempat.
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => loadAll(true)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Menyegarkan..." : "Segarkan Data"}
          </button>
        </div>

        {/* Unified Navigation Tabs */}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-[#E5EAE6] pt-4">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-[#0F5C43] text-white shadow-sm"
                    : "border border-[#D4DDD6] bg-white text-[#334155] hover:border-[#10B981]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
                {typeof t.badge === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active ? "bg-white/20 text-white" : "bg-[#F1F5F3] text-[#475569]"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {toast && (
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-xs font-semibold text-[#047857]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#B91C1C]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card-fresh h-28 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : tab === "overview" && overview ? (
        <div className="mt-6 space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: "Total Pengguna",
                value: overview.kpis.totalUsers,
                sub: `${overview.kpis.verifiedUsers} terverifikasi · ${overview.kpis.googleUsers} Google`,
                icon: Users,
                accent: "text-[#0F5C43] bg-[#ECFDF5]",
              },
              {
                label: "Sesi Login Aktif",
                value: overview.kpis.activeSessions,
                sub: `${overview.sessions.length} riwayat sesi terbaru`,
                icon: KeyRound,
                accent: "text-[#0369A1] bg-[#E0F2FE]",
              },
              {
                label: "Katalog & Custom",
                value: overview.kpis.publishedMeals,
                sub: `+ ${overview.kpis.customMeals} menu custom privat · ${overview.kpis.totalIngredients} bahan`,
                icon: Utensils,
                accent: "text-[#B45309] bg-[#FEF3C7]",
              },
              {
                label: "Rencana & Timbang",
                value: overview.kpis.totalPlans,
                sub: `${overview.kpis.totalWeightLogs} catatan berat mingguan`,
                icon: Scale,
                accent: "text-[#6D28D9] bg-[#F3E8FF]",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.label} className="card-fresh rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#52606D]">{card.label}</span>
                    <span className={`rounded-xl p-2 ${card.accent}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className="mt-3 font-mono text-3xl font-bold text-[#111827] tabular-nums">
                    {card.value}
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B]">{card.sub}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* System Integration Health */}
            <div className="card-fresh rounded-3xl p-6 lg:col-span-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                <Server className="h-4 w-4 text-[#0F5C43]" />
                Status Kesehatan &amp; Integrasi Sistem
              </h2>
              <div className="mt-4 space-y-3 text-xs">
                {[
                  {
                    label: "Supabase PostgreSQL (RLS Aktif)",
                    ok: overview.systemHealth.dbOnline,
                    detail: `Online · Latensi ${overview.systemHealth.dbLatencyMs} ms`,
                  },
                  {
                    label: "Google OAuth 2.0 (Login Gmail Asli)",
                    ok: overview.systemHealth.googleOAuthEnabled,
                    detail: overview.systemHealth.googleOAuthEnabled
                      ? "Aktif (Production)"
                      : "Belum dikonfigurasi",
                  },
                  {
                    label: "Gmail SMTP (Verifikasi & Reset Sandi)",
                    ok: overview.systemHealth.emailProviderEnabled,
                    detail: overview.systemHealth.emailProviderEnabled
                      ? `Aktif (${overview.systemHealth.smtpSender || "SMTP"})`
                      : "Belum dikonfigurasi",
                  },
                  {
                    label: "JWT Secret & Keamanan Sesi",
                    ok: overview.systemHealth.jwtConfigured,
                    detail: `Environment: ${overview.systemHealth.environment}`,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5EAE6] bg-[#F8FAF8] px-4 py-3"
                  >
                    <div>
                      <p className="font-semibold text-[#111827]">{item.label}</p>
                      <p className="text-[11px] text-[#64748B]">{item.detail}</p>
                    </div>
                    {item.ok ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#047857]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Aktif
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-bold text-[#B91C1C]">
                        <XCircle className="h-3.5 w-3.5" /> Nonaktif
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* Diet Mode Distribution */}
              <div className="mt-5 border-t border-[#E5EAE6] pt-4">
                <p className="text-xs font-bold text-[#334155]">Distribusi Mode Diet Pengguna</p>
                <div className="mt-2.5 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl bg-[#ECFDF5] p-3">
                    <p className="font-mono text-lg font-bold text-[#047857]">
                      {overview.kpis.dietDistribution.bulking}
                    </p>
                    <p className="text-[11px] font-medium text-[#065F46]">Bulking</p>
                  </div>
                  <div className="rounded-xl bg-[#FFF7ED] p-3">
                    <p className="font-mono text-lg font-bold text-[#C2410C]">
                      {overview.kpis.dietDistribution.cutting}
                    </p>
                    <p className="text-[11px] font-medium text-[#9A3412]">Cutting</p>
                  </div>
                  <div className="rounded-xl bg-[#EFF6FF] p-3">
                    <p className="font-mono text-lg font-bold text-[#1D4ED8]">
                      {overview.kpis.dietDistribution.healthy}
                    </p>
                    <p className="text-[11px] font-medium text-[#1E40AF]">Harian Sehat</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Infrastructure Quick Access */}
            <div className="card-fresh rounded-3xl p-6 lg:col-span-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
                <ExternalLink className="h-4 w-4 text-[#0F5C43]" />
                Pintasan Cepat Infrastruktur (1 Klik)
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Akses cepat ke dashboard Vercel, Supabase, Gmail Sent, dan GitHub bila Anda butuh inspeksi build logs atau SQL mentah.
              </p>

              <div className="mt-4 space-y-4">
                {INFRA_LINKS.map((group) => (
                  <div key={group.group}>
                    <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      {group.group}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.items.map((link) => (
                        <a
                          key={link.label}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4DDD6] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] transition hover:border-[#10B981] hover:text-[#0F5C43]"
                        >
                          <span>{link.label}</span>
                          <ExternalLink className="h-3 w-3 text-[#94A3B8]" />
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : tab === "users" && overview ? (
        <div className="card-fresh mt-6 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-[#111827]">
                Daftar Pengguna ({filteredUsers.length})
              </h2>
              <p className="text-xs text-[#64748B]">
                Kelola akun terdaftar, status verifikasi email, role admin, pencabutan sesi, dan profil nutrisi.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama / email..."
                  className="rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] py-2 pl-8 pr-3 text-xs text-[#111827] focus:border-[#10B981] focus:outline-none"
                />
              </div>
              <select
                value={userFilter}
                onChange={(e) =>
                  setUserFilter(e.target.value as "all" | "verified" | "unverified" | "admin")
                }
                className="rounded-xl border border-[#D4DDD6] bg-white px-3 py-2 text-xs font-medium text-[#334155]"
              >
                <option value="all">Semua</option>
                <option value="verified">Terverifikasi</option>
                <option value="unverified">Belum Verifikasi</option>
                <option value="admin">Khusus Admin</option>
              </select>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5EAE6] text-[11px] font-bold uppercase text-[#64748B]">
                  <th className="pb-3 pr-3">Pengguna</th>
                  <th className="pb-3 pr-3">Status &amp; Login</th>
                  <th className="pb-3 pr-3">Profil Nutrisi</th>
                  <th className="pb-3 pr-3">Sesi / Daftar</th>
                  <th className="pb-3 text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAE6]">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="align-top">
                    <td className="py-3.5 pr-3">
                      <div className="flex items-start gap-2.5">
                        <UserAvatar
                          name={u.fullName}
                          avatarUrl={u.avatarUrl}
                          size="md"
                          className="mt-0.5 border border-[#D4DDD6]"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-[#111827]">{u.fullName}</p>
                            {u.role === "admin" && (
                              <span className="rounded-full bg-[#0F5C43] px-2 py-0.5 text-[10px] font-bold text-white">
                                ADMIN
                              </span>
                            )}
                            {u.isCurrentAdmin && (
                              <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-semibold text-[#0369A1]">
                                Anda
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-mono text-[11px] text-[#52606D]">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-3">
                      {u.emailVerifiedAt ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                          <CheckCircle2 className="h-3 w-3" /> Terverifikasi
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                          <Clock className="h-3 w-3" /> Belum Verifikasi
                        </span>
                      )}
                      <p className="mt-1 text-[11px] text-[#64748B]">{u.authMethod}</p>
                    </td>
                    <td className="py-3.5 pr-3">
                      {u.profile ? (
                        <div>
                          <p className="font-semibold capitalize text-[#111827]">
                            {u.profile.dietMode} ·{" "}
                            <span className="font-mono">{u.profile.targetKcal} kkal</span>
                          </p>
                          <p className="font-mono text-[11px] text-[#64748B]">
                            BB {u.profile.weightKg} → {u.profile.targetWeightKg} kg
                          </p>
                        </div>
                      ) : (
                        <span className="text-[#94A3B8]">Belum setup profil</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-3">
                      <p className="font-mono text-[11px] font-semibold text-[#111827]">
                        {u.activeSessions} sesi aktif
                      </p>
                      <p className="text-[11px] text-[#64748B]">{formatDateTime(u.createdAt)}</p>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {!u.emailVerifiedAt && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() =>
                              handleUserAction(
                                u.id,
                                { verifyEmail: true },
                                `Email ${u.email} diverifikasi manual.`
                              )
                            }
                            className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#047857] hover:opacity-90 disabled:opacity-50"
                          >
                            Verifikasi
                          </button>
                        )}
                        {!u.isCurrentAdmin && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() =>
                              handleUserAction(
                                u.id,
                                { role: u.role === "admin" ? "user" : "admin" },
                                `Role ${u.email} diubah menjadi ${u.role === "admin" ? "user" : "admin"}.`
                              )
                            }
                            className="rounded-lg border border-[#D4DDD6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:border-[#10B981] disabled:opacity-50"
                          >
                            {u.role === "admin" ? "Jadikan User" : "Jadikan Admin"}
                          </button>
                        )}
                        {u.activeSessions > 0 && !u.isCurrentAdmin && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() =>
                              handleUserAction(
                                u.id,
                                { revokeSessions: true },
                                `Semua sesi ${u.email} telah dicabut.`
                              )
                            }
                            title="Cabut semua sesi login user ini"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-semibold text-[#B45309] disabled:opacity-50"
                          >
                            <LogOut className="h-3 w-3" /> Keluarkan
                          </button>
                        )}
                        {!u.isCurrentAdmin && (
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleDeleteUser(u.id, u.email)}
                            title="Hapus akun pengguna"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C] disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" /> Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "logs" && overview ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Active & Historical Sessions */}
          <div className="card-fresh rounded-3xl p-6 lg:col-span-7">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <KeyRound className="h-4 w-4 text-[#0F5C43]" />
              Log Sesi Login ({overview.sessions.length} terbaru)
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Pantau IP, perangkat, dan status sesi. Cabut sesi kapan saja untuk logout instan.
            </p>
            <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
              {overview.sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5EAE6] bg-[#F8FAF8] px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-[#111827]">{s.userEmail}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          s.status === "active"
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : s.status === "revoked"
                            ? "bg-[#FEF2F2] text-[#B91C1C]"
                            : "bg-[#F1F5F9] text-[#64748B]"
                        }`}
                      >
                        {s.status === "active"
                          ? "AKTIF"
                          : s.status === "revoked"
                          ? "DICABUT"
                          : "KEDALUWARSA"}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#52606D]">
                      IP {s.ipAddress} · {shortUA(s.userAgent)} · {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  {s.status === "active" && (
                    <button
                      type="button"
                      disabled={busyId === s.id}
                      onClick={() => handleRevokeSession(s.id)}
                      className="rounded-xl border border-[#FECACA] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50"
                    >
                      Cabut Sesi
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Email Verification & Password Reset Logs */}
          <div className="card-fresh rounded-3xl p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <Mail className="h-4 w-4 text-[#0F5C43]" />
              Log Email Verifikasi &amp; Reset ({overview.emailLogs.length})
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              Riwayat tautan keamanan yang dikirim ke email pengguna (token rahasia tidak pernah ditampilkan).
            </p>
            <div className="mt-4 max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
              {overview.emailLogs.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-[#D4DDD6] p-6 text-center text-xs text-[#94A3B8]">
                  Belum ada log pengiriman email verifikasi atau reset sandi.
                </p>
              ) : (
                overview.emailLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-[#E5EAE6] bg-[#F8FAF8] px-4 py-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111827]">
                        {log.type === "email_verify" ? "Verifikasi Email" : "Reset Kata Sandi"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          log.status === "used"
                            ? "bg-[#ECFDF5] text-[#047857]"
                            : log.status === "pending"
                            ? "bg-[#FEF3C7] text-[#B45309]"
                            : "bg-[#F1F5F9] text-[#64748B]"
                        }`}
                      >
                        {log.status === "used"
                          ? "TERPAKAI"
                          : log.status === "pending"
                          ? "MENUNGGU"
                          : "KEDALUWARSA"}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#52606D]">{log.userEmail}</p>
                    <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                      Dikirim: {formatDateTime(log.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : tab === "activity" && overview ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Daily Plans */}
          <div className="card-fresh rounded-3xl p-6 lg:col-span-7">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <Activity className="h-4 w-4 text-[#0F5C43]" />
              Aktivitas Rencana Makan &amp; Air Terbaru
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5EAE6] text-[11px] font-bold uppercase text-[#64748B]">
                    <th className="pb-2.5 pr-3">Tanggal</th>
                    <th className="pb-2.5 pr-3">Pengguna</th>
                    <th className="pb-2.5 pr-3">Mode &amp; Target</th>
                    <th className="pb-2.5 pr-3">Dimakan</th>
                    <th className="pb-2.5">Air</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAE6]">
                  {overview.recentPlans.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#94A3B8]">
                        Belum ada aktivitas rencana harian.
                      </td>
                    </tr>
                  ) : (
                    overview.recentPlans.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-3 font-mono text-[11px] font-semibold">
                          {p.planDate}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[#111827]">{p.userName}</p>
                          <p className="font-mono text-[10px] text-[#64748B]">{p.userEmail}</p>
                        </td>
                        <td className="py-3 pr-3 capitalize">
                          {p.dietMode} · <span className="font-mono">{p.targetKcal} kkal</span>
                        </td>
                        <td className="py-3 pr-3 font-mono">
                          {p.consumedItems}/{p.totalItems} slot
                        </td>
                        <td className="py-3 font-mono text-[#0369A1]">{p.waterMlConsumed} ml</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Weight Logs */}
          <div className="card-fresh rounded-3xl p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <Scale className="h-4 w-4 text-[#0F5C43]" />
              Log Timbang Berat Terbaru
            </h2>
            <div className="mt-4 space-y-2.5">
              {overview.recentWeights.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-[#D4DDD6] p-6 text-center text-xs text-[#94A3B8]">
                  Belum ada catatan timbang berat badan.
                </p>
              ) : (
                overview.recentWeights.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5EAE6] bg-[#F8FAF8] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#111827]">{w.userName}</p>
                      <p className="font-mono text-[11px] text-[#64748B]">
                        {w.logDate} · {w.userEmail}
                      </p>
                      {w.note && <p className="mt-0.5 text-[11px] text-[#475569]">{w.note}</p>}
                    </div>
                    <span className="rounded-xl bg-[#ECFDF5] px-3 py-1.5 font-mono text-sm font-bold text-[#047857]">
                      {w.weightKg} kg
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : tab === "meals" ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Create Meal Form */}
          <form
            onSubmit={handleCreateMeal}
            className="card-fresh space-y-4 rounded-3xl p-6 lg:col-span-5"
          >
            <h2 className="text-lg font-bold text-[#111827]">Tambah Resep Baru</h2>
            <input
              type="text"
              required
              placeholder="Judul Resep"
              value={mealTitle}
              onChange={(e) => {
                setMealTitle(e.target.value);
                setMealSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                );
              }}
              className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              required
              placeholder="slug-resep"
              value={mealSlug}
              onChange={(e) => setMealSlug(e.target.value)}
              className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 font-mono text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={mealSlot}
                onChange={(e) => setMealSlot(e.target.value as SlotType)}
                className="rounded-xl border border-[#D4DDD6] bg-white px-3 py-2.5 text-sm"
              >
                {(Object.keys(SLOT_LABELS) as SlotType[]).map((s) => (
                  <option key={s} value={s}>
                    {SLOT_LABELS[s]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={mealPrep}
                onChange={(e) => setMealPrep(Number(e.target.value))}
                placeholder="Waktu (mnt)"
                className="rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3 py-2.5 font-mono text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(["bulking", "cutting", "healthy"] as DietMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    setMealModes((prev) =>
                      prev.includes(m)
                        ? prev.length > 1
                          ? prev.filter((x) => x !== m)
                          : prev
                        : [...prev, m]
                    )
                  }
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold capitalize ${
                    mealModes.includes(m)
                      ? "border-[#0F5C43] bg-[#0F5C43] text-white"
                      : "border-[#D4DDD6] bg-white text-[#475569]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="space-y-2 border-t border-[#E5EAE6] pt-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Komposisi Bahan</span>
                <button
                  type="button"
                  onClick={() =>
                    ingredients[0] &&
                    setMealRows((r) => [
                      ...r,
                      {
                        ingredientId: ingredients[0].id,
                        defaultGrams: 100,
                        urtLabel: "1 porsi",
                        macroRole: "carb",
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[#0F5C43]"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Bahan
                </button>
              </div>
              {mealRows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5">
                  <select
                    value={row.ingredientId}
                    onChange={(e) =>
                      setMealRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, ingredientId: e.target.value } : r
                        )
                      )
                    }
                    className="col-span-6 rounded-lg border border-[#D4DDD6] bg-white px-2 py-1.5 text-xs"
                  >
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={row.defaultGrams}
                    onChange={(e) =>
                      setMealRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, defaultGrams: Number(e.target.value) } : r
                        )
                      )
                    }
                    className="col-span-3 rounded-lg border border-[#D4DDD6] bg-[#F8FAF8] px-2 py-1.5 font-mono text-xs"
                  />
                  <select
                    value={row.macroRole}
                    onChange={(e) =>
                      setMealRows((prev) =>
                        prev.map((r, i) =>
                          i === idx
                            ? {
                                ...r,
                                macroRole: e.target.value as
                                  | "carb"
                                  | "protein"
                                  | "veggie"
                                  | "fat_sauce",
                              }
                            : r
                        )
                      )
                    }
                    className="col-span-3 rounded-lg border border-[#D4DDD6] bg-white px-1.5 py-1.5 font-mono text-[10px]"
                  >
                    <option value="protein">protein</option>
                    <option value="carb">carb</option>
                    <option value="veggie">veggie</option>
                    <option value="fat_sauce">fat_sauce</option>
                  </select>
                </div>
              ))}
            </div>

            <textarea
              required
              rows={3}
              placeholder="Langkah memasak (satu baris per langkah)"
              value={mealInstruction}
              onChange={(e) => setMealInstruction(e.target.value)}
              className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] p-3 text-xs"
            />
            <input
              type="text"
              placeholder="Coach tip / substitusi ekonomis (opsional)"
              value={mealCoachTip}
              onChange={(e) => setMealCoachTip(e.target.value)}
              className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 text-xs"
            />

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] py-3 text-xs font-semibold text-white shadow-sm"
            >
              Simpan Resep ke Katalog
            </button>
          </form>

          {/* Meal List */}
          <div className="card-fresh overflow-hidden rounded-3xl lg:col-span-7">
            <div className="max-h-[680px] divide-y divide-[#E5EAE6] overflow-y-auto">
              {meals.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#64748B]">
                        {SLOT_LABELS[m.slotType]}
                      </span>
                      {m.dietModes.map((dm) => (
                        <span
                          key={dm}
                          className="rounded-full bg-[#F1F5F3] px-2 py-0.5 text-[10px] font-semibold capitalize text-[#334155]"
                        >
                          {dm}
                        </span>
                      ))}
                      {!m.isPublished && (
                        <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 font-mono text-[9px] font-bold text-[#B45309]">
                          PRIVAT / DRAFT
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-[#111827]">{m.title}</p>
                    <p className="font-mono text-[11px] text-[#52606D]">
                      {m.baseMacros.kcal} kkal · P {m.baseMacros.protein}g · K{" "}
                      {m.baseMacros.carbs}g · L {m.baseMacros.fat}g ({m.ingredients.length}{" "}
                      bahan)
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => togglePublish(m)}
                      title={m.isPublished ? "Sembunyikan" : "Terbitkan"}
                      className="rounded-xl border border-[#D4DDD6] p-2 text-[#52606D] hover:border-[#10B981]"
                    >
                      {m.isPublished ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeal(m.id)}
                      title="Hapus resep"
                      className="rounded-xl border border-[#FECACA] p-2 text-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateIngredient}
            className="card-fresh space-y-3 rounded-3xl p-6 lg:col-span-4"
          >
            <h2 className="text-lg font-bold text-[#111827]">Tambah Bahan TKPI</h2>
            <input
              type="text"
              required
              placeholder="Nama bahan (mis. Ikan Tuna Segar)"
              value={ingName}
              onChange={(e) => setIngName(e.target.value)}
              className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={ingCategory}
                onChange={(e) => setIngCategory(e.target.value)}
                className="rounded-xl border border-[#D4DDD6] bg-white px-2.5 py-2 text-xs"
              >
                <option value="protein">protein</option>
                <option value="carb">carb</option>
                <option value="veggie">veggie</option>
                <option value="fruit">fruit</option>
                <option value="dairy">dairy</option>
                <option value="seasoning">seasoning</option>
              </select>
              <select
                value={ingState}
                onChange={(e) => setIngState(e.target.value as "raw" | "cooked")}
                className="rounded-xl border border-[#D4DDD6] bg-white px-2.5 py-2 text-xs"
              >
                <option value="raw">raw (mentah)</option>
                <option value="cooked">cooked (matang)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <label>
                Kkal/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingKcal}
                  onChange={(e) => setIngKcal(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-2.5 py-1.5"
                />
              </label>
              <label>
                Protein/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingProtein}
                  onChange={(e) => setIngProtein(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-2.5 py-1.5"
                />
              </label>
              <label>
                Karbo/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingCarbs}
                  onChange={(e) => setIngCarbs(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-2.5 py-1.5"
                />
              </label>
              <label>
                Lemak/100g
                <input
                  type="number"
                  step="0.1"
                  value={ingFat}
                  onChange={(e) => setIngFat(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-2.5 py-1.5"
                />
              </label>
            </div>
            <input
              type="text"
              placeholder="Tag alergen (pisahkan koma: seafood, gluten)"
              value={ingAllergens}
              onChange={(e) => setIngAllergens(e.target.value)}
              className="w-full rounded-xl border border-[#D4DDD6] bg-[#F8FAF8] px-3.5 py-2.5 font-mono text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-[#0F5C43] to-[#10B981] py-3 text-xs font-semibold text-white shadow-sm"
            >
              Simpan Bahan Baru
            </button>
          </form>

          <div className="card-fresh overflow-x-auto rounded-3xl lg:col-span-8">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5EAE6] font-mono text-[10px] uppercase text-[#64748B]">
                  <th className="px-4 py-3">Bahan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Kkal</th>
                  <th className="px-4 py-3">P / K / L</th>
                  <th className="px-4 py-3">Alergen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAE6]">
                {ingredients.map((ing) => (
                  <tr key={ing.id}>
                    <td className="px-4 py-2.5 font-semibold text-[#111827]">{ing.name}</td>
                    <td className="px-4 py-2.5 font-mono uppercase text-[#64748B]">
                      {ing.stateType}
                    </td>
                    <td className="px-4 py-2.5 font-mono">{ing.kcal100g}</td>
                    <td className="px-4 py-2.5 font-mono text-[#52606D]">
                      {ing.protein100g} / {ing.carbs100g} / {ing.fat100g}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-[#B45309]">
                      {ing.allergenTags.join(", ") || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
