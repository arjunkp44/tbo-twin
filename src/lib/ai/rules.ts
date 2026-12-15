// Rule-based understanding. Used when no AI key is set, when the AI call fails, or when the
// AI's confidence is low. Keeps the demo working offline and gives a measurable baseline.
import type { ChangeRequest, Trip } from "../types";
import type { TripBrief } from "../engine/compose";

const NUM_WORDS: Record<string, number> = { one: 1, a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, couple: 2 };

function num(s: string | undefined): number | undefined {
  if (!s) return undefined;
  const n = Number(s);
  if (!Number.isNaN(n)) return n;
  return NUM_WORDS[s.toLowerCase()];
}

export function parseChangeRules(text: string): ChangeRequest {
  const t = text.toLowerCase();
  const daysM = t.match(/(\d+|one|two|three|four|five|six|seven|a|couple of)\s*(day|days|week|weeks)/);
  let shift: number | undefined;
  if (daysM) {
    const n = num(daysM[1].replace(" of", "")) ?? 1;
    shift = daysM[2].startsWith("week") ? n * 7 : n;
  }
  const earlier = /(earlier|prepone|advance|bring forward|before)/.test(t);
  if (/(cancel(l)?ed|cancellation of).*(flight)|flight.*cancel(l)?ed/.test(t)) {
    return { type: "flight_cancelled", summary: "Outbound flight cancelled by the airline", confidence: 0.8, source: "rules" };
  }
  const delayM = t.match(/delay(ed)?\D{0,20}(\d+)\s*(h|hour|hours|hrs)/) ?? t.match(/(\d+)\s*(h|hour|hours|hrs)\D{0,15}delay/);
  if (delayM || /\bdelay/.test(t)) {
    const h = delayM ? Number(delayM[2] ?? delayM[1]) : 6;
    return { type: "flight_delay", delayHours: h, summary: `Outbound flight delayed by ${h} hours`, confidence: delayM ? 0.85 : 0.5, source: "rules" };
  }
  if (/(cancel|call off|not able to travel|can't travel|cannot travel)/.test(t) && !/(move|shift|push|postpone)/.test(t)) {
    return { type: "cancel_trip", summary: "Traveller wants to cancel the trip", confidence: 0.75, source: "rules" };
  }
  if (/(move|shift|push|postpone|reschedule|later|earlier|prepone|change (the )?dates)/.test(t)) {
    const days = (shift ?? 7) * (earlier ? -1 : 1);
    return { type: "date_shift", shiftDays: days, summary: `Move the trip ${Math.abs(days)} days ${days > 0 ? "later" : "earlier"}`, confidence: shift ? 0.85 : 0.55, source: "rules" };
  }
  return { type: "question", summary: "General question, no booking change detected", confidence: 0.4, source: "rules" };
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const INTERESTS: Record<string, string[]> = {
  museums: ["museum", "museums", "history buff", "art"],
  history: ["history", "castle", "palace", "heritage"],
  science: ["science", "space", "dinosaur"],
  kids: ["kids", "children", "family", "son", "daughter"],
  views: ["view", "skyline", "river", "eye"],
  theatre: ["theatre", "theater", "musical", "show"],
  film: ["harry", "film", "movie", "wizard"],
  nature: ["garden", "park", "nature"],
  shopping: ["shopping", "toys"],
};

export function parseBriefRules(text: string, year = 2027): Partial<TripBrief> {
  const t = text.toLowerCase();
  const b: Partial<TripBrief> = {};
  const dest = text.match(/\b(?:to|visit|in)\s+([A-Z][a-zA-Z]+)/);
  if (dest) b.destination = dest[1];
  if (/london/.test(t)) b.destination = "London";
  const from = text.match(/\bfrom\s+([A-Z][a-zA-Z]+)/);
  if (from) b.origin = from[1];
  const adults = t.match(/(\d+|two|three|four)\s*adults?/);
  if (adults) b.adults = num(adults[1]);
  else if (/(wife|husband|my family|with family|we )/.test(t)) b.adults = 2;
  const kidsAges = t.match(/(?:kids?|children|son|daughter)[^.]*?(\d{1,2})\s*(?:and|&|,)\s*(\d{1,2})/);
  if (kidsAges) b.childAges = [Number(kidsAges[1]), Number(kidsAges[2])];
  const budget = t.match(/(\d+(?:\.\d+)?)\s*(lakh|lac|l\b|k\b)/) ?? t.match(/₹\s?([\d,]+)/);
  if (budget) {
    const v = Number(String(budget[1]).replace(/,/g, ""));
    b.budget = budget[2]?.startsWith("la") || budget[2] === "l" ? v * 100_000 : budget[2] === "k" ? v * 1000 : v;
  }
  const nights = t.match(/(\d+|five|six|seven|eight)\s*(nights|days)/);
  if (nights) b.nights = (num(nights[1]) ?? 6) - (nights[2] === "days" ? 1 : 0);
  const date = t.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december)/);
  const month = MONTHS.findIndex((m) => t.includes(m));
  if (date) b.startDate = `${year}-${String(MONTHS.indexOf(date[2]) + 1).padStart(2, "0")}-${date[1].padStart(2, "0")}`;
  else if (month >= 0) b.startDate = `${year}-${String(month + 1).padStart(2, "0")}-15`;
  const interests = Object.entries(INTERESTS).filter(([, words]) => words.some((w) => t.includes(w))).map(([k]) => k);
  if (interests.length) b.interests = interests;
  if (/(veg|vegetarian|jain)/.test(t)) b.vegetarian = true;
  if (/(relaxed|slow|easy pace)/.test(t)) b.pace = "relaxed";
  if (/(packed|see everything|max)/.test(t)) b.pace = "packed";
  return b;
}

/** Plain-language message templates, used when no AI key is set. */
export function draftRules(kind: "traveller_options" | "supplier" | "confirmation", ctx: { trip: Trip; title?: string; detail?: string; amount?: number }): string {
  const first = ctx.trip.leadName.split(" ")[0];
  switch (kind) {
    case "traveller_options":
      return `Hi ${first}, we have worked out your options for this change. Please open the link and approve the one you prefer. Nothing changes until you approve.`;
    case "supplier":
      return `Dear partner, regarding booking ${ctx.trip.id} (${ctx.title}): ${ctx.detail}. Please confirm at your earliest. Thank you, ${ctx.trip.agency} via TBO.`;
    case "confirmation":
      return `Hi ${first}, done. ${ctx.title}. ${ctx.amount !== undefined ? (ctx.amount >= 0 ? `Amount payable: ₹${ctx.amount.toLocaleString("en-IN")}.` : `Refund due: ₹${Math.abs(ctx.amount).toLocaleString("en-IN")}.`) : ""} Updated vouchers are in your trip page.`;
  }
}
