// Compose: turn a traveller brief into priced, bookable itinerary options from (mock) TBO inventory.
import type { BookingItem, Traveller, Trip } from "../types";
import {
  ACTIVITIES,
  ACTIVITY_POLICY,
  DINING,
  DINING_POLICY,
  FLIGHTS,
  HOTELS,
  NEIGHBOURS,
  TRANSFER,
  type ActivityOffer,
  type FlightOffer,
  type HotelOffer,
} from "../data/inventory";
import { flightPrice, hotelStayPrice, priceFactor, round100 } from "./pricing";
import { addDays, addHours, dateOnly, weekday } from "./time";

export interface TripBrief {
  destination: string;
  origin: string;
  adults: number;
  childAges: number[];
  budget: number; // INR, whole trip
  startDate: string; // YYYY-MM-DD
  nights: number;
  interests: string[];
  vegetarian: boolean;
  pace: "relaxed" | "balanced" | "packed";
  leadName: string;
}

export const EMPTY_BRIEF: TripBrief = {
  destination: "",
  origin: "Delhi",
  adults: 0,
  childAges: [],
  budget: 0,
  startDate: "",
  nights: 0,
  interests: [],
  vegetarian: false,
  pace: "balanced",
  leadName: "",
};

export interface FollowUp {
  key: keyof TripBrief | "kids";
  question: string;
  why: string;
  choices?: string[];
}

/** Ask only the questions whose answers would change the plan. */
export function followUps(b: Partial<TripBrief>): FollowUp[] {
  const q: FollowUp[] = [];
  if (!b.startDate) q.push({ key: "startDate", question: "Which dates are you looking at?", why: "Prices and opening days depend on dates", choices: ["20 May 2027, 6 nights", "Mid June, 5 nights"] });
  if (!b.adults) q.push({ key: "adults", question: "How many adults and children are travelling?", why: "Room type and fares" });
  if (b.childAges === undefined || (b.childAges.length === 0 && (b.adults ?? 0) > 0 && b.interests?.includes("kids")))
    q.push({ key: "kids", question: "How old are the children?", why: "Child fares and age-suitable activities", choices: ["8 and 12", "No children"] });
  if (!b.budget) q.push({ key: "budget", question: "What total budget should I plan around?", why: "Hotel class and flight choice" });
  if (b.vegetarian === undefined || b.vegetarian === null) q.push({ key: "vegetarian", question: "Any food preferences, e.g. vegetarian?", why: "Restaurant picks", choices: ["Vegetarian", "No restrictions"] });
  if (!b.pace) q.push({ key: "pace", question: "Relaxed days or packed sightseeing?", why: "How many activities per day", choices: ["Relaxed", "Balanced", "Packed"] });
  return q.slice(0, 5);
}

export interface PlanDay {
  date: string;
  label: string;
  area: string;
  items: BookingItem[];
}

export interface PlanOption {
  key: string;
  name: string;
  pitch: string;
  flight: FlightOffer;
  hotel: HotelOffer;
  items: BookingItem[];
  days: PlanDay[];
  net: number;
  fitScore: number; // 0-100
  priceCheck: { changed: boolean; note: string };
}

let seq = 0;
function uid(prefix: string) {
  seq += 1;
  return `${prefix}-${Date.now().toString(36).slice(-4)}${seq}`;
}

function conf(prefix: string) {
  return `${prefix}${Math.floor(100000 + Math.random() * 899999)}`;
}

function paxCount(b: TripBrief) {
  return b.adults + b.childAges.length;
}

function interestScore(a: ActivityOffer, b: TripBrief): number {
  let s = a.interests.filter((i) => b.interests.includes(i)).length * 2;
  if (b.childAges.length && a.interests.includes("kids")) s += 1;
  return s;
}

function near(a: string, b: string) {
  return a === b || (NEIGHBOURS[a] ?? []).includes(b);
}

function activityItem(a: ActivityOffer, date: string, b: TripBrief): BookingItem {
  const start = `${date}T${a.startTime}`;
  const net = round100((a.adult * b.adults + a.child * b.childAges.length) * priceFactor(a.code, date));
  return {
    id: uid("act"),
    kind: "activity",
    title: a.name,
    supplier: "TBO Sightseeing",
    start,
    end: addHours(start, a.durationH),
    area: a.area,
    net,
    sell: net,
    pax: paxCount(b),
    policy: ACTIVITY_POLICY,
    dependents: [],
    status: "confirmed",
    confirmation: conf("SS"),
    meta: { code: a.code },
  };
}

function diningFor(area: string, date: string, b: TripBrief, used: Set<string>): BookingItem | null {
  const pool = DINING.filter((d) => (!b.vegetarian || d.veg) && !used.has(d.code));
  const pick = pool.find((d) => d.area === area) ?? pool.find((d) => near(area, d.area)) ?? pool[0];
  if (!pick) return null;
  used.add(pick.code);
  const start = `${date}T19:30`;
  const net = round100(pick.priceFor4 * (paxCount(b) / 4));
  return {
    id: uid("din"),
    kind: "dining",
    title: `Dinner: ${pick.name} (${pick.cuisine}${pick.veg ? ", veg-friendly" : ""})`,
    supplier: pick.name,
    start,
    end: addHours(start, 1.5),
    area: pick.area,
    net,
    sell: net,
    pax: paxCount(b),
    policy: DINING_POLICY,
    dependents: [],
    status: "confirmed",
    confirmation: conf("TB"),
    meta: { code: pick.code, prepaid: "deposit" },
  };
}

/** Build one complete itinerary for a flight + hotel pair. */
export function buildPlan(b: TripBrief, flight: FlightOffer, hotel: HotelOffer, key: string, name: string, pitch: string): PlanOption {
  const outDep = `${b.startDate}T${flight.outDep}`;
  const outArr = addHours(outDep, flight.outDurationH);
  const checkIn = `${dateOnly(outArr)}T14:00`;
  const checkOutDate = dateOnly(addDays(checkIn, b.nights));
  const checkOut = `${checkOutDate}T11:00`;
  const retDep = `${checkOutDate}T${flight.retDep}`;
  const retArr = addHours(retDep, flight.retDurationH);
  const pax = paxCount(b);

  const flightNet = flightPrice(flight.code, flight.adultFare, flight.childFare, b.adults, b.childAges.length, b.startDate);
  const hotelNet = hotelStayPrice(hotel.code, hotel.nightly, checkIn, b.nights);

  const flightItem: BookingItem = {
    id: uid("flt"),
    kind: "flight",
    title: `${flight.carrier} ${flight.code}, ${flight.route} (return)`,
    supplier: flight.carrier,
    start: outDep,
    end: outArr,
    net: flightNet,
    sell: flightNet,
    pax,
    policy: flight.policy,
    dependents: [],
    status: "confirmed",
    confirmation: conf("PNR"),
    meta: { code: flight.code, returnDep: retDep, returnArr: retArr },
  };
  const arrivalTransfer: BookingItem = {
    id: uid("trf"),
    kind: "transfer",
    title: `${TRANSFER.name}: Heathrow to ${hotel.name}`,
    supplier: "TBO Transfers",
    start: addHours(outArr, 0.75),
    end: addHours(outArr, 2),
    area: hotel.area,
    net: TRANSFER.price,
    sell: TRANSFER.price,
    pax,
    policy: TRANSFER.policy,
    dependents: [],
    status: "confirmed",
    confirmation: conf("TR"),
  };
  const hotelItem: BookingItem = {
    id: uid("htl"),
    kind: "hotel",
    title: `${hotel.name}, ${hotel.roomType}`,
    supplier: hotel.name,
    start: checkIn,
    end: checkOut,
    area: hotel.area,
    net: hotelNet,
    sell: hotelNet,
    nights: b.nights,
    pax,
    policy: hotel.policy,
    partner: hotel.partner,
    dependents: [],
    status: "confirmed",
    confirmation: conf("HB"),
    meta: { code: hotel.code, stars: hotel.stars },
  };
  const departTransfer: BookingItem = {
    id: uid("trf"),
    kind: "transfer",
    title: `${TRANSFER.name}: ${hotel.name} to Heathrow`,
    supplier: "TBO Transfers",
    start: addHours(retDep, -4),
    end: addHours(retDep, -2.75),
    area: hotel.area,
    net: TRANSFER.price,
    sell: TRANSFER.price,
    pax,
    policy: TRANSFER.policy,
    dependents: [],
    status: "confirmed",
    confirmation: conf("TR"),
  };
  flightItem.dependents = [arrivalTransfer.id, hotelItem.id];
  arrivalTransfer.dependents = [hotelItem.id];

  // Day-by-day plan: cluster activities by area, respect opening days and arrival time.
  const perDay = b.pace === "relaxed" ? 1 : b.pace === "packed" ? 3 : 2;
  const ranked = [...ACTIVITIES].sort((x, y) => interestScore(y, b) - interestScore(x, b)).filter((a) => interestScore(a, b) > 0);
  const used = new Set<string>();
  const usedDining = new Set<string>();
  const days: PlanDay[] = [];
  const allActivities: BookingItem[] = [];

  for (let d = 0; d <= b.nights; d++) {
    const date = dateOnly(addDays(checkIn, d));
    const isArrival = d === 0;
    const isDeparture = d === b.nights;
    const items: BookingItem[] = [];
    let area = hotel.area;
    if (isArrival) {
      const arrHour = Number(outArr.slice(11, 13));
      const light = ranked.find((a) => !used.has(a.code) && !a.fullDay && Number(a.startTime.slice(0, 2)) >= arrHour + 4 && !a.closedOn.includes(weekday(date)));
      if (light) {
        used.add(light.code);
        items.push(activityItem(light, date, b));
      }
    } else if (!isDeparture) {
      const anchor = ranked.find((a) => !used.has(a.code) && !a.closedOn.includes(weekday(date)));
      if (anchor) {
        used.add(anchor.code);
        area = anchor.area;
        items.push(activityItem(anchor, date, b));
        if (!anchor.fullDay) {
          const endHour = Number(anchor.startTime.slice(0, 2)) + anchor.durationH;
          const mates = ranked.filter(
            (a) => !used.has(a.code) && !a.fullDay && near(anchor.area, a.area) && !a.closedOn.includes(weekday(date)) && Number(a.startTime.slice(0, 2)) >= endHour,
          );
          for (const m of mates.slice(0, perDay - 1)) {
            used.add(m.code);
            items.push(activityItem(m, date, b));
          }
        }
      }
    }
    if (!isDeparture) {
      const dinner = diningFor(isArrival ? hotel.area : area, date, b, usedDining);
      if (dinner) items.push(dinner);
    }
    allActivities.push(...items);
    days.push({
      date,
      label: isArrival ? "Arrive, settle in" : isDeparture ? "Free morning, fly home" : `Explore ${area}`,
      area,
      items,
    });
  }

  // Activities on the arrival day depend on the arrival flight.
  const arrivalDay = days[0];
  for (const it of arrivalDay.items) flightItem.dependents.push(it.id);

  const items = [flightItem, arrivalTransfer, hotelItem, ...allActivities, departTransfer];
  const net = items.reduce((s, i) => s + i.net, 0);

  // Fit: interest coverage, budget headroom, nonstop with kids, hotel near interests.
  const coverage = b.interests.length ? b.interests.filter((i) => allActivities.some((x) => ACTIVITIES.find((a) => a.code === x.meta?.code)?.interests.includes(i))).length / b.interests.length : 1;
  const budgetFit = b.budget ? (net * 1.1 > b.budget ? 0 : 1 - Math.max(0, (b.budget - net * 1.1) / b.budget - 0.1)) : 0.7;
  const hotelFit = hotel.tags.some((t) => b.interests.includes(t)) ? 1 : 0.6;
  const nonstop = flight.stops === 0 ? 1 : b.childAges.length ? 0.4 : 0.8;
  const fitScore = Math.round(100 * (0.35 * coverage + 0.3 * budgetFit + 0.2 * hotelFit + 0.15 * nonstop));

  return {
    key,
    name,
    pitch,
    flight,
    hotel,
    items,
    days,
    net,
    fitScore,
    priceCheck: { changed: false, note: "Not checked yet" },
  };
}

/** Two contrasting options: best fit and best value. */
export function composeOptions(b: TripBrief): PlanOption[] {
  const interestHotels = HOTELS.filter((h) => h.tags.some((t) => b.interests.includes(t)) && h.tags.includes("family")).sort((x, y) => y.nightly - x.nightly);
  const nonstop = FLIGHTS.filter((f) => f.stops === 0).sort((x, y) => x.adultFare - y.adultFare)[0];
  const cheapest = [...FLIGHTS].sort((x, y) => x.adultFare - y.adultFare)[0];
  // Best fit = the best-located hotel that keeps the trip inside budget at a 10% markup.
  const candidates = (interestHotels.length ? interestHotels : HOTELS).map((h) =>
    buildPlan(b, nonstop, h, "fit", "Best fit", `Nonstop flights, ${h.area} base close to what the family wants to see, flexible cancellation.`),
  );
  const best = candidates.find((p) => !b.budget || p.net * 1.1 <= b.budget) ?? candidates[candidates.length - 1];
  const bestHotel = best.hotel;
  const valueHotel = HOTELS.filter((h) => h.code !== bestHotel.code && h.tags.includes("value")).sort((x, y) => x.nightly - y.nightly)[0];
  const value = buildPlan(b, cheapest, valueHotel, "value", "Best value", `One-stop flights and a ${valueHotel.stars}-star ${valueHotel.area} hotel. Lowest price, stricter terms.`);
  return [best, value];
}

/** Simulated TBO PreBook: re-validates every price. One hotel price moves so the check is visible. */
export function priceCheck(plan: PlanOption): PlanOption {
  const hotel = plan.items.find((i) => i.kind === "hotel");
  if (!hotel) return plan;
  const moved = Math.round(hotel.net * 0.018 / 100) * 100;
  const items = plan.items.map((i) => (i.id === hotel.id ? { ...i, net: i.net + moved, sell: i.sell + moved } : i));
  return {
    ...plan,
    items,
    net: plan.net + moved,
    priceCheck: { changed: true, note: `Hotel rate re-validated: +₹${moved.toLocaleString("en-IN")} since search. All other prices confirmed and held for 30 minutes.` },
  };
}

export function applyMarkup(items: BookingItem[], pct: number): BookingItem[] {
  return items.map((i) => ({ ...i, sell: round100(i.net * (1 + pct / 100)) }));
}

export function tripFromPlan(plan: PlanOption, b: TripBrief, markupPct: number, agency: string, now: string): Trip {
  const travellers: Traveller[] = [
    ...Array.from({ length: b.adults }, (_, i) => ({ name: i === 0 ? b.leadName : `Adult ${i + 1}`, type: "adult" as const })),
    ...b.childAges.map((age, i) => ({ name: `Child ${i + 1}`, type: "child" as const, age })),
  ];
  const items = applyMarkup(plan.items, markupPct);
  const flight = items.find((i) => i.kind === "flight")!;
  return {
    id: `TBOH${Math.floor(1_000_000 + Math.random() * 8_999_999)}`,
    agency,
    leadName: b.leadName,
    travellers,
    destination: b.destination,
    origin: b.origin,
    start: flight.start,
    end: String(flight.meta?.returnArr ?? addDays(flight.start, b.nights + 1)),
    items,
    markupPct,
    messages: [],
    tags: b.interests,
    createdAt: now,
  };
}
