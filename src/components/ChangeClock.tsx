"use client";
import type { Trip } from "@/lib/types";
import { activeItems, lastCancellationDate } from "@/lib/engine/policy";
import { addHours, fmtShort, toMs } from "@/lib/engine/time";

/** Timeline from booking to departure: green until the first free-cancel deadline, amber until 72 h out, red after. */
export default function ChangeClock({ trip, now }: { trip: Trip; now: string }) {
  const start = toMs(trip.createdAt);
  const end = toMs(trip.start);
  const span = Math.max(1, end - start);
  const pos = (t: number) => `${Math.min(100, Math.max(0, ((t - start) / span) * 100))}%`;
  const lcds = activeItems(trip)
    .filter((i) => i.kind === "hotel" || i.kind === "flight")
    .map((i) => ({ label: i.kind === "hotel" ? "Hotel free cancel" : "Flight fee starts", at: lastCancellationDate(i) }))
    .filter((x): x is { label: string; at: string } => !!x.at);
  const firstLcd = Math.min(...lcds.map((l) => toMs(l.at)), end);
  const redFrom = toMs(addHours(trip.start, -72));
  const nowMs = toMs(now);

  return (
    <div className="pt-1 pb-7 pr-8">
      <div className="relative h-3 rounded-full overflow-hidden flex">
        <div style={{ width: pos(firstLcd), background: "#BFE6D1" }} />
        <div style={{ width: `calc(${pos(redFrom)} - ${pos(firstLcd)})`, background: "#F6DFAF" }} />
        <div style={{ flex: 1, background: "#F4C2C2" }} />
      </div>
      <div className="relative h-0">
        {lcds.map((l) => (
          <div key={l.label + l.at} className="absolute top-0 -translate-x-1/2 text-[10px] text-mute text-center w-24 leading-tight" style={{ left: pos(toMs(l.at)) }}>
            <div className="w-px h-2 bg-mute mx-auto" />
            {l.label}
            <div className="num">{fmtShort(l.at)}</div>
          </div>
        ))}
        {nowMs <= end + 1 && (
          <div className="absolute -top-5 -translate-x-1/2 flex flex-col items-center" style={{ left: pos(nowMs) }}>
            <div className="text-[10px] font-bold text-white bg-ink rounded px-1.5">NOW</div>
            <div className="w-0.5 h-4 bg-ink" />
          </div>
        )}
      </div>
      <div className="flex justify-between text-[10px] text-mute mt-12 num">
        <span>Booked {fmtShort(trip.createdAt)}</span>
        <span>Departure {fmtShort(trip.start)}</span>
      </div>
    </div>
  );
}
