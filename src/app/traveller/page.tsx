"use client";
// Where the traveller's journey starts: sign in, see your trips, or ask your agent to plan a new one.
import { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowLeft, BadgeCheck, CalendarDays, CheckCircle2, ChevronRight, Clock, Flag, Headphones, Lock, LogOut, MapPin, MessageCircle, Phone, Plus, Send, ShieldCheck, Sparkles, Star, Users, Wallet, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useTraveller } from "@/lib/travellerStore";
import { AGENCY, AGENT } from "@/lib/data/seed";
import { AGENTS, DESTINATIONS, VIBES, type AgentProfile, type Vibe } from "@/lib/data/traveller";
import { fmtDate, fmtShort } from "@/lib/engine/time";
import { inr } from "@/components/ui";

function useHydrated() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    setOk(true);
    const on = (e: StorageEvent) => {
      if (e.key === "tbo-twin-demo-v1") useStore.persist.rehydrate();
      if (e.key === "tbo-twin-traveller-v1") useTraveller.persist.rehydrate();
    };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
  return ok;
}

export default function TravellerHome() {
  const hydrated = useHydrated();
  const signedIn = useTraveller((s) => s.signedIn);
  const [view, setView] = useState<"home" | "plan" | "sent">("home");
  const [sentId, setSentId] = useState("");

  return (
    <div className="min-h-screen bg-[#ECEEF1] sm:py-6 flex justify-center">
      <div className="w-full sm:w-[430px] bg-white sm:rounded-[28px] sm:shadow-xl sm:border border-line flex flex-col sm:h-[calc(100vh-48px)] min-h-screen sm:min-h-0 overflow-hidden">
        {!hydrated ? null : !signedIn ? (
          <SignIn />
        ) : view === "plan" ? (
          <PlanTrip onBack={() => setView("home")} onSent={(id) => { setSentId(id); setView("sent"); }} />
        ) : view === "sent" ? (
          <Sent id={sentId} onDone={() => setView("home")} />
        ) : (
          <Home onPlan={() => setView("plan")} />
        )}
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-1 text-xs font-semibold">
      <BadgeCheck size={14} /> {AGENCY.split(",")[0]} · TBO verified agent
    </div>
  );
}

function SignIn() {
  const t = useTraveller();
  const { log, now } = useStore();
  const [name, setName] = useState(t.name);
  const [phone, setPhone] = useState(t.phone);
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [otp, setOtp] = useState("");
  return (
    <div className="flex-1 flex flex-col">
      <div className="bg-tbo text-white px-6 pt-8 pb-10">
        <Brand />
        <div className="text-2xl font-extrabold mt-6">Your trips, your agent, one place</div>
        <div className="text-sm opacity-95 mt-1">Plan a new trip, follow every booking, and approve changes without a phone call.</div>
      </div>
      <div className="p-6 -mt-6 bg-white rounded-t-3xl flex-1 space-y-4">
        <div className="text-lg font-extrabold">Sign in</div>
        {step === "phone" ? (
          <>
            <label className="block">
              <span className="text-xs text-mute">Your name</span>
              <input data-testid="signin-name" value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-line rounded-lg px-3 py-2.5 text-sm" />
            </label>
            <label className="block">
              <span className="text-xs text-mute">Mobile number</span>
              <input data-testid="signin-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full border border-line rounded-lg px-3 py-2.5 text-sm num" />
            </label>
            <button data-testid="send-otp" className="btn btn-primary w-full justify-center py-2.5" disabled={!name.trim() || phone.replace(/\D/g, "").length < 10} onClick={() => setStep("otp")}>
              Send one-time code
            </button>
          </>
        ) : (
          <>
            <div className="text-sm">We sent a 4-digit code to <b className="num">{phone}</b> by SMS and WhatsApp.</div>
            <input
              data-testid="otp"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              placeholder="• • • •"
              className="w-full border border-line rounded-lg px-3 py-3 text-center text-xl tracking-[0.6em] num"
            />
            <div className="text-[11px] text-mute">Demo: any 4 digits work. No real SMS is sent.</div>
            <button data-testid="verify" className="btn btn-primary w-full justify-center py-2.5" disabled={otp.length !== 4} onClick={() => t.signIn(name.trim(), phone)}>
              Verify and continue
            </button>
            <button className="text-xs text-tblue" onClick={() => setStep("phone")}>Change number</button>
          </>
        )}
        {t.helpRequested ? (
          <div data-testid="help-confirm" className="rounded-xl bg-green-soft p-3 text-xs text-ink flex gap-2">
            <Headphones size={16} className="text-green shrink-0" />
            <span><b>A TBO travel helper will call {phone} within 30 minutes.</b> They will set up the app with you on the phone, or take your trip request by voice and WhatsApp instead.</span>
          </div>
        ) : (
          <button data-testid="request-help" onClick={() => { t.requestHelp(); log({ at: now, tripId: "HELP", actor: `Traveller: ${name}`, action: "Asked for a guided call to set up the app" }); }} className="w-full rounded-xl border border-line p-3 text-left flex gap-2.5 items-center">
            <Headphones size={18} className="text-tbo shrink-0" />
            <span className="flex-1 text-xs"><b className="block text-sm">Not comfortable with apps?</b>Request a call. We will set it up with you, step by step.</span>
            <ChevronRight size={16} className="text-mute" />
          </button>
        )}
        <div className="rounded-xl bg-soft p-3 text-xs text-mute flex gap-2">
          <ShieldCheck size={16} className="text-green shrink-0" />
          <span>Your agent is verified by TBO. Payments go to TBO&apos;s collection account, never a personal one, and you choose what your agent can see.</span>
        </div>
      </div>
    </div>
  );
}

function Home({ onPlan }: { onPlan: () => void }) {
  const { name, phone, signOut, agent: agentName } = useTraveller();
  const [showAgent, setShowAgent] = useState(false);
  const agent = AGENTS.find((a) => a.name === agentName) ?? AGENTS[0];
  const { trips, tripRequests, now } = useStore();
  const mine = tripRequests.filter((r) => r.phone === phone);
  const bookedIds = mine.map((r) => r.tripId).filter(Boolean) as string[];
  const myTrips = trips.filter((t) => t.leadName === name || bookedIds.includes(t.id) || (name === "Rohan Mehta" && t.id === "TBOH4821937"));
  const open = mine.filter((r) => r.status !== "booked");
  return (
    <>
      <div className="bg-tbo text-white px-5 pt-5 pb-5">
        <div className="flex items-center justify-between">
          <Brand />
          <button data-testid="signout" onClick={signOut} className="text-xs flex items-center gap-1 opacity-90"><LogOut size={13} /> Sign out</button>
        </div>
        <div className="text-xl font-extrabold mt-3">Hi {name.split(" ")[0]}</div>
        <div className="text-xs opacity-95">Your agent: {agent.name}, {agent.agency}</div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <button data-testid="agent-card" onClick={() => setShowAgent(true)} className="w-full card p-3 flex items-center gap-3 text-left">
          <span className="w-10 h-10 rounded-full bg-tblue-soft text-tblue font-extrabold flex items-center justify-center shrink-0">{agent.name.split(" ").map((w) => w[0]).join("")}</span>
          <span className="flex-1">
            <span className="block font-bold text-sm">{agent.name} <BadgeCheck size={14} className="inline text-green" /></span>
            <span className="block text-xs text-mute">{agent.agency} · <Star size={11} className="inline text-amber" /> {agent.rating} · {agent.trips.toLocaleString("en-IN")} trips · replies in {agent.reply}</span>
          </span>
          <span className="text-[11px] text-tblue font-semibold">Profile</span>
        </button>
        <button data-testid="plan-new" onClick={onPlan} className="w-full rounded-2xl bg-tbo-soft border border-tbo/30 p-4 text-left flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-tbo text-white flex items-center justify-center shrink-0"><Plus size={20} /></span>
          <span className="flex-1">
            <span className="block font-extrabold">Plan a new trip</span>
            <span className="block text-xs text-mute">Tell us where, when and who. {AGENT.split(" ")[0]} sends you priced options.</span>
          </span>
          <ChevronRight size={18} className="text-tbo" />
        </button>

        {open.length > 0 && (
          <div>
            <div className="label mb-2">Being planned</div>
            {open.map((r) => (
              <div key={r.id} data-testid="request-card" className="card p-3 mb-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold">{r.destination}</div>
                  <span className="text-[10px] font-bold bg-amber-soft text-ink px-2 py-0.5 rounded-full">{r.status === "new" ? "SENT TO AGENT" : "OPTIONS BEING PRICED"}</span>
                </div>
                <div className="text-xs text-mute mt-1 line-clamp-2">{r.text}</div>
                <div className="text-[11px] text-mute mt-1.5 flex items-center gap-1"><Clock size={11} /> Request {r.id} · {AGENT.split(" ")[0]} usually replies within 2 hours</div>
              </div>
            ))}
          </div>
        )}

        <div>
          <div className="label mb-2">My trips</div>
          {myTrips.length === 0 && <div className="text-sm text-mute card p-4">No booked trips yet. Start one above.</div>}
          {myTrips.map((t) => {
            const total = t.items.filter((i) => i.status !== "cancelled").reduce((s, i) => s + i.sell, 0);
            const upcoming = t.start > now;
            return (
              <Link key={t.id} href={`/traveller/${t.id}`} data-testid={`trip-${t.id}`} className="card p-3 mb-2 flex items-center gap-3 hover:border-tbo">
                <span className="w-10 h-10 rounded-xl bg-tblue-soft text-tblue flex items-center justify-center shrink-0"><MapPin size={18} /></span>
                <span className="flex-1">
                  <span className="block font-bold">{t.destination}</span>
                  <span className="block text-xs text-mute num">{fmtDate(t.start)} to {fmtShort(t.end)} · {t.travellers.length} travellers · {inr(total)}</span>
                </span>
                <span className={clsx("text-[10px] font-bold px-2 py-0.5 rounded-full", upcoming ? "bg-green-soft text-green" : "bg-soft text-mute")}>{upcoming ? "BOOKED" : "PAST"}</span>
              </Link>
            );
          })}
        </div>

        {showAgent && <AgentSheet current={agent} onClose={() => setShowAgent(false)} />}
        <div className="rounded-xl bg-soft p-3 text-xs text-mute">
          <div className="font-bold text-ink mb-1">How it works</div>
          <ol className="list-decimal pl-4 space-y-0.5">
            <li>Send your trip idea here, or on WhatsApp.</li>
            <li>Your agent prices options from TBO and you pick one.</li>
            <li>Every booking, charge and refund deadline appears in your trip.</li>
            <li>Plans change? Ask in Chat and approve the new option.</li>
            <li>Chat is with your real agent, not a bot. TWIN only helps the agent work faster.</li>
          </ol>
        </div>
      </div>
    </>
  );
}

const PLACES = ["London", ...DESTINATIONS.filter((d) => d.name !== "London").map((d) => d.name)];
const PACES = ["Relaxed", "Balanced", "Packed"] as const;

function PlanTrip({ onBack, onSent }: { onBack: () => void; onSent: (id: string) => void }) {
  const { name, phone, agent: AGENT } = useTraveller();
  const addTripRequest = useStore((s) => s.addTripRequest);
  const [destination, setDestination] = useState("London");
  const [from, setFrom] = useState("Delhi");
  const [start, setStart] = useState("2027-06-14");
  const [nights, setNights] = useState(5);
  const [adults, setAdults] = useState(2);
  const [kids, setKids] = useState("8, 12");
  const [budget, setBudget] = useState(5);
  const [veg, setVeg] = useState(true);
  const [pace, setPace] = useState<(typeof PACES)[number]>("Balanced");
  const [likes, setLikes] = useState<Vibe[]>(["heritage", "food"]);
  const [notes, setNotes] = useState("Kids love museums and science.");

  const d = new Date(start + "T00:00");
  const dateWords = isNaN(d.getTime()) ? "" : `${d.getDate()} ${d.toLocaleString("en-GB", { month: "long" })}`;
  const ages = kids.split(/[,\s]+/).map(Number).filter((n) => n > 0 && n < 18);
  const likeWords = likes.map((v) => VIBES.find((x) => x.key === v)?.label.toLowerCase()).filter(Boolean).join(", ");
  const text =
    `Hi ${AGENT.split(" ")[0]}! We want to go to ${destination}, flying from ${from}, on ${dateWords} for ${nights} nights. ` +
    `We are ${adults} adults${ages.length ? `, with kids aged ${ages.join(" and ")}` : ""}. Budget is about ${budget} lakh. ` +
    `${veg ? "We are vegetarian. " : ""}${pace === "Relaxed" ? "We like a relaxed pace. " : pace === "Packed" ? "We want to see everything. " : ""}` +
    `${likeWords ? `We like ${likeWords}. ` : ""}${notes}`.trim();

  function send() {
    const id = addTripRequest({ name, phone, destination, text });
    onSent(id);
  }

  return (
    <>
      <div className="bg-tbo text-white px-5 pt-5 pb-4">
        <button onClick={onBack} className="text-xs flex items-center gap-1 opacity-90"><ArrowLeft size={13} /> My trips</button>
        <div className="text-xl font-extrabold mt-2">Plan a new trip</div>
        <div className="text-xs opacity-95">Five quick answers. Your agent does the rest.</div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
        <Field icon={MapPin} label="Where to?">
          <select data-testid="plan-dest" value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full border border-line rounded-lg px-3 py-2">
            {PLACES.map((p) => <option key={p}>{p}</option>)}
          </select>
          <input value={from} onChange={(e) => setFrom(e.target.value)} className="w-full border border-line rounded-lg px-3 py-2 mt-2" placeholder="Leaving from" />
          {destination !== "London" && <div className="text-[11px] text-amber mt-1">Prototype note: priced options use the London demo inventory; other places go live with TBO&apos;s full API.</div>}
        </Field>
        <Field icon={CalendarDays} label="When?">
          <div className="flex gap-2">
            <input data-testid="plan-date" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="flex-1 border border-line rounded-lg px-3 py-2" />
            <select value={nights} onChange={(e) => setNights(Number(e.target.value))} className="border border-line rounded-lg px-2 py-2">
              {[2, 3, 4, 5, 6, 7, 8, 10].map((n) => <option key={n} value={n}>{n} nights</option>)}
            </select>
          </div>
        </Field>
        <Field icon={Users} label="Who is going?">
          <div className="flex gap-2 items-center">
            <select value={adults} onChange={(e) => setAdults(Number(e.target.value))} className="border border-line rounded-lg px-2 py-2">
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} adult{n > 1 ? "s" : ""}</option>)}
            </select>
            <input value={kids} onChange={(e) => setKids(e.target.value)} className="flex-1 border border-line rounded-lg px-3 py-2" placeholder="Kids' ages, e.g. 8, 12" />
          </div>
          <label className="flex items-center gap-2 mt-2 text-xs"><input type="checkbox" checked={veg} onChange={(e) => setVeg(e.target.checked)} /> Vegetarian food</label>
        </Field>
        <Field icon={Wallet} label="Total budget">
          <div className="flex items-center gap-3">
            <input type="range" min={1} max={15} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="flex-1 accent-[#F26B25]" />
            <span className="font-bold num w-20 text-right">₹{budget} lakh</span>
          </div>
        </Field>
        <Field icon={Sparkles} label="What do you enjoy?">
          <div className="flex flex-wrap gap-1.5">
            {VIBES.map((v) => (
              <button key={v.key} onClick={() => setLikes(likes.includes(v.key) ? likes.filter((x) => x !== v.key) : [...likes, v.key])}
                className={clsx("text-xs rounded-full px-2.5 py-1 border", likes.includes(v.key) ? "bg-tbo text-white border-tbo" : "bg-white border-line")}>
                {v.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5 mt-2">
            {PACES.map((p) => (
              <button key={p} onClick={() => setPace(p)} className={clsx("flex-1 text-xs rounded-lg py-1.5 border", pace === p ? "border-tbo bg-tbo-soft font-bold" : "border-line")}>{p}</button>
            ))}
          </div>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full border border-line rounded-lg px-3 py-2 mt-2" placeholder="Anything else? Occasions, must-sees, mobility needs" />
        </Field>
        <div className="rounded-xl bg-soft p-3">
          <div className="label mb-1">What {AGENT.split(" ")[0]} will receive</div>
          <div className="text-xs text-ink">{text}</div>
        </div>
        <div className="text-[11px] text-mute flex gap-1.5"><Lock size={12} className="shrink-0 mt-0.5" /> Nothing is booked or charged until you approve an option.</div>
      </div>
      <div className="p-3 border-t border-line">
        <button data-testid="plan-send" onClick={send} className="btn btn-primary w-full justify-center py-2.5"><Send size={15} /> Send to my agent</button>
      </div>
    </>
  );
}

function Field({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 font-bold mb-1.5"><Icon size={15} className="text-tbo" /> {label}</div>
      {children}
    </div>
  );
}

function Sent({ id, onDone }: { id: string; onDone: () => void }) {
  const AGENT = useTraveller((s) => s.agent);
  const steps = [
    ["Request sent", `${AGENT} has it on the New trip screen`, true],
    ["Options priced from TBO", "Usually within 2 hours, with every cancellation rule attached", false],
    ["You pick one", "Approve here or on WhatsApp. Nothing is charged before that", false],
    ["Trip appears in My trips", "Bookings, payments, refund deadlines and changes in one place", false],
  ] as const;
  return (
    <div className="flex-1 flex flex-col p-6">
      <div className="flex-1">
        <div className="w-14 h-14 rounded-full bg-green-soft text-green flex items-center justify-center"><CheckCircle2 size={30} /></div>
        <div className="text-xl font-extrabold mt-4">Sent to {AGENT.split(" ")[0]}</div>
        <div className="text-sm text-mute">Request {id}</div>
        <ol className="mt-6 space-y-4">
          {steps.map(([h, d, done], i) => (
            <li key={h} className="flex gap-3">
              <span className={clsx("w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0", done ? "bg-green text-white" : "bg-soft text-mute")}>{i + 1}</span>
              <span>
                <span className="block font-bold text-sm">{h}</span>
                <span className="block text-xs text-mute">{d}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
      <button data-testid="sent-done" onClick={onDone} className="btn btn-primary w-full justify-center py-2.5">Back to my trips</button>
    </div>
  );
}

function AgentSheet({ current, onClose }: { current: AgentProfile; onClose: () => void }) {
  const setAgent = useTraveller((s) => s.setAgent);
  const a = current;
  const facts: [string, string][] = [
    ["TBO agent ID", a.tboId],
    ["On TBO since", String(a.since)],
    ["Trips handled", a.trips.toLocaleString("en-IN")],
    ["Rating", `${a.rating} from ${a.reviews} verified travellers`],
    ["Complaints", a.complaints],
    ["Usually replies in", a.reply],
    ["Languages", a.languages.join(", ")],
    ["Good at", a.speciality],
  ];
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div data-testid="agent-sheet" className="bg-white w-full sm:w-[400px] rounded-t-2xl sm:rounded-2xl p-5 max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-extrabold">Your travel agent</div>
          <button onClick={onClose} aria-label="Close" className="p-1"><X size={18} /></button>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="w-12 h-12 rounded-full bg-tblue-soft text-tblue text-lg font-extrabold flex items-center justify-center">{a.name.split(" ").map((w) => w[0]).join("")}</span>
          <div>
            <div className="font-bold">{a.name}</div>
            <div className="text-xs text-mute">{a.agency}, {a.city}</div>
          </div>
        </div>
        <div className="mt-3 rounded-lg bg-green-soft text-green text-xs font-semibold p-2 flex gap-1.5 items-center"><ShieldCheck size={15} /> Verified by TBO: business KYC, GST and bank account checked</div>
        <dl className="mt-2 text-[13px] divide-y divide-line">
          {facts.map(([k, v]) => (
            <div key={k} className="py-1.5 flex gap-3"><dt className="w-32 text-mute shrink-0">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        <div className="flex gap-2 mt-3">
          <a href="#" className="btn btn-ghost flex-1 justify-center text-xs"><Phone size={14} /> Call</a>
          <a href="#" className="btn btn-ghost flex-1 justify-center text-xs"><MessageCircle size={14} /> WhatsApp</a>
        </div>
        <div className="label mt-4 mb-1.5">Choose a different verified agent</div>
        {AGENTS.filter((x) => x.name !== a.name).map((x) => (
          <div key={x.name} className="border-t border-line py-2 flex items-center gap-2">
            <div className="flex-1">
              <div className="text-sm font-bold">{x.name} <BadgeCheck size={13} className="inline text-green" /></div>
              <div className="text-[11px] text-mute">{x.agency} · <Star size={10} className="inline text-amber" /> {x.rating} · {x.speciality}</div>
            </div>
            <button data-testid="switch-agent" onClick={() => { setAgent(x.name); onClose(); }} className="text-xs font-semibold text-white bg-tblue rounded-full px-2.5 py-1">Switch</button>
          </div>
        ))}
        <div className="text-[11px] text-mute mt-2">Your booked trips stay with the agent who booked them; new requests go to the agent you choose. Agencies that fail TBO&apos;s checks are removed from this list.</div>
        <button className="text-[11px] text-red mt-2 flex items-center gap-1"><Flag size={12} /> Report a suspicious agent or payment request</button>
        <div className="text-[10px] text-mute mt-2">Prototype: agent profiles and IDs are illustrative.</div>
      </div>
    </div>
  );
}
