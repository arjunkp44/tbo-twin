"use client";
import { use, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import clsx from "clsx";
import { useStore } from "@/lib/store";
import { useTraveller, SHARE_ITEMS } from "@/lib/travellerStore";
import { changeZone, exposure, tripTotals } from "@/lib/engine/policy";
import { fmtDate, fmtShort } from "@/lib/engine/time";
import { inr, ZoneBadge } from "@/components/ui";
import Itinerary from "@/components/Itinerary";
import ChangeDesk from "@/components/ChangeDesk";

export default function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { trips, now, audit } = useStore();
  const share = useTraveller((s) => s.share);
  const trip = trips.find((t) => t.id === id);
  const [tab, setTab] = useState<"desk" | "itinerary" | "log">("desk");
  if (!trip) return <div className="text-sm">Trip not found. <Link href="/" className="text-tbo">Back to board</Link></div>;
  const zone = changeZone(trip, now);
  const tot = tripTotals(trip);
  const log = audit.filter((a) => a.tripId === trip.id);
  const shown = SHARE_ITEMS.filter((s) => share[s.key]).map((s) => s.label.toLowerCase());
  const hidden = SHARE_ITEMS.filter((s) => !share[s.key]).map((s) => s.label.toLowerCase());

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <Link href="/" className="text-xs text-mute hover:text-tbo">← Trip board</Link>
          <h1 className="text-xl font-extrabold mt-1">
            {trip.leadName} · {trip.destination}
          </h1>
          <div className="text-sm text-mute num">
            {trip.id} · {fmtDate(trip.start)} to {fmtShort(trip.end)} · {trip.travellers.filter((t) => t.type === "adult").length} adults{trip.travellers.some((t) => t.type === "child") ? `, children ${trip.travellers.filter((t) => t.type === "child").map((t) => t.age).join(" & ")}` : ""}
          </div>
          {trip.id === "TBOH4821937" && (
            <div className="text-[11px] text-mute mt-1" title="Set by the traveller on their website">
              Traveller shares: <span className="text-ink font-semibold">{shown.join(", ") || "nothing"}</span>
              {hidden.length > 0 && <> · hidden: {hidden.join(", ")}</>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right text-xs">
            <div className="label">Trip value</div>
            <div className="text-lg font-extrabold num">{inr(tot.sell)}</div>
            <div className="text-mute num whitespace-nowrap">margin {inr(tot.margin)} · cancel now costs {inr(exposure(trip, now))}</div>
          </div>
          <ZoneBadge zone={zone} large />
          <Link href={`/traveller/${trip.id}`} target="_blank" className="btn btn-ghost text-xs whitespace-nowrap">
            Traveller view <ExternalLink size={13} />
          </Link>
        </div>
      </div>

      <div className="flex gap-1 border-b border-line mb-4">
        {[
          ["desk", "Change Desk"],
          ["itinerary", "Itinerary and policies"],
          ["log", `Audit log (${log.length})`],
        ].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k as typeof tab)} className={clsx("px-4 py-2 text-sm font-semibold border-b-2 -mb-px", tab === k ? "border-tbo text-tbo" : "border-transparent text-mute hover:text-ink")}>
            {label}
          </button>
        ))}
      </div>

      {tab === "desk" && <ChangeDesk trip={trip} />}
      {tab === "itinerary" && <Itinerary trip={trip} now={now} />}
      {tab === "log" && (
        <div className="card divide-y divide-line">
          {log.length === 0 && <div className="p-4 text-sm text-mute">No actions yet. Every approval, supplier call and AI step is recorded here with who or what did it.</div>}
          {log.map((a) => (
            <div key={a.id} className="p-3 text-sm flex gap-4">
              <div className="w-28 text-xs text-mute num shrink-0">{a.at.replace("T", " ")}</div>
              <div className="w-56 text-xs font-semibold shrink-0">{a.actor}</div>
              <div>
                <div>{a.action}</div>
                {a.detail && <div className="text-xs text-mute">{a.detail}</div>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
