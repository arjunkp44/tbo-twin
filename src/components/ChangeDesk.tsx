"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertOctagon, CheckCircle2, ChevronDown, ChevronUp, Loader2, Plane, Send, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import type { ChangeOption, ChangeRequest, Trip, TripMessage } from "@/lib/types";
import { useStore } from "@/lib/store";
import { activeItems, changeZone, ZONE_META } from "@/lib/engine/policy";
import { cascade, optionsFor } from "@/lib/engine/change";
import { addHours, fmtDateTime } from "@/lib/engine/time";
import { draftRules } from "@/lib/ai/rules";
import { inr, ZoneBadge } from "./ui";
import ChangeClock from "./ChangeClock";

const SAMPLES: { label: string; from: TripMessage["from"]; channel: TripMessage["channel"]; text: (t: Trip) => string }[] = [
  { label: "Traveller: push by a week", from: "traveller", channel: "whatsapp", text: () => "Hi Priya ji, can we push the London trip by a week? My office leave got moved. Same plan otherwise." },
  { label: "Traveller: cancel", from: "traveller", channel: "whatsapp", text: () => "Priya ji, we have to cancel the trip, my father is unwell. What will we get back?" },
  { label: "Airline feed: delayed 14 h", from: "system", channel: "feed", text: (t) => `Schedule change: ${String(t.items.find((i) => i.kind === "flight")?.meta?.code ?? "Flight")} DEL-LHR delayed 14 hours due to aircraft technical issue.` },
  { label: "Airline feed: cancelled", from: "system", channel: "feed", text: (t) => `Schedule change: ${String(t.items.find((i) => i.kind === "flight")?.meta?.code ?? "Flight")} DEL-LHR cancelled. Passengers re-accommodated on the same flight tomorrow.` },
];

interface Parsed {
  request: ChangeRequest;
  meta: { provider: string; model: string; latencyMs: number; costInr: number; fallbackReason?: string };
}

export default function ChangeDesk({ trip }: { trip: Trip }) {
  const { now, addMessage, recordAi, execute, log, proposals, propose, clearProposal } = useStore();
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ option: ChangeOption; confirmation: string; source: string } | null>(null);
  const zone = changeZone(trip, now);
  const proposal = proposals[trip.id];

  const incoming = trip.messages.filter((m) => m.from === "traveller" || m.from === "system");
  const lastIncoming = incoming.at(-1);
  const lastId = trip.messages.at(-1)?.id;
  useEffect(() => {
    if (lastIncoming && lastId === lastIncoming.id) setSelected(lastIncoming.id);
  }, [lastId, lastIncoming]);

  // Options are recomputed live, so moving the demo clock changes the playbook in front of you.
  const options = useMemo(() => (parsed ? optionsFor(trip, parsed.request, now) : []), [parsed, trip, now]);
  // "Saved" is measured against the default fix an agent would do by hand (same hotel, minimal fix or plain cancel).
  const baseline = options.find((o) => ["shift-same", "minimal", "cancel-all"].includes(o.id))?.travellerDelta ?? (options.length ? Math.max(...options.map((o) => o.travellerDelta)) : 0);

  async function analyse(msg: TripMessage) {
    setSelected(msg.id);
    setBusy(true);
    setDone(null);
    try {
      const r = await fetch("/api/ai/change", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: msg.text, context: `${trip.destination} trip departing ${trip.start}, ${trip.travellers.length} travellers` }) });
      const j = (await r.json()) as Parsed;
      setParsed(j);
      recordAi(j.meta.provider === "rules" || j.request.source === "rules" ? "rules" : "ai", j.meta.costInr ?? 0);
      log({ at: now, tripId: trip.id, actor: j.request.source === "ai" ? `TWIN AI (${j.meta.model})` : "TWIN rules parser", action: `Understood request: ${j.request.summary}`, detail: `Confidence ${Math.round(j.request.confidence * 100)}%${j.meta.fallbackReason ? ` · ${j.meta.fallbackReason}` : ""}` });
    } finally {
      setBusy(false);
    }
  }

  function send(from: TripMessage["from"], channel: TripMessage["channel"], text: string) {
    addMessage(trip.id, { at: now, from, channel, text });
  }

  async function approve(option: ChangeOption) {
    execute(trip.id, option, zone, baseline);
    const facts = `Traveller first name: ${trip.leadName.split(" ")[0]}. Change done: ${option.title}. ${option.summary} ${option.travellerDelta >= 0 ? `Amount payable: ${inr(option.travellerDelta)}` : `Refund due: ${inr(-option.travellerDelta)}`}. Agency: Sharma Travels.`;
    const fallback = draftRules("confirmation", { trip, title: option.title, amount: option.travellerDelta });
    const r = await fetch("/api/ai/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ facts, fallback }) }).then((x) => x.json()).catch(() => ({ text: fallback, source: "rules", meta: { costInr: 0 } }));
    recordAi(r.source, r.meta?.costInr ?? 0);
    setDone({ option, confirmation: r.text, source: r.source });
    clearProposal(trip.id);
  }

  function sendToTraveller() {
    if (!parsed) return;
    propose({ tripId: trip.id, request: parsed.request, options, zone, createdAt: now, baselineDelta: baseline, status: "awaiting_traveller" });
    send("agent", "whatsapp", `${draftRules("traveller_options", { trip })} Link: /traveller/${trip.id}`);
    log({ at: now, tripId: trip.id, actor: "Agent: Priya Sharma", action: `Sent ${options.length} options to traveller for approval` });
  }

  const flight = activeItems(trip).find((i) => i.kind === "flight");
  const chain =
    parsed && flight && (parsed.request.type === "flight_delay" || parsed.request.type === "flight_cancelled")
      ? cascade(trip, addHours(flight.end, parsed.request.type === "flight_cancelled" ? 24 : parsed.request.delayHours ?? 6))
      : [];

  return (
    <div className="grid grid-cols-12 gap-4">
      {/* Conversation */}
      <div className="col-span-4 card flex flex-col max-h-[calc(100vh-220px)]">
        <div className="px-4 py-3 border-b border-line">
          <div className="label">Conversation and feeds</div>
          <div className="text-xs text-mute">WhatsApp, email and supplier feeds in one thread</div>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-soft/60">
          {trip.messages.length === 0 && <div className="text-xs text-mute p-2">No messages yet. Use the buttons below to simulate one.</div>}
          {trip.messages.map((m) => (
            <div key={m.id} className={clsx("flex", m.from === "agent" || m.from === "twin" ? "justify-end" : "justify-start")}>
              <div
                className={clsx(
                  "max-w-[88%] rounded-lg px-3 py-2 text-[13px] leading-snug border",
                  m.from === "system" ? "bg-amber-soft border-amber/30" : m.from === "traveller" ? "bg-white border-line" : "bg-tblue-soft border-tblue/20",
                  selected === m.id && "ring-2 ring-tbo",
                )}
              >
                <div className="text-[10px] font-bold text-mute mb-0.5 flex items-center gap-1">
                  {m.from === "system" ? <Plane size={11} /> : null}
                  {m.from === "system" ? "AIRLINE FEED" : m.from === "traveller" ? `${trip.leadName.toUpperCase()} · ${m.channel.toUpperCase()}` : "SHARMA TRAVELS"} · {fmtDateTime(m.at)}
                </div>
                {m.text}
                {(m.from === "traveller" || m.from === "system") && (
                  <button data-testid="analyse" onClick={() => analyse(m)} className="mt-1.5 flex items-center gap-1 text-[11px] font-bold text-tbo hover:underline">
                    <Wand2 size={12} /> Analyse with TWIN
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-line space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {SAMPLES.map((s) => (
              <button key={s.label} onClick={() => send(s.from, s.channel, s.text(trip))} className="text-[11px] px-2 py-1 rounded-full border border-line hover:border-tbo hover:text-tbo">
                {s.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type a message as the traveller…" className="flex-1 border border-line rounded-lg px-3 py-2 text-sm" />
            <button
              className="btn btn-ghost"
              disabled={!draft.trim()}
              onClick={() => {
                send("traveller", "whatsapp", draft.trim());
                setDraft("");
              }}
            >
              <Send size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Analysis */}
      <div className="col-span-8 space-y-4">
        <div className="card p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="label">Change Clock</div>
              <div className="text-sm font-semibold mt-0.5">{ZONE_META[zone].playbook}</div>
            </div>
            <ZoneBadge zone={zone} large />
          </div>
          <ChangeClock trip={trip} now={now} />
        </div>

        {busy && (
          <div className="card p-6 text-sm flex items-center gap-2">
            <Loader2 className="animate-spin" size={16} /> Reading the message and checking every linked booking…
          </div>
        )}

        {!busy && !parsed && !proposal && (
          <div className="card p-6 text-sm text-mute">
            Pick a message on the left and press <b className="text-ink">Analyse with TWIN</b>. TWIN reads it, checks every linked booking against its policy and the Change Clock, and lays out options with exact costs.
          </div>
        )}

        {proposal && !parsed && (
          <div className="card p-4 border-tblue/40 text-sm">
            <b>Waiting for the traveller.</b> {proposal.options.length} options sent {fmtDateTime(proposal.createdAt)}.{" "}
            <Link className="text-tblue underline" href={`/traveller/${trip.id}`} target="_blank">
              Open the traveller view
            </Link>{" "}
            to approve as the traveller.
          </div>
        )}

        {parsed && !busy && (
          <>
            <div className="card p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="label">What TWIN understood</div>
                  <div className="text-base font-bold mt-0.5">{parsed.request.summary}</div>
                  <div className="text-xs text-mute mt-1 flex items-center gap-2 flex-wrap">
                    <span className={clsx("inline-flex items-center gap-1 font-semibold px-1.5 py-0.5 rounded", parsed.request.source === "ai" ? "bg-tblue-soft text-tblue" : "bg-soft")}>
                      <Sparkles size={11} /> {parsed.request.source === "ai" ? `AI · ${parsed.meta.model}` : "Rule-based parser"}
                    </span>
                    <span>confidence {Math.round(parsed.request.confidence * 100)}%</span>
                    {parsed.meta.costInr > 0 && <span>cost {inr(parsed.meta.costInr)}</span>}
                    {parsed.meta.fallbackReason && <span>· {parsed.meta.fallbackReason}</span>}
                  </div>
                </div>
                {parsed.request.type === "date_shift" && (
                  <label className="text-xs text-mute flex items-center gap-2">
                    Shift by
                    <input
                      type="number"
                      value={parsed.request.shiftDays ?? 7}
                      onChange={(e) => setParsed({ ...parsed, request: { ...parsed.request, shiftDays: Number(e.target.value), summary: `Move the trip ${Math.abs(Number(e.target.value))} days ${Number(e.target.value) > 0 ? "later" : "earlier"}` } })}
                      className="w-16 border border-line rounded px-2 py-1 text-ink"
                    />
                    days
                  </label>
                )}
              </div>
              <div className="text-[11px] text-mute mt-2 flex items-center gap-1">
                <ShieldCheck size={12} className="text-green" /> AI reads the message. Every price, penalty and deadline below is computed by TWIN&apos;s policy engine from the supplier terms.
              </div>
            </div>

            {chain.length > 0 && (
              <div className="card p-4">
                <div className="label mb-2">Knock-on effects across linked bookings</div>
                <ol className="space-y-1.5">
                  {chain.map((s, i) => (
                    <li key={s.itemId} className="flex items-start gap-2 text-sm">
                      <span className={clsx("w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0", s.severity === "lost" ? "bg-red text-white" : s.severity === "conflict" ? "bg-amber text-white" : "bg-tblue text-white")}>{i + 1}</span>
                      <div>
                        <span className="font-semibold">{s.title.split(",")[0]}</span>
                        <span className="text-mute">: {s.impact}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {options.length === 0 && <div className="card p-4 text-sm">No booking change needed. Draft a reply instead.</div>}

            {!done && options.length > 0 && (
              <div className="space-y-3">
                {options.map((o, i) => (
                  <OptionCard key={o.id} option={o} index={i} onApprove={() => approve(o)} />
                ))}
                <div className="flex items-center justify-between card p-3">
                  <div className="text-xs text-mute">
                    Nothing is booked, cancelled or charged until someone approves. {zone === "red" ? "In Red, the agent can approve on the traveller's behalf." : "Send the options to the traveller to choose."}
                  </div>
                  <button className="btn btn-ghost" onClick={sendToTraveller}>
                    <Send size={14} /> Send options to traveller
                  </button>
                </div>
              </div>
            )}

            {done && (
              <div className="card p-4 border-green/40">
                <div className="flex items-center gap-2 text-green font-bold">
                  <CheckCircle2 size={18} /> Done: {done.option.title}
                </div>
                <div className="text-xs text-mute mt-1">
                  {done.option.actions.filter((a) => a.kind !== "keep").length} supplier actions sent through TBO APIs. Partner requests are in the{" "}
                  <Link href="/partner" className="text-tbo underline">
                    hotel partner view
                  </Link>
                  .
                </div>
                <div className="mt-3 label">Confirmation to traveller ({done.source === "ai" ? "AI drafted" : "template"})</div>
                <div className="mt-1 bg-tblue-soft rounded-lg p-3 text-sm">{done.confirmation}</div>
                <div className="mt-3 flex gap-2">
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      send("agent", "whatsapp", done.confirmation);
                      setParsed(null);
                      setDone(null);
                    }}
                  >
                    <Send size={14} /> Send on WhatsApp
                  </button>
                  <button className="btn btn-ghost" onClick={() => { setParsed(null); setDone(null); }}>
                    Close
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function OptionCard({ option: o, index, onApprove, approveLabel = "Approve and execute", travellerView }: { option: ChangeOption; index: number; onApprove: () => void; approveLabel?: string; travellerView?: boolean }) {
  const [open, setOpen] = useState(index === 0);
  const visible = o.actions.filter((a) => a.kind !== "amend" || a.needsSupplier || a.supplierCost > 0 || a.priceDelta !== 0);
  const hidden = o.actions.length - visible.length;
  return (
    <div className={clsx("card p-4", o.recommended && "border-tbo ring-1 ring-tbo")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-mute">Option {index + 1}</span>
            {o.recommended && <span className="text-[10px] font-bold text-white bg-tbo px-1.5 py-0.5 rounded">RECOMMENDED</span>}
          </div>
          <div className="font-bold mt-0.5">{o.title}</div>
          <div className="text-sm text-mute">{o.summary}</div>
        </div>
        <button data-testid="approve" className={clsx("btn shrink-0", o.recommended ? "btn-primary" : "btn-ghost")} onClick={onApprove}>
          <CheckCircle2 size={15} /> {approveLabel}
        </button>
      </div>
      <div className={clsx("grid gap-2 mt-3", travellerView ? "grid-cols-2" : "grid-cols-4")}>
        <Metric label={o.travellerDelta >= 0 ? "Traveller pays" : "Traveller gets back"} value={inr(Math.abs(o.travellerDelta))} tone={o.travellerDelta > 0 ? "red" : "green"} />
        {!travellerView && <Metric label="Agent margin" value={inr(o.agentMarginDelta, true)} tone={o.agentMarginDelta >= 0 ? "green" : "red"} />}
        <Metric label="Supplier penalties" value={inr(o.penalties)} tone={o.penalties ? "red" : "green"} />
        {!travellerView && <Metric label="Penalties avoided" value={inr(o.recovered)} tone={o.recovered ? "green" : undefined} />}
      </div>
      <button onClick={() => setOpen(!open)} className="mt-3 text-xs font-semibold text-tblue flex items-center gap-1">
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />} {o.actions.length} steps across linked bookings
      </button>
      {open && (
        <div className="mt-2 space-y-1">
          {visible.map((a) => (
            <div key={a.itemId + a.kind} className="text-[13px] flex items-start gap-2">
              <span className={clsx("mt-0.5 text-[9px] font-bold px-1 rounded uppercase shrink-0 w-24 text-center", a.kind === "cancel" ? "bg-red-soft text-red" : a.kind.startsWith("flex") || a.kind === "waiver_request" ? "bg-tbo-soft text-tbo" : "bg-soft text-mute")}>{a.kind.replace("_", " ")}</span>
              <span className="flex-1">{a.description}</span>
              {!travellerView && (a.supplierCost !== 0 || a.priceDelta !== 0) && (
                <span className="text-xs text-mute num shrink-0">
                  {a.supplierCost ? `fee ${inr(a.supplierCost)}` : ""} {a.priceDelta ? `price ${inr(a.priceDelta, true)}` : ""}
                </span>
              )}
            </div>
          ))}
          {hidden > 0 && <div className="text-xs text-mute pl-26">+ {hidden} activity and dinner bookings moved free, same times</div>}
          <div className="flex gap-3 mt-2">
            {o.tradeoffs.map((t) => (
              <span key={t} className="text-[11px] text-mute flex items-center gap-1">
                <AlertOctagon size={11} /> {t}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: "red" | "green" }) {
  return (
    <div className="bg-soft rounded-lg px-3 py-2">
      <div className="text-[10px] font-semibold text-mute uppercase tracking-wide">{label}</div>
      <div className={clsx("font-extrabold num", tone === "red" && "text-red", tone === "green" && "text-green")}>{value}</div>
    </div>
  );
}
