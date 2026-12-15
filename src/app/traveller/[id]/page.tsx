"use client";
import { use, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { OptionCard } from "@/components/ChangeDesk";
import { ItemRow } from "@/components/Itinerary";
import { inr } from "@/components/ui";
import { fmtDate, fmtShort } from "@/lib/engine/time";

// What the traveller sees (e.g. inside Roamer or the agency's own link). Plain language, no margins.
export default function TravellerView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { trips, proposals, execute, addMessage, now, clearProposal } = useStore();
  const trip = trips.find((t) => t.id === id);
  const p = proposals[id];
  const [approved, setApproved] = useState<string | null>(null);
  if (!trip) return <div className="p-6 text-sm">Trip not found.</div>;

  return (
    <div className="min-h-screen bg-[#ECEEF1] flex justify-center py-6">
      <div className="w-[390px] bg-white rounded-[28px] shadow-xl overflow-hidden border border-line">
        <div className="bg-tbo text-white px-5 pt-6 pb-4">
          <div className="text-xs opacity-90">Sharma Travels · powered by TBO</div>
          <div className="text-lg font-extrabold mt-1">{trip.destination} trip</div>
          <div className="text-xs opacity-90">{fmtDate(trip.start)} to {fmtShort(trip.end)} · {trip.travellers.length} travellers</div>
        </div>
        <div className="p-4 space-y-3">
          {approved && (
            <div className="rounded-lg bg-green-soft text-green p-3 text-sm font-semibold flex gap-2">
              <CheckCircle2 size={18} /> Approved. Your agent has been notified and your bookings are being updated.
            </div>
          )}
          {p && !approved ? (
            <>
              <div className="text-sm">
                <b>Your agent has prepared options</b> for: {p.request.summary.toLowerCase()}. Nothing changes until you approve one.
              </div>
              {p.options.map((o, i) => (
                <OptionCard
                  key={o.id}
                  option={o}
                  index={i}
                  travellerView
                  approveLabel="Choose"
                  onApprove={() => {
                    execute(trip.id, o, p.zone, p.baselineDelta);
                    addMessage(trip.id, { at: now, from: "traveller", channel: "portal", text: `Approved: ${o.title} (${o.travellerDelta >= 0 ? `pay ${inr(o.travellerDelta)}` : `refund ${inr(-o.travellerDelta)}`}).` });
                    clearProposal(trip.id);
                    setApproved(o.id);
                  }}
                />
              ))}
            </>
          ) : (
            !approved && <div className="text-sm text-mute">No pending changes. Your bookings are below.</div>
          )}
          <div className="label pt-2">Your bookings and vouchers</div>
          <div className="divide-y divide-line">
            {trip.items.filter((i) => i.kind === "flight" || i.kind === "hotel" || i.kind === "transfer").map((i) => (
              <ItemRow key={i.id} item={i} compact />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
