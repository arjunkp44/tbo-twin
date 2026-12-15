"use client";
import Link from "next/link";
import { Plane, MessageCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { changeZone } from "@/lib/engine/policy";
import { fmtDateTime } from "@/lib/engine/time";
import { PageTitle, ZoneBadge } from "@/components/ui";

export default function InboxPage() {
  const { trips, now } = useStore();
  const items = trips
    .flatMap((t) => t.messages.filter((m) => m.from === "traveller" || m.from === "system").map((m) => ({ t, m, answered: t.messages.at(-1)?.id !== m.id })))
    .sort((a, b) => b.m.at.localeCompare(a.m.at));
  return (
    <div>
      <PageTitle title="Change inbox" sub="Every traveller message and airline feed event across all bookings, linked to its booking and Change Clock zone. Open one to work it in the Change Desk." />
      <div className="card divide-y divide-line">
        {items.length === 0 && <div className="p-6 text-sm text-mute">No incoming messages yet. Open a trip and simulate a traveller message or an airline feed event.</div>}
        {items.map(({ t, m, answered }) => (
          <Link key={m.id} href={`/trip/${t.id}`} className="flex items-start gap-3 p-4 hover:bg-soft">
            <span className="w-8 h-8 rounded-full bg-soft flex items-center justify-center shrink-0">{m.from === "system" ? <Plane size={15} /> : <MessageCircle size={15} />}</span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-bold">{t.leadName} <span className="text-xs text-mute font-normal num">· {t.id} · {fmtDateTime(m.at)}</span></div>
              <div className="text-sm text-mute truncate">{m.text}</div>
            </div>
            <ZoneBadge zone={changeZone(t, now)} />
            {!answered && <span className="text-[10px] font-bold text-white bg-tbo px-1.5 py-0.5 rounded">NEW</span>}
          </Link>
        ))}
      </div>
    </div>
  );
}
