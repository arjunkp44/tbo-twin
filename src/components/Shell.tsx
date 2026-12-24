"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Building2, Clock, Inbox, LayoutGrid, PlusCircle, RotateCcw, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { useTraveller } from "@/lib/travellerStore";
import { AGENCY, AGENT } from "@/lib/data/seed";
import { addDays, addHours, fmtDate, fmtTime } from "@/lib/engine/time";
import clsx from "clsx";

const NAV = [
  { href: "/", label: "Trip board", icon: LayoutGrid },
  { href: "/new", label: "New trip", icon: PlusCircle },
  { href: "/inbox", label: "Change inbox", icon: Inbox },
  { href: "/partner", label: "Hotel partner view", icon: Building2 },
  { href: "/impact", label: "Impact", icon: BarChart3 },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const path = usePathname();
  const { now, setNow, reset, trips } = useStore();
  const [aiMode, setAiMode] = useState<string>("…");
  useEffect(() => {
    setMounted(true);
    const sync = (e: StorageEvent) => {
      if (e.key === "tbo-twin-demo-v1") useStore.persist.rehydrate();
      if (e.key === "tbo-twin-traveller-v1") useTraveller.persist.rehydrate();
    };
    window.addEventListener("storage", sync);
    fetch("/api/ai/status").then((r) => r.json()).then((j) => setAiMode(j.mode)).catch(() => setAiMode("rules"));
    return () => window.removeEventListener("storage", sync);
  }, []);

  // The traveller page is a phone-sized view with no agent chrome.
  if (path.startsWith("/traveller")) return <>{mounted ? children : null}</>;

  // Time jumps follow the trip on screen, so the three Change Clock zones are always one click away.
  const focusId = path.startsWith("/trip/") ? path.split("/")[2] : "TBOH4821937";
  const focus = trips.find((t) => t.id === focusId) ?? trips.find((t) => t.id === "TBOH4821937") ?? trips[0];
  const jumps = focus
    ? [
        { label: "Today (D-120)", now: "2027-01-20T10:00", hint: "Back to the demo's today" },
        { label: "5 days before travel", now: `${addDays(focus.start, -5).slice(0, 10)}T10:00`, hint: `${focus.leadName}: hotel free-cancel has passed` },
        { label: "Travel day", now: addHours(focus.start, -1.75), hint: `${focus.leadName}: 1 h 45 min before departure` },
      ]
    : [];

  const unread = trips.reduce((n, t) => n + (t.messages.at(-1)?.from === "traveller" || t.messages.at(-1)?.from === "system" ? 1 : 0), 0);

  return (
    <div className="min-h-screen flex">
      <aside className="w-60 shrink-0 bg-white border-r border-line flex flex-col">
        <div className="px-5 py-5 border-b border-line">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-tbo tracking-tight">TBO</span>
            <span className="text-2xl font-extrabold text-ink tracking-tight">TWIN</span>
          </div>
          <div className="text-[11px] text-mute mt-0.5">Travel Agent Copilot · prototype</div>
        </div>
        <nav className="p-3 flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} className={clsx("flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold", active ? "bg-tbo-soft text-tbo" : "text-ink hover:bg-soft")}>
                <Icon size={17} />
                {label}
                {href === "/inbox" && mounted && unread > 0 && <span className="ml-auto text-[11px] bg-tbo text-white rounded-full px-1.5">{unread}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto p-4 border-t border-line text-xs text-mute">
          <div className="font-semibold text-ink">{AGENT}</div>
          <div>{AGENCY}</div>
          <div className="mt-3 rounded-md bg-soft p-2 leading-snug">Simulated TBO inventory and supplier APIs. Prices and schedules are mock data.</div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-line flex items-center gap-3 px-5">
          <Clock size={16} className="text-mute" />
          <span className="label">Demo clock</span>
          {mounted && (
            <span className="text-sm font-semibold num">
              {fmtDate(now)}, {fmtTime(now)}
            </span>
          )}
          <div className="flex gap-1.5 ml-2">
            {jumps.map((j) => (
              <button key={j.now} title={j.hint} onClick={() => setNow(j.now)} className={clsx("text-xs px-2.5 py-1 rounded-full border font-semibold", mounted && now === j.now ? "bg-ink text-white border-ink" : "border-line hover:bg-soft")}>
                {j.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className={clsx("flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full", aiMode === "rules" ? "bg-soft text-mute" : "bg-tblue-soft text-tblue")} title="Set AI_PROVIDER and an API key to switch on live AI. Without one, TWIN uses its rule-based parser.">
              <Sparkles size={13} />
              {aiMode === "rules" ? "AI: rules mode (no key)" : `AI: ${aiMode}`}
            </span>
            <button
              className="btn btn-ghost !py-1 !px-2.5 text-xs"
              onClick={() => {
                if (confirm("Reset the demo to its starting state?")) { reset(); useTraveller.getState().resetTraveller(); }
              }}
            >
              <RotateCcw size={13} /> Reset demo
            </button>
          </div>
        </header>
        <main className="flex-1 p-6">{mounted ? children : <div className="text-mute text-sm">Loading…</div>}</main>
      </div>
    </div>
  );
}
