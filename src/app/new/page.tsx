"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { CheckCircle2, Globe, Loader2, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { AGENCY } from "@/lib/data/seed";
import { applyMarkup, composeOptions, EMPTY_BRIEF, followUps, priceCheck, tripFromPlan, type PlanOption, type TripBrief } from "@/lib/engine/compose";
import { fmtDate, fmtTime } from "@/lib/engine/time";
import { inr, KindIcon, PageTitle } from "@/components/ui";

const SAMPLE = "Hi! We want to take the family to London from 20 May for 6 nights. Kids are 8 and 12 and love museums and science. Budget is about 6 lakh, and we are vegetarian.";

export default function NewTrip() {
  const router = useRouter();
  const { now, addTrip, recordAi, log, tripRequests, setRequestStatus } = useStore();
  const [fromRequest, setFromRequest] = useState<string | null>(null);
  const waiting = tripRequests.filter((r) => r.status !== "booked");
  const [text, setText] = useState(SAMPLE);
  const [lead, setLead] = useState("Kavya Nair");
  const [brief, setBrief] = useState<Partial<TripBrief> | null>(null);
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState<PlanOption[] | null>(null);
  const [markup, setMarkup] = useState(10);
  const [checked, setChecked] = useState<Record<string, PlanOption>>({});

  async function understand() {
    setBusy(true);
    setPlans(null);
    setChecked({});
    const r = await fetch("/api/ai/brief", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) }).then((x) => x.json());
    recordAi(r.source, r.meta?.costInr ?? 0);
    setBrief({ origin: "Delhi", adults: 2, ...r.brief, leadName: lead });
    setSource(r.source === "ai" ? `AI · ${r.meta.model}` : "Rule-based parser");
    setBusy(false);
  }

  const full: TripBrief | null = brief ? { ...EMPTY_BRIEF, ...brief, leadName: lead } as TripBrief : null;
  const questions = brief ? followUps(brief) : [];

  function answer(key: string, choice: string) {
    if (!brief) return;
    const b = { ...brief };
    if (key === "pace") b.pace = choice.toLowerCase() as TripBrief["pace"];
    if (key === "vegetarian") b.vegetarian = choice === "Vegetarian";
    if (key === "kids") b.childAges = choice === "No children" ? [] : [8, 12];
    if (key === "startDate") { b.startDate = choice.startsWith("20 May") ? "2027-05-20" : "2027-06-14"; b.nights = choice.includes("6") ? 6 : 5; }
    setBrief(b);
  }

  function compose() {
    if (!full) return;
    setPlans(composeOptions({ ...full, pace: full.pace || "balanced" }));
    setChecked({});
  }

  function book(p: PlanOption) {
    if (!full) return;
    const trip = tripFromPlan(p, full, markup, AGENCY, now);
    addTrip({ ...trip, messages: [{ id: "c1", at: now, from: "agent", channel: fromRequest ? "portal" : "whatsapp", text: `Booked! ${trip.destination}, ${fmtDate(trip.start)}. Vouchers are in your trip page.` }] });
    if (fromRequest) setRequestStatus(fromRequest, "booked", trip.id);
    log({ at: now, tripId: trip.id, actor: "Agent: Priya Sharma (approved)", action: `Booked ${p.name} itinerary through TBO`, detail: `${p.items.length} bookings, markup ${markup}%` });
    router.push(`/trip/${trip.id}`);
  }

  return (
    <div>
      <PageTitle title="New trip" sub="Paste what the traveller said. TWIN pulls out the brief, asks only the questions that change the plan, and builds priced options from TBO inventory." />
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-4 space-y-4">
          {waiting.length > 0 && (
            <div className="card p-4 border-tbo" data-testid="web-requests">
              <div className="label mb-2 flex items-center gap-1"><Globe size={12} /> From the traveller website</div>
              {waiting.map((r) => (
                <div key={r.id} className="border-t border-line first:border-0 py-2 text-sm">
                  <div className="flex items-center justify-between">
                    <b>{r.name} · {r.destination}</b>
                    <span className="text-[10px] text-mute">{r.id}</span>
                  </div>
                  <div className="text-xs text-mute line-clamp-2">{r.text}</div>
                  <button
                    data-testid={`use-${r.id}`}
                    className={clsx("btn mt-1.5 text-xs py-1", fromRequest === r.id ? "btn-ghost" : "btn-primary")}
                    onClick={() => { setText(r.text); setLead(r.name); setFromRequest(r.id); setRequestStatus(r.id, "planning"); setBrief(null); setPlans(null); }}
                  >
                    {fromRequest === r.id ? "Loaded below" : "Start planning"}
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="card p-4">
            <div className="label mb-2">Traveller request</div>
            <input value={lead} onChange={(e) => setLead(e.target.value)} className="w-full border border-line rounded-lg px-3 py-2 text-sm mb-2" placeholder="Lead traveller name" />
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="w-full border border-line rounded-lg px-3 py-2 text-sm" />
            <button className="btn btn-primary mt-2 w-full justify-center" onClick={understand} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} Understand request
            </button>
          </div>

          {brief && (
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <div className="label">Brief</div>
                <span className="text-[11px] text-mute flex items-center gap-1"><Sparkles size={11} /> {source}</span>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2 text-sm">
                {[
                  ["Destination", brief.destination],
                  ["From", brief.origin],
                  ["Dates", brief.startDate ? `${fmtDate(brief.startDate)}, ${brief.nights} nights` : undefined],
                  ["Travellers", brief.adults ? `${brief.adults} adults${brief.childAges?.length ? `, kids ${brief.childAges.join(" & ")}` : ""}` : undefined],
                  ["Budget", brief.budget ? inr(brief.budget) : undefined],
                  ["Interests", brief.interests?.join(", ")],
                  ["Food", brief.vegetarian === undefined ? undefined : brief.vegetarian ? "Vegetarian" : "No restrictions"],
                  ["Pace", brief.pace],
                ].map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-mute text-xs pt-0.5">{k}</dt>
                    <dd className={clsx("font-semibold", !v && "text-amber")}>{v || "missing"}</dd>
                  </div>
                ))}
              </dl>
              {questions.length > 0 && (
                <div className="mt-3 space-y-2">
                  <div className="label">TWIN asks</div>
                  {questions.map((q) => (
                    <div key={q.key} className="bg-tblue-soft rounded-lg p-2.5 text-sm">
                      <div className="font-semibold">{q.question}</div>
                      <div className="text-[11px] text-mute">Why: {q.why}</div>
                      {q.choices && (
                        <div className="flex gap-1.5 mt-1.5 flex-wrap">
                          {q.choices.map((c) => (
                            <button key={c} onClick={() => answer(q.key, c)} className="text-xs bg-white border border-line rounded-full px-2 py-0.5 hover:border-tblue">
                              {c}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <button className="btn btn-primary mt-3 w-full justify-center" onClick={compose} disabled={!brief.destination || !brief.startDate || !brief.nights}>
                Compose itineraries
              </button>
            </div>
          )}
        </div>

        <div className="col-span-8">
          {!plans && <div className="card p-6 text-sm text-mute">Options appear here, each priced from live (simulated) TBO inventory with every cancellation policy attached.</div>}
          {plans && (
            <>
              <div className="card p-3 mb-3 flex items-center gap-4 text-sm">
                <span className="label">Agent markup</span>
                <input type="range" min={0} max={20} value={markup} onChange={(e) => setMarkup(Number(e.target.value))} className="accent-[#F26B25] w-48" />
                <span className="font-bold num">{markup}%</span>
                <span className="text-xs text-mute">Applied to every line. The traveller sees one total; you see your margin.</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {plans.map((raw) => {
                  const p = checked[raw.key] ?? raw;
                  const sellItems = applyMarkup(p.items, markup);
                  const sell = sellItems.reduce((s, i) => s + i.sell, 0);
                  const overBudget = full?.budget ? sell > full.budget : false;
                  return (
                    <div key={p.key} className={clsx("card p-4", p.key === "fit" && "border-tbo")}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-extrabold">{p.name}</div>
                          <div className="text-xs text-mute">{p.pitch}</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-extrabold text-tbo num">{p.fitScore}</div>
                          <div className="text-[10px] text-mute">fit score</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                        <div className="bg-soft rounded p-2"><div className="text-[10px] text-mute">TRAVELLER PAYS</div><div className={clsx("font-extrabold num", overBudget && "text-red")}>{inr(sell)}</div></div>
                        <div className="bg-soft rounded p-2"><div className="text-[10px] text-mute">YOUR MARGIN</div><div className="font-extrabold num text-green">{inr(sell - p.net)}</div></div>
                        <div className="bg-soft rounded p-2"><div className="text-[10px] text-mute">BUDGET LEFT</div><div className="font-extrabold num">{full?.budget ? inr(full.budget - sell) : "–"}</div></div>
                      </div>
                      <div className="mt-3 space-y-1 text-[13px]">
                        <div className="flex gap-2 items-center"><KindIcon kind="flight" size={14} /> {p.flight.carrier} {p.flight.code}, {p.flight.route}</div>
                        <div className="flex gap-2 items-center"><KindIcon kind="hotel" size={14} /> {p.hotel.name} ({p.hotel.stars}★, {p.hotel.area}){p.hotel.partner && <span className="text-[9px] font-bold text-tbo bg-tbo-soft px-1 rounded">PREMIUM PARTNER</span>}</div>
                        <div className="text-[11px] text-mute pl-9">{p.hotel.policy.label}</div>
                      </div>
                      <div className="mt-3 border-t border-line pt-2 space-y-1.5 max-h-72 overflow-y-auto">
                        {p.days.map((d, i) => (
                          <div key={d.date} className="text-xs">
                            <div className="font-bold text-ink">Day {i + 1} · {fmtDate(d.date)} · {d.label}</div>
                            {d.items.map((it) => (
                              <div key={it.id} className="text-mute pl-2">{fmtTime(it.start)} {it.title}</div>
                            ))}
                          </div>
                        ))}
                      </div>
                      <div className={clsx("mt-3 text-xs rounded p-2", p.priceCheck.changed ? "bg-amber-soft text-ink" : "bg-soft text-mute")}>
                        <ShieldCheck size={12} className="inline mr-1" />
                        {p.priceCheck.note}
                      </div>
                      <div className="flex gap-2 mt-3">
                        {!checked[p.key] ? (
                          <button className="btn btn-ghost flex-1 justify-center" onClick={() => setChecked({ ...checked, [p.key]: priceCheck(raw) })}>
                            Check prices and hold
                          </button>
                        ) : (
                          <button className="btn btn-primary flex-1 justify-center" onClick={() => book(p)}>
                            <CheckCircle2 size={15} /> Traveller approved, book
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
