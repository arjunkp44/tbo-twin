"use client";
import clsx from "clsx";
import type { BookingItem, Trip } from "@/lib/types";
import { cancellationPenalty, lastCancellationDate } from "@/lib/engine/policy";
import { dateOnly, fmtDate, fmtDateTime, fmtTime } from "@/lib/engine/time";
import { inr, KindIcon } from "./ui";

export function ItemRow({ item, now, compact }: { item: BookingItem; now?: string; compact?: boolean }) {
  const lcd = lastCancellationDate(item);
  const pen = now ? cancellationPenalty(item, now) : 0;
  return (
    <div className={clsx("flex items-start gap-3 py-2.5", item.status === "cancelled" && "opacity-45 line-through")}>
      <KindIcon kind={item.kind} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold flex items-center gap-2 flex-wrap">
          {item.title}
          {item.partner && <span className="text-[10px] font-bold text-tbo bg-tbo-soft px-1.5 py-0.5 rounded no-underline">PREMIUM PARTNER</span>}
          {item.status === "amended" && <span className="text-[10px] font-bold text-tblue bg-tblue-soft px-1.5 py-0.5 rounded">AMENDED</span>}
          {item.status === "on_hold" && <span className="text-[10px] font-bold text-amber bg-amber-soft px-1.5 py-0.5 rounded">AWAITING PARTNER</span>}
        </div>
        <div className="text-xs text-mute num">
          {item.kind === "hotel" ? `${fmtDateTime(item.start)} → ${fmtDateTime(item.end)} · ${item.nights} nights` : item.kind === "flight" ? `Out ${fmtDateTime(item.start)} → lands ${fmtDateTime(item.end)} · Return ${fmtDateTime(String(item.meta?.returnDep))}` : `${fmtTime(item.start)} – ${fmtTime(item.end)}${item.area ? ` · ${item.area}` : ""}`}
          {" · "}Conf {item.confirmation}
        </div>
        {!compact && (
          <div className="text-xs mt-0.5">
            <span className="text-mute">{item.policy.label}.</span>{" "}
            {lcd ? <span>Free until {fmtDateTime(lcd)}.</span> : <span className="text-red font-semibold">Non-refundable.</span>}
            {now && item.status !== "cancelled" && <span className={clsx("ml-1 font-semibold", pen ? "text-red" : "text-green")}>{pen ? `Penalty now ${inr(pen)}` : "Free to change now"}</span>}
          </div>
        )}
      </div>
      <div className="text-right text-sm num shrink-0">
        <div className="font-semibold">{inr(item.sell)}</div>
        <div className="text-[11px] text-mute">net {inr(item.net)}</div>
      </div>
    </div>
  );
}

export default function Itinerary({ trip, now }: { trip: Trip; now: string }) {
  const core = trip.items.filter((i) => i.kind === "flight" || i.kind === "hotel");
  const byDay = new Map<string, BookingItem[]>();
  for (const i of trip.items.filter((x) => x.kind !== "flight" && x.kind !== "hotel")) {
    const d = dateOnly(i.start);
    byDay.set(d, [...(byDay.get(d) ?? []), i]);
  }
  const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="grid grid-cols-5 gap-4">
      <div className="col-span-2 card p-4 h-fit">
        <div className="label mb-1">Core bookings</div>
        <div className="divide-y divide-line">
          {core.map((i) => (
            <ItemRow key={i.id} item={i} now={now} />
          ))}
        </div>
      </div>
      <div className="col-span-3 card p-4">
        <div className="label mb-1">Day by day</div>
        {days.map(([d, items], n) => (
          <div key={d} className="border-t border-line first:border-t-0 pt-2 mt-2">
            <div className="text-xs font-bold text-tbo">
              Day {n + 1} · {fmtDate(d)}
            </div>
            <div className="divide-y divide-line">
              {items
                .sort((a, b) => a.start.localeCompare(b.start))
                .map((i) => (
                  <ItemRow key={i.id} item={i} now={now} />
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
