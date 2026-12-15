"use client";
import { useStore } from "@/lib/store";
import { fmtDateTime } from "@/lib/engine/time";
import { inr, PageTitle, Stat, ZoneBadge } from "@/components/ui";
import type { Zone } from "@/lib/types";

export default function ImpactPage() {
  const { metrics: m } = useStore();
  const totalSteps = m.autoSteps + m.humanSteps;
  const automation = totalSteps ? Math.round((m.autoSteps / totalSteps) * 100) : 0;
  const aiPerChange = m.changesHandled ? m.aiCostInr / m.changesHandled : 0;
  return (
    <div>
      <PageTitle title="Impact" sub="Measured from what you did in this demo session. Minutes saved use a stated baseline of 12 minutes of agent work per supplier touch (estimate from the briefing: read the policy, call or email the supplier, re-quote)." />
      <div className="grid grid-cols-4 gap-3 mb-3">
        <Stat label="Changes handled" value={String(m.changesHandled)} />
        <Stat label="Agent time saved" value={`${m.minutesSaved} min`} sub="vs manual baseline (estimate)" tone="blue" />
        <Stat label="Saved for travellers" value={inr(m.travellerSaved)} sub="vs the default manual fix" tone="green" />
        <Stat label="Penalties avoided" value={inr(m.penaltiesAvoided)} sub="via flex terms, waivers, Flex Exchange" tone="tbo" />
      </div>
      <div className="grid grid-cols-4 gap-3 mb-5">
        <Stat label="Automation rate" value={`${automation}%`} sub={`${m.autoSteps} steps by TWIN, ${m.humanSteps} approvals by people`} />
        <Stat label="Supplier API calls" value={String(m.supplierCalls)} sub="Amend, cancel, rebook, partner requests" />
        <Stat label="AI calls / rule calls" value={`${m.aiCalls} / ${m.ruleCalls}`} sub="Rules handle it when no key is set" />
        <Stat label="AI cost per change" value={inr(aiPerChange)} sub={`Total ${inr(m.aiCostInr)} (measured from token usage)`} />
      </div>
      <div className="card">
        <div className="px-4 py-3 border-b border-line label">Change log</div>
        {m.changeLog.length === 0 && <div className="p-4 text-sm text-mute">No changes yet.</div>}
        {m.changeLog.map((c, i) => (
          <div key={i} className="px-4 py-3 border-t border-line first:border-t-0 flex items-center gap-4 text-sm">
            <div className="w-28 text-xs text-mute num">{fmtDateTime(c.at)}</div>
            <ZoneBadge zone={c.zone as Zone} />
            <div className="flex-1">{c.title} <span className="text-xs text-mute">· {c.tripId}</span></div>
            <div className="text-xs num w-28 text-right">{c.travellerDelta >= 0 ? `pays ${inr(c.travellerDelta)}` : `refund ${inr(-c.travellerDelta)}`}</div>
            <div className="text-xs num w-28 text-right text-green">{c.recovered ? `${inr(c.recovered)} avoided` : ""}</div>
            <div className="text-xs num w-20 text-right text-tblue">{c.minutes} min saved</div>
          </div>
        ))}
      </div>
    </div>
  );
}
