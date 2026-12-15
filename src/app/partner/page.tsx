"use client";
import { Check, X } from "lucide-react";
import clsx from "clsx";
import { useStore } from "@/lib/store";
import { HOTELS } from "@/lib/data/inventory";
import { fmtDate, fmtDateTime } from "@/lib/engine/time";
import { inr, PageTitle } from "@/components/ui";

const BUYERS = ["Globe Holidays, Mumbai", "Wanderlust Tours, Dubai", "Main Street Travel, UK"];

export default function PartnerPage() {
  const { partnerRequests, listings, resolveRequest, sellListing } = useStore();
  const premium = HOTELS.filter((h) => h.partner);
  const pending = partnerRequests.filter((r) => r.status === "pending");
  const sold = listings.filter((l) => l.status === "sold");
  const recovered = sold.reduce((s, l) => s + l.resaleNet, 0);
  return (
    <div>
      <PageTitle
        title="Hotel partner view: Flex Exchange"
        sub="What a TBO premium partner hotel sees. Partners give agents a little flexibility (one free date shift, a release-back rule for unusable nights) and in return rank higher in TBO search. Released nights are resold to other TBO agents instead of sitting empty."
      />
      <div className="grid grid-cols-4 gap-3 mb-5">
        <div className="card p-4"><div className="label">Premium partners (demo)</div><div className="text-2xl font-extrabold num mt-1">{premium.length}</div></div>
        <div className="card p-4"><div className="label">Requests waiting</div><div className="text-2xl font-extrabold num mt-1 text-tbo">{pending.length}</div></div>
        <div className="card p-4"><div className="label">Nights on Flex Exchange</div><div className="text-2xl font-extrabold num mt-1">{listings.filter((l) => l.status === "listed").length}</div></div>
        <div className="card p-4"><div className="label">Resold, revenue kept by hotel</div><div className="text-2xl font-extrabold num mt-1 text-green">{inr(recovered)}</div></div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="card">
          <div className="px-4 py-3 border-b border-line"><div className="label">Requests from agents</div></div>
          <div className="divide-y divide-line">
            {partnerRequests.length === 0 && <div className="p-4 text-sm text-mute">No requests yet. They appear when an agent uses partner flex, asks for a waiver or reports a late arrival.</div>}
            {partnerRequests.map((r) => (
              <div key={r.id} className="p-4 text-sm">
                <div className="flex items-center justify-between">
                  <div className="font-bold">{r.hotel}</div>
                  <span className={clsx("text-[10px] font-bold px-1.5 py-0.5 rounded uppercase", r.status === "pending" ? "bg-amber-soft text-amber" : r.status === "accepted" ? "bg-green-soft text-green" : "bg-red-soft text-red")}>{r.status}</span>
                </div>
                <div className="text-xs text-mute num">{r.tripId} · {r.kind.replace("_", " ")} · {fmtDateTime(r.createdAt)}</div>
                <div className="mt-1">{r.detail}</div>
                {r.status === "pending" && (
                  <div className="flex gap-2 mt-2">
                    <button className="btn btn-primary !py-1 text-xs" onClick={() => resolveRequest(r.id, "accepted")}><Check size={13} /> Accept</button>
                    <button className="btn btn-ghost !py-1 text-xs" onClick={() => resolveRequest(r.id, "declined")}><X size={13} /> Decline</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="px-4 py-3 border-b border-line"><div className="label">Flex Exchange: released nights for other TBO agents</div></div>
          <div className="divide-y divide-line">
            {listings.length === 0 && <div className="p-4 text-sm text-mute">No nights released yet. A night is listed when a disruption makes it unusable at a premium partner.</div>}
            {listings.map((l, i) => (
              <div key={l.id} className="p-4 text-sm">
                <div className="flex items-center justify-between">
                  <div className="font-bold">{l.hotel} · {l.area}</div>
                  <span className={clsx("text-[10px] font-bold px-1.5 py-0.5 rounded uppercase", l.status === "sold" ? "bg-green-soft text-green" : "bg-tblue-soft text-tblue")}>{l.status === "sold" ? `sold to ${l.soldTo}` : "listed"}</span>
                </div>
                <div className="text-xs text-mute">Night of {fmtDate(l.night)} · {l.rooms} family room · from booking {l.fromTripId}</div>
                <div className="mt-1 num">Original {inr(l.originalNet)} → offered to agents at <b>{inr(l.resaleNet)}</b></div>
                {l.status === "listed" && (
                  <button className="btn btn-ghost !py-1 text-xs mt-2" onClick={() => sellListing(l.id, BUYERS[i % BUYERS.length])}>Simulate: another agent books it</button>
                )}
              </div>
            ))}
          </div>
          <div className="p-4 bg-soft text-xs text-mute leading-relaxed">
            <b className="text-ink">How the money works.</b> Without Flex Exchange the hotel charges a no-show and the room stays empty. With it, the hotel resells the room
            at a discount, waives the original penalty and keeps a release fee. The traveller gets most of the night back, the hotel earns twice, and TBO earns a fee on the recovered value.
          </div>
        </div>
      </div>

      <div className="card mt-4 p-4">
        <div className="label mb-2">Partner terms in this demo</div>
        <table className="w-full text-sm">
          <thead className="text-xs text-mute text-left"><tr><th className="py-1">Hotel</th><th>Free date shift</th><th>Release-back fee</th><th>Resale discount</th><th>Base cancellation policy</th></tr></thead>
          <tbody>
            {premium.map((h) => (
              <tr key={h.code} className="border-t border-line">
                <td className="py-2 font-semibold">{h.name}</td>
                <td>Up to {h.partner!.flexShift.maxShiftDays} days, until {h.partner!.flexShift.untilHours} h before</td>
                <td>{h.partner!.releaseBackFeePct}% of the penalty</td>
                <td>{h.partner!.resaleDiscountPct}%</td>
                <td className="text-xs text-mute">{h.policy.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
