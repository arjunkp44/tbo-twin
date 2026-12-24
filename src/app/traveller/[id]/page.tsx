"use client";
// The traveller's website (what Roamer or the agency's own link would show). Plain language, no agent margins per line.
import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  BadgeCheck, Bell, CalendarDays, CheckCircle2, ChevronRight, Compass, FileCheck2, Heart, Home, Lock, MapPin, MessageCircle,
  Phone, Plane, Send, ShieldCheck, ShoppingBag, Sparkles, Star, Users, Utensils, Wallet, X,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useTraveller, SHARE_ITEMS } from "@/lib/travellerStore";
import { OptionCard } from "@/components/ChangeDesk";
import { inr, KindIcon } from "@/components/ui";
import { activeItems, cancellationPenalty, lastCancellationDate } from "@/lib/engine/policy";
import { addHours, dateOnly, fmtDate, fmtDateTime, fmtShort, fmtTime, hoursBetween, toMs } from "@/lib/engine/time";
import { round100 } from "@/lib/engine/pricing";
import { SERVICE_FEE } from "@/lib/engine/change";
import { AGENCY, AGENT } from "@/lib/data/seed";
import { ACTIVITIES, DINING } from "@/lib/data/inventory";
import { CITY_GUIDE, DESTINATIONS, TRAVEL_GROUPS, VIBES, type Destination } from "@/lib/data/traveller";
import type { BookingItem, Trip, TripMessage } from "@/lib/types";

type Tab = "trip" | "chat" | "money" | "explore" | "you";
const TABS: { key: Tab; label: string; icon: typeof Home }[] = [
  { key: "trip", label: "My trip", icon: Home },
  { key: "chat", label: "Chat", icon: MessageCircle },
  { key: "money", label: "Payments", icon: Wallet },
  { key: "explore", label: "Explore", icon: Compass },
  { key: "you", label: "For you", icon: Sparkles },
];

/** Keep agent and traveller tabs in sync when both are open in the same browser. */
function useCrossTabSync() {
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key === "tbo-twin-demo-v1") useStore.persist.rehydrate();
      if (e.key === "tbo-twin-traveller-v1") useTraveller.persist.rehydrate();
    };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
}

const sellPenalty = (i: BookingItem, at: string) => (i.net > 0 ? Math.round((cancellationPenalty(i, at) * i.sell) / i.net) : 0);

export default function TravellerSite({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  useCrossTabSync();
  const { trips } = useStore();
  const trip = trips.find((t) => t.id === id);
  const [tab, setTab] = useState<Tab>("trip");
  if (!trip) return <div className="p-6 text-sm">Trip not found. <Link className="text-tblue underline" href="/traveller/TBOH4821937">Open the demo trip</Link></div>;

  return (
    <div className="min-h-screen bg-[#ECEEF1] sm:py-6 flex justify-center">
      <div className="w-full sm:w-[430px] bg-white sm:rounded-[28px] sm:shadow-xl sm:border border-line flex flex-col sm:h-[calc(100vh-48px)] min-h-screen sm:min-h-0 overflow-hidden">
        <Header trip={trip} />
        <AlertBanner trip={trip} onOpen={() => setTab("chat")} />
        <div className="flex-1 overflow-y-auto">
          {tab === "trip" && <TripTab trip={trip} goChat={() => setTab("chat")} />}
          {tab === "chat" && <ChatTab trip={trip} />}
          {tab === "money" && <MoneyTab trip={trip} />}
          {tab === "explore" && <ExploreTab trip={trip} />}
          {tab === "you" && <ForYouTab trip={trip} />}
        </div>
        <nav className="border-t border-line grid grid-cols-5 bg-white">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button key={key} data-testid={`tab-${key}`} onClick={() => { setTab(key); window.scrollTo(0, 0); }} className={clsx("relative py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-semibold", tab === key ? "text-tbo" : "text-mute")}>
              <Icon size={19} />
              {label}
              <PendingDot show={key === "chat"} trip={trip} />
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

function PendingDot({ show, trip }: { show: boolean; trip: Trip }) {
  const p = useStore((s) => s.proposals[trip.id]);
  if (!show || !p) return null;
  return <span className="absolute top-2 right-[30%] w-2 h-2 rounded-full bg-tbo" />;
}

function Header({ trip }: { trip: Trip }) {
  const now = useStore((s) => s.now);
  const days = Math.ceil(hoursBetween(now, trip.start) / 24);
  return (
    <div className="bg-tbo text-white px-5 pt-5 pb-4">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1 font-semibold"><BadgeCheck size={14} /> {AGENCY.split(",")[0]} · TBO verified agent</span>
        <Link href="/traveller" data-testid="my-trips" className="opacity-90 underline-offset-2 hover:underline">My trips</Link>
      </div>
      <div className="text-xl font-extrabold mt-2">Hi {trip.leadName.split(" ")[0]}, your {trip.destination} trip</div>
      <div className="text-xs opacity-95 mt-0.5 num">
        {fmtDate(trip.start)} to {fmtShort(trip.end)} · {trip.travellers.length} travellers ·{" "}
        {days > 0 ? `${days} day${days === 1 ? "" : "s"} to go` : toMs(now) < toMs(trip.end) ? "Travelling now" : "Trip completed"}
      </div>
    </div>
  );
}

function AlertBanner({ trip, onOpen }: { trip: Trip; onOpen: () => void }) {
  const { dismissedAlerts, dismiss } = useTraveller();
  const proposal = useStore((s) => s.proposals[trip.id]);
  const feed = [...trip.messages].reverse().find((m) => m.from === "system" && m.channel === "feed");
  const show = feed && !dismissedAlerts.includes(feed.id) && /cancel|delay/i.test(feed.text);
  if (proposal) {
    return (
      <button onClick={onOpen} className="mx-3 mt-3 rounded-xl bg-tbo-soft border border-tbo/30 p-3 text-left flex gap-2.5 items-start">
        <Bell size={18} className="text-tbo shrink-0 mt-0.5" />
        <div className="text-sm"><b>Your agent sent {proposal.options.length} options.</b> Nothing changes until you choose. <span className="text-tbo font-semibold">Review now</span></div>
      </button>
    );
  }
  if (!show || !feed) return null;
  return (
    <div className="mx-3 mt-3 rounded-xl bg-red-soft p-3 flex gap-2.5 items-start" data-testid="alert">
      <Plane size={18} className="text-red shrink-0 mt-0.5" />
      <div className="text-sm flex-1"><b>Flight alert:</b> {feed.text.replace(/^Schedule change: /, "")} {AGENT.split(" ")[0]} is already re-planning your hotel, transfers and tours. You will get options here.</div>
      <button onClick={() => dismiss(feed.id)} aria-label="Dismiss"><X size={16} className="text-mute" /></button>
    </div>
  );
}

// ---------------- My trip
function TripTab({ trip, goChat }: { trip: Trip; goChat: () => void }) {
  const items = activeItems(trip);
  const flight = items.find((i) => i.kind === "flight");
  const days = useMemo(() => {
    const map = new Map<string, { at: string; label: string; item: BookingItem }[]>();
    const push = (at: string, label: string, item: BookingItem) => {
      const d = dateOnly(at);
      map.set(d, [...(map.get(d) ?? []), { at, label, item }]);
    };
    for (const i of items) {
      if (i.kind === "flight") {
        push(i.start, `Fly ${i.title.split(",")[0]} · lands ${fmtTime(i.end)}`, i);
        if (i.meta?.returnDep) push(String(i.meta.returnDep), "Return flight home", i);
      } else if (i.kind === "hotel") push(i.start, `Check in: ${i.title.split(",")[0]}`, i);
      else push(i.start, i.title.replace(/^Dinner: /, "Dinner at "), i);
    }
    return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, list]) => ({ d, list: list.sort((a, b) => toMs(a.at) - toMs(b.at)) }));
  }, [items]);
  const [voucher, setVoucher] = useState<BookingItem | null>(null);
  const intl = trip.destination !== "Goa" && !["Jaipur", "Manali"].includes(trip.destination);

  return (
    <div className="p-4 space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <QuickTile icon={MessageCircle} label="Ask for a change" onClick={goChat} />
        <QuickTile icon={Phone} label={`Call ${AGENT.split(" ")[0]}`} href="#" />
        <QuickTile icon={FileCheck2} label="Vouchers" onClick={() => document.getElementById("vouchers")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
      </div>

      {flight && (
        <div className="card p-3.5">
          <div className="label">Next up</div>
          <div className="flex items-center gap-3 mt-1.5">
            <KindIcon kind="flight" size={20} />
            <div className="flex-1">
              <div className="font-bold text-sm">{trip.origin} → {trip.destination} · {String(flight.meta?.code ?? "")}</div>
              <div className="text-xs text-mute num">{fmtDateTime(flight.start)} · lands {fmtDateTime(flight.end)}</div>
            </div>
            <span className={clsx("text-[11px] font-bold px-2 py-1 rounded", flight.status === "amended" ? "bg-tblue-soft text-tblue" : "bg-green-soft text-green")}>{flight.status === "amended" ? "CHANGED" : "ON TIME"}</span>
          </div>
        </div>
      )}

      <div>
        <div className="label mb-2">Day by day</div>
        <div className="space-y-3">
          {days.map(({ d, list }, n) => (
            <div key={d} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="w-7 h-7 rounded-full bg-tbo text-white text-xs font-bold flex items-center justify-center">{n + 1}</div>
                {n < days.length - 1 && <div className="w-px flex-1 bg-line mt-1" />}
              </div>
              <div className="flex-1 pb-1">
                <div className="text-sm font-bold">{fmtDate(d + "T00:00")}</div>
                <ul className="mt-1 space-y-1">
                  {list.map(({ at, label, item }) => (
                    <li key={item.id + at} className="text-[13px] flex gap-2">
                      <span className="text-mute num w-11 shrink-0">{fmtTime(at)}</span>
                      <span className={clsx(item.status === "amended" && "text-tblue font-semibold")}>{label}{item.area ? <span className="text-mute"> · {item.area}</span> : null}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      {intl && (
        <div className="card p-3.5">
          <div className="flex items-center gap-2 font-bold text-sm"><FileCheck2 size={16} className="text-tblue" /> Visa and documents</div>
          <ol className="mt-2 space-y-1.5 text-[13px]">
            {[
              ["Checklist sent by your agent", true],
              ["Passports and bank statements uploaded", true],
              ["Visa application submitted by Sharma Travels", true],
              ["Biometrics appointment booked", false],
              ["Decision", false],
            ].map(([t, done]) => (
              <li key={String(t)} className="flex gap-2 items-center">
                <CheckCircle2 size={15} className={done ? "text-green" : "text-line"} /> <span className={done ? "" : "text-mute"}>{t}</span>
              </li>
            ))}
          </ol>
          <div className="text-[11px] text-mute mt-2">Government visa fee is paid at actuals; the agency&apos;s visa service charge is shown separately under Payments.</div>
        </div>
      )}

      <div id="vouchers">
        <div className="label mb-1">Vouchers and confirmations</div>
        <div className="divide-y divide-line">
          {items.filter((i) => i.kind !== "dining").map((i) => (
            <button key={i.id} data-testid={`voucher-${i.id}`} onClick={() => setVoucher(i)} className="w-full text-left py-2 flex items-center gap-3 text-[13px] hover:bg-soft rounded">
              <KindIcon kind={i.kind} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{i.title}</div>
                <div className="text-[11px] text-mute num">Conf {i.confirmation}{i.status === "amended" ? " · updated" : ""}</div>
              </div>
              <ChevronRight size={16} className="text-mute" />
            </button>
          ))}
        </div>
      </div>
      {voucher && <VoucherSheet item={voucher} trip={trip} onClose={() => setVoucher(null)} />}
    </div>
  );
}

function VoucherSheet({ item, trip, onClose }: { item: BookingItem; trip: Trip; onClose: () => void }) {
  const now = useStore((s) => s.now);
  const lcd = lastCancellationDate(item);
  const penalty = round100(sellPenalty(item, now));
  const rows: [string, string][] = [
    ["Booking", item.title],
    ["Supplier", item.supplier],
    ["Confirmation no.", item.confirmation],
    ["TBO booking ref", trip.id],
    [item.kind === "hotel" ? "Check-in" : item.kind === "flight" ? "Departs" : "Starts", fmtDateTime(item.start)],
    [item.kind === "hotel" ? "Check-out" : item.kind === "flight" ? "Arrives" : "Ends", fmtDateTime(item.end)],
    ["Guests", `${item.pax}${item.nights ? ` · ${item.nights} night${item.nights === 1 ? "" : "s"}` : ""}`],
    ["Status", item.status === "amended" ? "Updated after your change" : item.status === "on_hold" ? "Waiting for supplier" : "Confirmed"],
    ["Cancellation", item.policy.refundable ? (lcd && lcd > now ? `Free until ${fmtDateTime(lcd)}` : `Cancelling now costs ${inr(penalty)}`) : "Non-refundable"],
  ];
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div data-testid="voucher-sheet" className="bg-white w-full sm:w-[400px] rounded-t-2xl sm:rounded-2xl p-5 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold"><KindIcon kind={item.kind} /> Voucher</div>
          <button onClick={onClose} aria-label="Close" className="p-1"><X size={18} /></button>
        </div>
        <div className="mt-3 rounded-xl border-2 border-dashed border-line p-3 text-center">
          <div className="text-[11px] text-mute">Show this at check-in</div>
          <div className="text-2xl font-extrabold tracking-widest num mt-1">{item.confirmation}</div>
        </div>
        <dl className="mt-3 text-[13px] divide-y divide-line">
          {rows.map(([k, v]) => (
            <div key={k} className="py-1.5 flex gap-3">
              <dt className="w-32 text-mute shrink-0">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="text-[11px] text-mute mt-2">{item.policy.label}</div>
        <button onClick={() => window.print()} className="btn btn-ghost w-full justify-center mt-3"><FileCheck2 size={15} /> Save or print</button>
      </div>
    </div>
  );
}

function QuickTile({ icon: Icon, label, onClick, href }: { icon: typeof Home; label: string; onClick?: () => void; href?: string }) {
  const cls = "card p-2.5 flex flex-col items-center gap-1 text-[12px] font-semibold text-center hover:bg-soft";
  return href ? (
    <a href={href} className={cls}><Icon size={18} className="text-tbo" />{label}</a>
  ) : (
    <button onClick={onClick} className={cls}><Icon size={18} className="text-tbo" />{label}</button>
  );
}

// ---------------- Chat: one history, share controls, change requests, approvals
const CHANNEL_LABEL: Record<TripMessage["channel"], string> = { whatsapp: "WhatsApp", email: "Email", portal: "This app", feed: "Airline update" };
const QUICK_ASKS = ["Can we push the trip by a week?", "We need to cancel the trip.", "Can we add one more night?"];

function ChatTab({ trip }: { trip: Trip }) {
  const { now, addMessage, proposals, execute, clearProposal } = useStore();
  const { share, setShare } = useTraveller();
  const p = proposals[trip.id];
  const [text, setText] = useState("");
  const [showShare, setShowShare] = useState(false);
  const [approved, setApproved] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [trip.messages.length, p]);

  const send = (t: string) => {
    if (!t.trim()) return;
    addMessage(trip.id, { at: now, from: "traveller", channel: "portal", text: t.trim() });
    setText("");
  };
  const visible = trip.messages.filter((m) => m.from !== "twin");

  return (
    <div className="flex flex-col min-h-full">
      <div className="px-4 pt-3">
        <button onClick={() => setShowShare((v) => !v)} className="w-full card p-3 text-left flex items-start gap-2.5" data-testid="share-toggle">
          <Lock size={16} className="text-tblue mt-0.5 shrink-0" />
          <div className="text-[13px] flex-1">
            <b>One history with {AGENCY.split(",")[0]}.</b> Calls, WhatsApp and requests stay in one place, so you never start again from zero.{" "}
            <span className="text-tblue font-semibold">You choose what {AGENT.split(" ")[0]} can see ({Object.values(share).filter(Boolean).length}/{SHARE_ITEMS.length})</span>
          </div>
        </button>
        {showShare && (
          <div className="card mt-2 divide-y divide-line">
            {SHARE_ITEMS.map((s) => (
              <label key={s.key} className="flex items-start gap-3 p-3 cursor-pointer">
                <div className="flex-1">
                  <div className="text-[13px] font-semibold">{s.label}</div>
                  <div className="text-[11px] text-mute">{s.detail}</div>
                </div>
                <input type="checkbox" className="mt-1 accent-[#F26B25] w-4 h-4" checked={share[s.key]} onChange={(e) => setShare(s.key, e.target.checked)} />
              </label>
            ))}
            <div className="p-3 text-[11px] text-mute">Turn anything off at any time. Your agent sees only what is switched on.</div>
          </div>
        )}
      </div>

      <div className="flex-1 px-4 py-3 space-y-2.5">
        {share.history ? (
          visible.map((m) => {
            const mine = m.from === "traveller";
            const sys = m.from === "system" || m.from === "supplier";
            return (
              <div key={m.id} className={clsx("flex", mine ? "justify-end" : "justify-start")}>
                <div className={clsx("max-w-[82%] rounded-2xl px-3 py-2 text-[13px]", mine ? "bg-tbo text-white rounded-br-sm" : sys ? "bg-amber-soft rounded-bl-sm" : "bg-soft rounded-bl-sm")}>
                  <div className={clsx("text-[10px] font-semibold mb-0.5", mine ? "text-white/80" : "text-mute")}>
                    {mine ? "You" : sys ? "Update" : AGENT.split(" ")[0]} · {CHANNEL_LABEL[m.channel]} · {fmtShort(m.at)}, {fmtTime(m.at)}
                  </div>
                  {m.text}
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-[13px] text-mute text-center py-6">History is hidden from your agent. New messages still reach them.</div>
        )}

        {approved && (
          <div className="rounded-xl bg-green-soft text-green p-3 text-[13px] font-semibold flex gap-2"><CheckCircle2 size={18} /> Done. Your bookings are being updated and new vouchers will appear in My trip.</div>
        )}
        {p && !approved && (
          <div className="space-y-2.5 pt-1" data-testid="options">
            <div className="text-[13px]"><b>{AGENT.split(" ")[0]} prepared {p.options.length} options</b> for: {p.request.summary.toLowerCase()}. Every amount includes all charges. Nothing changes until you choose.</div>
            {p.options.map((o, i) => (
              <OptionCard
                key={o.id}
                option={o}
                index={i}
                travellerView
                approveLabel="Choose this"
                onApprove={() => {
                  execute(trip.id, o, p.zone, p.baselineDelta);
                  addMessage(trip.id, { at: now, from: "traveller", channel: "portal", text: `I choose: ${o.title} (${o.travellerDelta >= 0 ? `pay ${inr(o.travellerDelta)}` : `refund ${inr(-o.travellerDelta)}`}).` });
                  clearProposal(trip.id);
                  setApproved(o.id);
                }}
              />
            ))}
          </div>
        )}
        <div ref={end} />
      </div>

      <div className="sticky bottom-0 bg-white border-t border-line p-3 space-y-2">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {QUICK_ASKS.map((q) => (
            <button key={q} onClick={() => send(q)} className="text-[12px] whitespace-nowrap px-2.5 py-1 rounded-full border border-line hover:bg-soft">{q}</button>
          ))}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${AGENT.split(" ")[0]}…`} className="flex-1 border border-line rounded-full px-4 py-2 text-[13px] outline-none focus:border-tbo" data-testid="chat-input" />
          <button className="w-10 h-10 rounded-full bg-tbo text-white flex items-center justify-center" aria-label="Send"><Send size={16} /></button>
        </form>
      </div>
    </div>
  );
}

// ---------------- Payments: clear charges, refund ladder, payment safety
const KIND_LABEL: Record<BookingItem["kind"], string> = { flight: "Flights", hotel: "Hotel", transfer: "Airport transfers", activity: "Tours and tickets", dining: "Dinner reservations" };

function MoneyTab({ trip }: { trip: Trip }) {
  const now = useStore((s) => s.now);
  const items = activeItems(trip);
  const total = items.reduce((s, i) => s + i.sell, 0);
  const fee = items.reduce((s, i) => s + (i.sell - i.net), 0);
  const byKind = (Object.keys(KIND_LABEL) as BookingItem["kind"][])
    .map((k) => ({ k, net: items.filter((i) => i.kind === k).reduce((s, i) => s + i.net, 0) }))
    .filter((x) => x.net > 0);

  // Refund ladder: what the family gets back if they cancel everything, before each deadline.
  const ladder = useMemo(() => {
    const bounds = new Set<string>();
    for (const i of items) {
      if (!i.policy.refundable) continue;
      for (const t of i.policy.tiers) {
        const b = addHours(i.start, -t.withinHours);
        if (toMs(b) > toMs(now)) bounds.add(b);
      }
    }
    const pts = [now, ...[...bounds].sort((a, b) => toMs(a) - toMs(b))].slice(0, 6);
    return pts.map((at, n) => {
      const probe = n === 0 ? at : addHours(at, 0.05);
      const pen = items.reduce((s, i) => s + sellPenalty(i, probe), 0);
      return { at, refund: Math.max(0, round100(total - pen - SERVICE_FEE)), pen: round100(pen) };
    });
  }, [items, now, total]);

  return (
    <div className="p-4 space-y-4">
      <div className="card p-4">
        <div className="label">You paid</div>
        <div className="text-2xl font-extrabold num mt-1">{inr(total)}</div>
        <div className="text-xs text-mute">All taxes included · {items.length} bookings</div>
        <div className="mt-3 divide-y divide-line text-[13px]">
          {byKind.map(({ k, net }) => (
            <div key={k} className="flex justify-between py-1.5"><span>{KIND_LABEL[k]} <span className="text-mute">(supplier charges)</span></span><span className="num font-semibold">{inr(net)}</span></div>
          ))}
          <div className="flex justify-between py-1.5"><span>{AGENCY.split(",")[0]} service charge</span><span className="num font-semibold">{inr(fee)}</span></div>
          <div className="flex justify-between py-1.5"><span>TBO platform charge</span><span className="num font-semibold text-green">₹0 to you</span></div>
        </div>
      </div>

      <div className="card p-4">
        <div className="label">If you cancel everything</div>
        <div className="text-[12px] text-mute mt-1">Exact amounts from each supplier&apos;s cancellation rules, after the {inr(SERVICE_FEE)} change service charge.</div>
        <div className="mt-3 space-y-2">
          {ladder.map((r, n) => (
            <div key={r.at} className={clsx("flex items-center gap-3 rounded-lg p-2.5", n === 0 ? "bg-tbo-soft" : "bg-soft")}>
              <CalendarDays size={16} className={n === 0 ? "text-tbo" : "text-mute"} />
              <div className="flex-1 text-[13px]">{n === 0 ? <b>Cancel today</b> : <>After {fmtDateTime(r.at)}</>}</div>
              <div className="text-right">
                <div className="text-[13px] font-bold num text-green">{inr(r.refund)} back</div>
                {r.pen > 0 && <div className="text-[11px] text-red num">{inr(r.pen)} in penalties</div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="label mb-1">Refund rules, booking by booking</div>
        <div className="divide-y divide-line">
          {items.filter((i) => i.sell > 0).map((i) => {
            const lcd = lastCancellationDate(i);
            const penNow = sellPenalty(i, now);
            return (
              <div key={i.id} className="py-2.5 text-[13px]">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">{i.title}</span>
                  <span className="num shrink-0">{inr(i.sell)}</span>
                </div>
                <div className="flex gap-1.5 mt-1 flex-wrap">
                  {i.policy.refundable ? <Tag tone="green">Refundable</Tag> : <Tag tone="red">Non-refundable</Tag>}
                  {lcd && toMs(lcd) > toMs(now) && <Tag tone="blue">Free until {fmtShort(lcd)}</Tag>}
                  {penNow > 0 && <Tag tone="red">Cancel now: {inr(penNow)} charge</Tag>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card p-4" data-testid="bank-offers">
        <div className="flex items-center gap-2 font-bold text-sm"><Sparkles size={16} className="text-tbo" /> Premium and bank offers</div>
        <ul className="mt-2 space-y-1.5 text-[13px]">
          <li>Partner bank card: extra 5% off hotels, up to ₹5,000 a trip</li>
          <li>No-cost EMI over 3 or 6 months on trips above ₹1 lakh</li>
          <li>Premium cardholders: free date change on partner hotels and airport lounge access</li>
        </ul>
        <div className="text-[11px] text-mute mt-2">Pilot offers that need bank tie-ups; shown before you pay, never added later.</div>
      </div>

      <div className="card p-4 bg-green-soft border-green-soft">
        <div className="flex items-center gap-2 font-bold text-sm text-green"><ShieldCheck size={17} /> Your money is safe</div>
        <ul className="mt-2 space-y-1.5 text-[13px]">
          <li className="flex gap-2"><BadgeCheck size={15} className="text-green shrink-0 mt-0.5" /> {AGENCY.split(",")[0]} is a TBO-verified agency (ID TBO-AG-DEL-20431, GST registered).</li>
          <li className="flex gap-2"><Lock size={15} className="text-green shrink-0 mt-0.5" /> Payments from this page go to TBO&apos;s collection account, never to a personal account.</li>
          <li className="flex gap-2"><Wallet size={15} className="text-green shrink-0 mt-0.5" /> Refunds return to the card or UPI you paid from, with a tracking reference.</li>
        </ul>
        <div className="text-[11px] text-mute mt-2">Prototype: IDs and accounts are illustrative.</div>
      </div>
    </div>
  );
}

function Tag({ children, tone }: { children: React.ReactNode; tone: "green" | "red" | "blue" }) {
  const c = tone === "green" ? "bg-green-soft text-green" : tone === "red" ? "bg-red-soft text-red" : "bg-tblue-soft text-tblue";
  return <span className={clsx("text-[11px] font-semibold px-1.5 py-0.5 rounded", c)}>{children}</span>;
}

// ---------------- Explore: local guide for the destination
function ExploreTab({ trip }: { trip: Trip }) {
  const { now, addMessage } = useStore();
  const g = CITY_GUIDE[trip.destination];
  const asked = (name: string) => trip.messages.some((m) => m.from === "traveller" && m.text.includes(name));
  const ask = (text: string) => addMessage(trip.id, { at: now, from: "traveller", channel: "portal", text });
  const askBtn = (name: string, text: string, label: string) =>
    asked(name) ? (
      <Tag tone="blue">Sent to {AGENT.split(" ")[0]}</Tag>
    ) : (
      <button data-testid="ask-add" onClick={() => ask(text)} className="text-[12px] font-semibold text-white bg-tblue rounded-full px-2.5 py-1 whitespace-nowrap">{label}</button>
    );
  const planned = new Set(activeItems(trip).map((i) => i.title));
  const [area, setArea] = useState<string | null>(null);
  if (!g) return <div className="p-6 text-sm text-mute">Guide coming soon for {trip.destination}.</div>;
  const acts = ACTIVITIES.filter((a) => !area || a.area === area);
  const food = DINING.filter((d) => !area || d.area === area);
  return (
    <div className="p-4 space-y-4">
      <div>
        <div className="text-lg font-extrabold">{trip.destination} guide</div>
        <div className="text-[13px] text-mute">{g.intro}</div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <Chip on={!area} onClick={() => setArea(null)}>All areas</Chip>
        {g.areas.map((a) => <Chip key={a.name} on={area === a.name} onClick={() => setArea(a.name)}>{a.name}</Chip>)}
      </div>
      {area && <div className="text-[13px] rounded-lg bg-soft p-2.5"><MapPin size={14} className="inline text-tbo" /> {g.areas.find((a) => a.name === area)?.why}</div>}

      <Section icon={MapPin} title="Best spots">
        {acts.map((a) => {
          const inPlan = [...planned].some((t) => t.startsWith(a.name.slice(0, 18)));
          return (
            <Row key={a.code} title={a.name} sub={`${a.area} · ${a.durationH} h · ${a.interests.join(", ")}`} right={inPlan ? <Tag tone="green">In your plan</Tag> : askBtn(a.name, `Please add ${a.name} (${a.area}) to our trip.`, "+ Ask to add")} />
          );
        })}
      </Section>
      <Section icon={Utensils} title="Where to eat">
        {food.map((d) => <Row key={d.code} title={d.name} sub={`${d.cuisine} · ${d.area}${d.veg ? " · veg-friendly" : ""}`} right={<div className="text-right"><div className="text-[11px] num text-mute mb-1">~{inr(round100(d.priceFor4 / 4))} pp</div>{[...planned].some((t) => t.includes(d.name)) ? <Tag tone="green">In your plan</Tag> : askBtn(d.name, `Please book a table at ${d.name} (${d.area}) for us.`, "+ Ask to book")}</div>} />)}
      </Section>
      {!area && (
        <>
          <Section icon={ShoppingBag} title="Shopping">
            {g.shop.map((s) => <Row key={s.name} title={s.name} sub={`${s.area} · ${s.what}`} />)}
          </Section>
          <div className="card p-3.5">
            <div className="label mb-1.5">Good to know</div>
            <ul className="space-y-1 text-[13px] list-disc pl-4">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        </>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button onClick={onClick} className={clsx("text-[12px] whitespace-nowrap px-2.5 py-1 rounded-full border font-semibold", on ? "bg-ink text-white border-ink" : "border-line")}>{children}</button>;
}
function Section({ icon: Icon, title, children }: { icon: typeof Home; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 font-bold text-sm mb-1"><Icon size={16} className="text-tbo" /> {title}</div>
      <div className="divide-y divide-line">{children}</div>
    </div>
  );
}
function Row({ title, sub, right }: { title: string; sub: string; right?: React.ReactNode }) {
  return (
    <div className="py-2 flex items-center gap-3">
      <div className="flex-1 min-w-0"><div className="text-[13px] font-semibold">{title}</div><div className="text-[11px] text-mute">{sub}</div></div>
      {right}
    </div>
  );
}

// ---------------- For you: after-trip feedback, taste quiz, ranked ideas, groups, points
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function ForYouTab({ trip }: { trip: Trip }) {
  const t = useTraveller();
  const now = useStore((s) => s.now);
  const addMessage = useStore((s) => s.addMessage);
  const items = activeItems(trip);
  const rateables = items.filter((i) => i.kind === "hotel" || (i.kind === "activity" && i.sell > 0)).slice(0, 5);
  const museumLove = rateables.filter((i) => /museum|observatory/i.test(i.title)).map((i) => t.ratings[i.id] ?? 0);
  const lovesHeritage = museumLove.length > 0 && museumLove.some((r) => r >= 4);

  const ranked = useMemo(() => {
    return DESTINATIONS.map((d) => {
      const why: string[] = [];
      let score = 0;
      const match = d.vibes.filter((v) => t.vibes.includes(v));
      if (match.length) { score += 3 * match.length; why.push(`Loves ${match.map((m) => VIBES.find((v) => v.key === m)?.label.toLowerCase()).join(" and ")}`); }
      if (lovesHeritage && d.vibes.includes("heritage")) { score += 2; why.push("You rated the museums highly"); }
      if (d.months.includes(t.month)) { score += 2; why.push(`In season in ${MONTHS[t.month - 1]}`); } else score -= 2;
      if (d.hours <= t.maxHours) score += 1.5; else score -= 2;
      if (d.costPP * 1 <= t.budgetPP) score += 1; else { score -= 1.5; why.push("Above budget"); }
      if (d.availability === "few") why.push("Selling fast");
      return { d, score, why };
    }).sort((a, b) => b.score - a.score);
  }, [t.vibes, t.month, t.maxHours, t.budgetPP, lovesHeritage]);
  const near = ranked.filter((r) => r.d.hours <= 6).slice(0, 3);
  const far = ranked.filter((r) => r.d.hours > 6).slice(0, 3);

  const bookedDaysAhead = Math.max(0, Math.round(hoursBetween(trip.createdAt, trip.start) / 24));
  const base = Math.round(items.reduce((s, i) => s + i.sell, 0) / 1000);
  const early = bookedDaysAhead >= 90 ? Math.round(base * 0.2) : 0;
  const tripOver = toMs(now) > toMs(trip.end);

  return (
    <div className="p-4 space-y-5">
      <div className="card p-4">
        <div className="flex items-center gap-2 font-bold text-sm"><Heart size={16} className="text-tbo" /> How was {trip.destination}?</div>
        <div className="text-[12px] text-mute">{tripOver ? "Your trip is over. Two minutes of feedback makes your next trip better." : "We ask this after you return. You can try it now in the demo."}</div>
        {t.feedbackSent ? (
          <div className="mt-3 rounded-lg bg-green-soft text-green text-[13px] font-semibold p-2.5">Thanks! Your ratings now shape the ideas below{t.share.feedback ? " and are shared with your agent." : "."}</div>
        ) : (
          <>
            <div className="mt-2 divide-y divide-line">
              {rateables.map((i) => (
                <div key={i.id} className="py-2 flex items-center gap-2">
                  <div className="flex-1 text-[13px] truncate">{i.title.split(",")[0]}</div>
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button key={s} onClick={() => t.rate(i.id, s)} aria-label={`${s} stars`}>
                        <Star size={17} className={(t.ratings[i.id] ?? 0) >= s ? "fill-[#F2A541] text-[#F2A541]" : "text-line"} />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-2 text-[13px] items-center">
              <span>Go back again?</span>
              <Chip on={t.wouldReturn === true} onClick={() => t.set({ wouldReturn: true })}>Yes</Chip>
              <Chip on={t.wouldReturn === false} onClick={() => t.set({ wouldReturn: false })}>Try somewhere new</Chip>
            </div>
            <button className="btn btn-primary w-full justify-center mt-3" onClick={() => t.set({ feedbackSent: true })}>Send feedback</button>
          </>
        )}
      </div>

      <div>
        <div className="font-bold text-sm">What kind of places do you love?</div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {VIBES.map((v) => (
            <button key={v.key} onClick={() => t.toggleVibe(v.key)} data-testid={`vibe-${v.key}`} className={clsx("text-[13px] px-3 py-1.5 rounded-full border font-semibold", t.vibes.includes(v.key) ? "bg-tbo text-white border-tbo" : "border-line")}>
              {v.emoji} {v.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2 mt-3 text-[12px]">
          <Field label="When">
            <select value={t.month} onChange={(e) => t.set({ month: Number(e.target.value) })} className="w-full border border-line rounded px-1.5 py-1">
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </Field>
          <Field label="Max travel">
            <select value={t.maxHours} onChange={(e) => t.set({ maxHours: Number(e.target.value) })} className="w-full border border-line rounded px-1.5 py-1">
              {[4, 6, 8, 12].map((h) => <option key={h} value={h}>{h} h</option>)}
            </select>
          </Field>
          <Field label="Budget pp">
            <select value={t.budgetPP} onChange={(e) => t.set({ budgetPP: Number(e.target.value) })} className="w-full border border-line rounded px-1.5 py-1">
              {[15000, 25000, 40000, 70000, 200000].map((b) => <option key={b} value={b}>{inr(b)}</option>)}
            </select>
          </Field>
        </div>
      </div>

      <IdeaList title={`Near ${trip.origin} (up to 6 h)`} list={near} />
      <IdeaList title="Worth the journey" list={far} />

      <div>
        <div className="flex items-center gap-1.5 font-bold text-sm mb-1"><Users size={16} className="text-tbo" /> Travel groups from {trip.origin}</div>
        <div className="text-[12px] text-mute mb-1">Join other travellers on a group departure, run by TBO agents.</div>
        <div className="divide-y divide-line">
          {TRAVEL_GROUPS.map((g) => (
            <Row key={g.name} title={g.name} sub={`${g.when} · ${g.seats} of ${g.of} seats left · from ${inr(g.price)} pp`} right={trip.messages.some((m) => m.text.includes(g.name)) ? <Tag tone="blue">Sent to {AGENT.split(" ")[0]}</Tag> : <button data-testid="ask-join" onClick={() => addMessage(trip.id, { at: now, from: "traveller", channel: "portal", text: `We would like to join the group departure: ${g.name}.` })} className="text-[12px] font-semibold text-white bg-tblue rounded-full px-2.5 py-1">Ask to join</button>} />
          ))}
        </div>
      </div>

      <div className="card p-4 bg-tbo-soft border-tbo-soft">
        <div className="label text-tbo">TWIN points</div>
        <div className="text-2xl font-extrabold num mt-1">{(base + early).toLocaleString("en-IN")}</div>
        <div className="text-[12px]">1 point per ₹1,000 spent{early ? ` + ${early.toLocaleString("en-IN")} early-booking bonus (booked ${bookedDaysAhead} days ahead)` : ""}. Use them on your next trip with any TBO agent.</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[500, 1000].map((v) => {
            const unlocked = base + early >= v;
            return (
              <div key={v} data-testid="reward-voucher" className={clsx("rounded-lg border-2 border-dashed p-2 text-center", unlocked ? "border-tbo bg-white" : "border-line opacity-60")}>
                <div className="text-lg font-extrabold num">{inr(v)}</div>
                <div className="text-[11px]">{unlocked ? "Voucher unlocked" : `${(v - base - early).toLocaleString("en-IN")} points to go`}</div>
              </div>
            );
          })}
        </div>
        <div className="text-[11px] text-mute mt-1.5">500 points = ₹500 off a future trip. Book 90+ days ahead for 20% extra points.</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="text-mute font-semibold">{label}</span>{children}</label>;
}

function IdeaList({ title, list }: { title: string; list: { d: Destination; why: string[] }[] }) {
  return (
    <div>
      <div className="font-bold text-sm mb-1.5">{title}</div>
      <div className="space-y-2">
        {list.map(({ d, why }) => (
          <div key={d.name} className="card p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-[14px]">{d.name} <span className="text-mute font-normal text-[12px]">· {d.region}</span></div>
                <div className="text-[12px] text-mute">{d.note}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[13px] font-bold num">{inr(d.costPP)}</div>
                <div className="text-[11px] text-mute">pp, 3–4 nights</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <Tag tone="blue">{d.hours} h by {d.mode}</Tag>
              {d.international && <Tag tone="blue">Visa: handled by your agent</Tag>}
              {why.map((w) => <Tag key={w} tone={w === "Above budget" ? "red" : "green"}>{w}</Tag>)}
            </div>
          </div>
        ))}
      </div>
      <div className="text-[11px] text-mute mt-1">Indicative prices and travel times. Ranked by your tastes, season, distance, budget and availability.</div>
    </div>
  );
}
