"use client";

import React from "react";
import type { MacroTotals, SlotType } from "@/lib/nutrition";

interface MealVisualProps {
  title: string;
  slotType: SlotType;
  imageUrl?: string | null;
  macros?: MacroTotals;
  className?: string;
}

const SLOT_PALETTES: Record<
  SlotType,
  { bg: string; glaze: string; rim: string; leaf: string; label: string }
> = {
  breakfast: {
    bg: "#EFE7D8",
    glaze: "#FAF6EE",
    rim: "#C8A464",
    leaf: "#3C6249",
    label: "PAGI",
  },
  lunch: {
    bg: "#E7EAE2",
    glaze: "#F7F8F3",
    rim: "#1C4B3A",
    leaf: "#BF5A36",
    label: "SIANG",
  },
  dinner: {
    bg: "#EAE3DC",
    glaze: "#F8F4EE",
    rim: "#4B443B",
    leaf: "#1C4B3A",
    label: "MALAM",
  },
  snack: {
    bg: "#F0E5DB",
    glaze: "#FBF7F2",
    rim: "#BF5A36",
    leaf: "#4D6D53",
    label: "CAMILAN",
  },
};

export function MealVisual({
  title,
  slotType,
  imageUrl,
  macros,
  className = "h-44 w-full",
}: MealVisualProps) {
  if (imageUrl) {
    return (
      <div className={`relative overflow-hidden bg-[#EFEAE0] ${className}`}>
        <img
          src={imageUrl}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          loading="lazy"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1A1916]/25 via-transparent to-transparent" />
      </div>
    );
  }

  const palette = SLOT_PALETTES[slotType] ?? SLOT_PALETTES.lunch;
  const p = macros?.protein ?? 30;
  const c = macros?.carbs ?? 45;
  const f = macros?.fat ?? 15;
  const totalGrams = Math.max(1, p + c + f);
  const pAngle = (p / totalGrams) * 264;
  const cAngle = (c / totalGrams) * 264;

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center ${className}`}
      style={{ backgroundColor: palette.bg }}
      aria-label={`Ilustrasi sajian ${title}`}
    >
      {/* Subtle linen weave pattern */}
      <svg
        viewBox="0 0 320 200"
        className="h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id={`linen-${slotType}`} width="8" height="8" patternUnits="userSpaceOnUse">
            <path
              d="M 8 0 L 0 0 0 8"
              fill="none"
              stroke="#1A1916"
              strokeOpacity="0.035"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width="320" height="200" fill={palette.bg} />
        <rect width="320" height="200" fill={`url(#linen-${slotType})`} />

        {/* Architectural table grid hairlines */}
        <line x1="24" y1="20" x2="296" y2="20" stroke="#1A1916" strokeOpacity="0.09" strokeWidth="0.75" />
        <line x1="24" y1="180" x2="296" y2="180" stroke="#1A1916" strokeOpacity="0.09" strokeWidth="0.75" />

        {/* Ceramic stoneware plate */}
        <circle cx="160" cy="100" r="64" fill="#1A1916" fillOpacity="0.05" transform="translate(4 5)" />
        <circle cx="160" cy="100" r="62" fill={palette.glaze} stroke="#1A1916" strokeOpacity="0.14" strokeWidth="1" />
        <circle cx="160" cy="100" r="46" fill="none" stroke="#1A1916" strokeOpacity="0.08" strokeWidth="0.8" />

        {/* Macro composition ceramic rim arcs (Protein = Forest, Carbs = Ochre/Terracotta) */}
        <circle
          cx="160"
          cy="100"
          r="53"
          fill="none"
          stroke={palette.rim}
          strokeWidth="3.5"
          strokeDasharray={`${pAngle} 333`}
          strokeLinecap="round"
          transform="rotate(-90 160 100)"
        />
        <circle
          cx="160"
          cy="100"
          r="53"
          fill="none"
          stroke="#C89B4B"
          strokeWidth="2.2"
          strokeDasharray={`${cAngle * 0.7} 333`}
          strokeDashoffset={-pAngle - 8}
          strokeLinecap="round"
          transform="rotate(-90 160 100)"
        />

        {/* Minimalist botanical herb sprig engraving */}
        <g transform="translate(160 100)" fill="none" stroke={palette.leaf} strokeWidth="1.25" strokeLinecap="round">
          <path d="M -14 14 C -4 4, 4 -4, 15 -15" />
          <path d="M -6 6 C -15 3, -16 -6, -8 -10 C -1 -7, -2 1, -6 6 Z" fill={palette.leaf} fillOpacity="0.14" />
          <path d="M 3 -3 C 6 -12, 15 -13, 17 -4 C 12 2, 5 1, 3 -3 Z" fill={palette.leaf} fillOpacity="0.14" />
          <path d="M -1 1 C -2 11, 7 15, 13 8 C 10 1, 3 0, -1 1 Z" fill={palette.rim} fillOpacity="0.12" />
        </g>

        {/* Subtle editorial caption stamp */}
        <text
          x="28"
          y="36"
          fill="#5C574E"
          fontSize="8.5"
          letterSpacing="2.2"
          fontFamily="monospace"
        >
          {palette.label} · TKPI
        </text>
        {macros && (
          <text
            x="292"
            y="170"
            textAnchor="end"
            fill="#1A1916"
            fillOpacity="0.72"
            fontSize="9.5"
            fontFamily="monospace"
          >
            {macros.kcal} kkal · P {Math.round(macros.protein)}g
          </text>
        )}
      </svg>
    </div>
  );
}
