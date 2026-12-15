"use client";
import { BedDouble, Car, Landmark, Plane, UtensilsCrossed } from "lucide-react";
import clsx from "clsx";
import type { ItemKind, Zone } from "@/lib/types";
import { ZONE_META } from "@/lib/engine/policy";

export function inr(n: number, signed = false): string {
  const s = `₹${Math.abs(Math.round(n)).toLocaleString("en-IN")}`;
  if (!signed) return n < 0 ? `-${s}` : s;
  return n > 0 ? `+${s}` : n < 0 ? `-${s}` : s;
}

export function ZoneBadge({ zone, large }: { zone: Zone; large?: boolean }) {
  const m = ZONE_META[zone];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full font-bold whitespace-nowrap", large ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-[11px]")} style={{ color: m.color, background: m.bg }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: m.color }} />
      {zone === "done" ? m.label : `${zone[0].toUpperCase()}${zone.slice(1)} · ${m.label}`}
    </span>
  );
}

const ICONS: Record<ItemKind, typeof Plane> = { flight: Plane, hotel: BedDouble, transfer: Car, activity: Landmark, dining: UtensilsCrossed };

export function KindIcon({ kind, size = 16 }: { kind: ItemKind; size?: number }) {
  const Icon = ICONS[kind];
  return (
    <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-soft text-ink shrink-0">
      <Icon size={size} />
    </span>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "tbo" | "green" | "blue" }) {
  return (
    <div className="card p-4">
      <div className="label">{label}</div>
      <div className={clsx("text-2xl font-extrabold mt-1 num", tone === "tbo" && "text-tbo", tone === "green" && "text-green", tone === "blue" && "text-tblue")}>{value}</div>
      {sub && <div className="text-xs text-mute mt-1">{sub}</div>}
    </div>
  );
}

export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between mb-5 gap-4">
      <div>
        <h1 className="text-xl font-extrabold text-ink">{title}</h1>
        {sub && <p className="text-sm text-mute mt-1 max-w-3xl">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
