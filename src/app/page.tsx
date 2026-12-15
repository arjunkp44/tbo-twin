"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { changeZone, exposure, nextLcd, tripTotals, ZONE_META } from "@/lib/engine/policy";
import { fmtRelative, fmtShort } from "@/lib/engine/time";
import { inr, PageTitle, ZoneBadge } from "@/components/ui";
import type { Zone } from "@/lib/types";

const ORDER: Zone[] = ["red", "amber", "green", "done"];

export default function Board() {
  const { trips, now } = useStore();
  const rows = trips
    .map((t) => ({ t, zone: changeZone(t, now), lcd: nextLcd(t, now), exp: exposure(t, now), tot: tripTotals(t) }))
    .sort((a, b) => ORDER.indexOf(a.zone) - ORDER.indexOf(b.zone) || a.t.start.localeCompare(b.t.start));

  return (
    <div>
      <PageTitle
        title="Trip board"
        sub="Every booking sorted by the Change Clock. Green trips can still be changed free, amber trips carry penalties, red trips travel within 72 hours."
        right={
          <Link href="/new" className="btn btn-primary">
            New trip
          </Link>
        }
      />
      <div className="grid grid-cols-3 gap-3 mb-5">
        {(["green", "amber", "red"] as Zone[]).map((z) => (
          <div key={z} className="card p-4 flex items-start gap-3">
            <ZoneBadge zone={z} large />
            <div className="text-sm">
              <div className="font-bold num">{rows.filter((r) => r.zone === z).length} trips</div>
              <div className="text-mute text-xs">{ZONE_META[z].playbook}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-soft text-left">
            <tr className="text-xs text-mute">
              <th className="px-4 py-2.5 font-semibold">Booking</th>
              <th className="px-4 py-2.5 font-semibold">Travellers</th>
              <th className="px-4 py-2.5 font-semibold">Dates</th>
              <th className="px-4 py-2.5 font-semibold">Change Clock</th>
              <th className="px-4 py-2.5 font-semibold">Next free-cancel deadline</th>
              <th className="px-4 py-2.5 font-semibold text-right">Penalty if cancelled now</th>
              <th className="px-4 py-2.5 font-semibold text-right">Trip value</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ t, zone, lcd, exp, tot }) => {
              const pending = t.messages.at(-1)?.from === "traveller" || t.messages.at(-1)?.from === "system";
              return (
                <tr key={t.id} className="border-t border-line hover:bg-soft/60">
                  <td className="px-4 py-3">
                    <Link href={`/trip/${t.id}`} className="font-bold text-ink hover:text-tbo">
                      {t.leadName}
                    </Link>
                    <div className="text-xs text-mute num">
                      {t.id} · {t.destination}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="inline-flex items-center gap-1">
                      <Users size={13} /> {t.travellers.filter((x) => x.type === "adult").length}A
                      {t.travellers.some((x) => x.type === "child") && ` + ${t.travellers.filter((x) => x.type === "child").length}C`}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs num">
                    {fmtShort(t.start)} – {fmtShort(t.end)}
                    <div className="text-mute">{fmtRelative(now, t.start)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <ZoneBadge zone={zone} />
                    {pending && (
                      <div className="text-[11px] text-tbo font-semibold mt-1 flex items-center gap-1">
                        <AlertTriangle size={12} /> New message
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {lcd ? (
                      <>
                        <div className="font-semibold">{lcd.item.kind === "hotel" ? "Hotel" : lcd.item.kind === "flight" ? "Flight" : lcd.item.title.split(":")[0].slice(0, 24)}</div>
                        <div className="text-mute num">
                          {fmtShort(lcd.lcd)} · {fmtRelative(now, lcd.lcd)}
                        </div>
                      </>
                    ) : (
                      <span className="text-mute">All passed</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right num font-semibold" style={{ color: exp > 0 ? "#D64545" : "#1E8E5A" }}>
                    {exp > 0 ? inr(exp) : "Free"}
                  </td>
                  <td className="px-4 py-3 text-right num">
                    {inr(tot.sell)}
                    <div className="text-[11px] text-mute">margin {inr(tot.margin)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/trip/${t.id}`} className="text-tbo">
                      <ArrowRight size={16} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
