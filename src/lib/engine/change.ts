// The Change Desk engine: given a trip, a change request and the time now, produce ranked options.
// Every number here is computed by rules. The AI only parses the request and writes the messages.
import type { BookingItem, ChangeOption, ChangeRequest, PlannedAction, Trip } from "../types";
import { HOTELS } from "../data/inventory";
import { activeItems, cancellationPenalty, changeZone, isPastLcd } from "./policy";
import { flightPrice, hotelStayPrice, round100 } from "./pricing";
import { addDays, addHours, dateOnly, fmtDateTime, fmtShort, hoursBetween, toMs } from "./time";

/** Fee the agency charges the traveller for handling a change. */
export const SERVICE_FEE = 1_500;

function sum(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0);
}

function finalize(trip: Trip, o: Omit<ChangeOption, "travellerDelta" | "agentMarginDelta" | "penalties" | "lostValue"> & { countLost?: boolean }): ChangeOption {
  const m = trip.markupPct / 100;
  const penalties = sum(o.actions.map((a) => a.supplierCost));
  const priceDelta = sum(o.actions.map((a) => a.priceDelta));
  // The traveller pays penalties at cost, price differences with the agent's usual markup, plus the service fee.
  const travellerDelta = round100(penalties + priceDelta * (1 + m) + SERVICE_FEE);
  const agentMarginDelta = round100(priceDelta * m + SERVICE_FEE);
  const lostValue = o.countLost === false ? 0 : sum(o.actions.filter((a) => a.kind === "cancel").map((a) => trip.items.find((i) => i.id === a.itemId)).filter((i) => i?.kind === "activity").map((i) => i!.sell));
  return { ...o, penalties, travellerDelta, agentMarginDelta, lostValue };
}

function shiftItem(item: BookingItem, days: number) {
  return { newStart: addDays(item.start, days), newEnd: addDays(item.end, days) };
}

function hotelOffer(item: BookingItem) {
  return HOTELS.find((h) => h.code === item.meta?.code);
}

function paxSplit(trip: Trip) {
  const adults = trip.travellers.filter((t) => t.type === "adult").length;
  return { adults, children: trip.travellers.length - adults };
}

/** Action for moving one item by `days`, using the cheapest legitimate route for its policy. */
function moveAction(trip: Trip, item: BookingItem, days: number, now: string): PlannedAction {
  const { newStart, newEnd } = shiftItem(item, days);
  if (item.kind === "flight") {
    const { adults, children } = paxSplit(trip);
    const fare = flightFareFor(item, adults, children, newStart);
    const fee = (item.policy.changeFee ?? 0) * item.pax;
    if (cancellationPenalty(item, now) === 0) {
      return {
        itemId: item.id,
        kind: "rebook",
        description: `Re-shop flight: cancel free (outside the 30-day window) and rebook ${String(item.meta?.code ?? "")} on ${fmtDateTime(newStart)} at today's fare. Saves the ₹${fee.toLocaleString("en-IN")} change fee`,
        supplierCost: 0,
        priceDelta: fare - item.net,
        newStart,
        newEnd,
        needsSupplier: true,
        shiftsReturn: true,
      };
    }
    return {
      itemId: item.id,
      kind: "amend",
      description: `Change ${item.title.split(",")[0]} to ${fmtDateTime(newStart)}: change fee ₹${fee.toLocaleString("en-IN")} plus fare difference`,
      supplierCost: fee,
      priceDelta: fare - item.net,
      newStart,
      newEnd,
      needsSupplier: true,
      shiftsReturn: true,
    };
  }
  if (item.kind === "hotel") {
    const offer = hotelOffer(item);
    const newNet = offer ? hotelStayPrice(offer.code, offer.nightly, newStart, item.nights ?? 1) : item.net;
    const hoursBefore = hoursBetween(now, item.start);
    if (!isPastLcd(item, now)) {
      return { itemId: item.id, kind: "amend", description: `Amend ${offer?.name ?? item.title} to ${fmtShort(newStart)} – ${fmtShort(newEnd)} free (before last cancellation date), re-priced for new dates`, supplierCost: 0, priceDelta: newNet - item.net, newStart, newEnd, needsSupplier: true };
    }
    if (item.partner && Math.abs(days) <= item.partner.flexShift.maxShiftDays && hoursBefore > item.partner.flexShift.untilHours) {
      return { itemId: item.id, kind: "flex_shift", description: `Use premium-partner flex: one free date shift to ${fmtShort(newStart)} – ${fmtShort(newEnd)}`, supplierCost: 0, priceDelta: newNet - item.net, newStart, newEnd, needsSupplier: true };
    }
    const pen = cancellationPenalty(item, now);
    return { itemId: item.id, kind: "rebook", description: `Cancel (penalty ₹${pen.toLocaleString("en-IN")}) and rebook for ${fmtShort(newStart)} – ${fmtShort(newEnd)}`, supplierCost: pen, priceDelta: newNet - item.net, newStart, newEnd, needsSupplier: true };
  }
  const pen = cancellationPenalty(item, now);
  if (pen === 0) {
    return { itemId: item.id, kind: "amend", description: `Move to ${fmtDateTime(newStart)} (free)`, supplierCost: 0, priceDelta: 0, newStart, newEnd };
  }
  return { itemId: item.id, kind: "rebook", description: `Cancel (₹${pen.toLocaleString("en-IN")}) and rebook for ${fmtDateTime(newStart)}`, supplierCost: pen, priceDelta: 0, newStart, newEnd };
}

function flightFareFor(item: BookingItem, adults: number, children: number, newStart: string) {
  const code = String(item.meta?.code ?? "");
  const base = { "AI-161": [58_000, 52_000], "BA-256": [71_000, 64_000], "EK-511": [49_000, 44_000] }[code] ?? [item.net / item.pax, item.net / item.pax];
  return flightPrice(code, base[0], base[1], adults, children, dateOnly(newStart));
}

// ---------------------------------------------------------------- date shift

function dateShiftOptions(trip: Trip, days: number, now: string): ChangeOption[] {
  const items = activeItems(trip);
  const zone = changeZone(trip, now);
  const shiftAll = items.map((i) => moveAction(trip, i, days, now));
  const options: ChangeOption[] = [];

  options.push(
    finalize(trip, {
      id: "shift-same",
      title: `Move the whole trip ${days > 0 ? "later" : "earlier"} by ${Math.abs(days)} days, same hotel`,
      summary: "Every booking moves together, so nothing in the chain breaks.",
      actions: shiftAll,
      recovered: sum(shiftAll.filter((a) => a.kind === "flex_shift").map((a) => cancellationPenalty(items.find((i) => i.id === a.itemId)!, now))),
      tradeoffs: ["Keeps the hotel the family chose", "Fare difference depends on the new date"],
    }),
  );

  // Re-shop: same move, but swap the hotel for the cheapest comparable one in or near the same area.
  const hotel = items.find((i) => i.kind === "hotel");
  if (hotel) {
    const current = hotelOffer(hotel);
    const { newStart, newEnd } = shiftItem(hotel, days);
    const alternatives = HOTELS.filter((h) => h.code !== current?.code && h.stars >= (current?.stars ?? 3) && h.tags.includes("family"))
      .map((h) => ({ h, price: hotelStayPrice(h.code, h.nightly, newStart, hotel.nights ?? 1) }))
      .sort((a, b) => a.price - b.price);
    const alt = alternatives[0];
    const sameMove = shiftAll.find((a) => a.itemId === hotel.id)!;
    const stayCostNow = hotel.net + sameMove.priceDelta + sameMove.supplierCost;
    const cancelPen = cancellationPenalty(hotel, now);
    if (alt && alt.price + cancelPen < stayCostNow - 2_000) {
      const reshop: PlannedAction = {
        itemId: hotel.id,
        kind: "rebook",
        description: `Re-shop: cancel ${current?.name ?? "hotel"}${cancelPen ? ` (penalty ₹${cancelPen.toLocaleString("en-IN")})` : " free"} and book ${alt.h.name}, ${alt.h.area} (${alt.h.stars}★) for ${fmtShort(newStart)} – ${fmtShort(newEnd)}`,
        supplierCost: cancelPen,
        priceDelta: alt.price - hotel.net,
        newStart,
        newEnd,
        needsSupplier: true,
        replacement: {
          title: `${alt.h.name}, ${alt.h.roomType}`,
          supplier: alt.h.name,
          area: alt.h.area,
          net: alt.price,
          policy: alt.h.policy,
          partner: alt.h.partner,
          meta: { code: alt.h.code, stars: alt.h.stars },
        },
      };
      options.push(
        finalize(trip, {
          id: "shift-reshop",
          title: `Move ${Math.abs(days)} days and re-shop the hotel`,
          summary: `${alt.h.name} is ₹${(stayCostNow - alt.price - cancelPen).toLocaleString("en-IN")} cheaper for the new dates, same star rating, ${alt.h.area}.`,
          actions: shiftAll.map((a) => (a.itemId === hotel.id ? reshop : a)),
          recovered: 0,
          tradeoffs: [`Different hotel: ${alt.h.area} instead of ${current?.area}`, alt.h.policy.label],
        }),
      );
    }
  }

  // In Amber, offer to ask premium partners to waive penalties before the traveller pays them.
  if (zone !== "green") {
    const withPenalty = shiftAll.filter((a) => a.kind === "rebook" && a.supplierCost > 0);
    const partnerItems = withPenalty.filter((a) => items.find((i) => i.id === a.itemId)?.partner);
    if (partnerItems.length) {
      const actions = shiftAll.map((a) =>
        partnerItems.includes(a)
          ? { ...a, kind: "waiver_request" as const, description: `Ask premium partner to waive the ₹${a.supplierCost.toLocaleString("en-IN")} penalty and move the stay`, supplierCost: 0 }
          : a,
      );
      options.push(
        finalize(trip, {
          id: "shift-waiver",
          title: "Move the trip and ask partners to waive penalties",
          summary: "TBO premium partners usually accept a move over a cancellation. If declined, falls back to option 1.",
          actions,
          recovered: sum(partnerItems.map((a) => a.supplierCost)),
          tradeoffs: ["Needs hotel approval (typical reply under 2 hours)", "Traveller pays only if the waiver is declined"],
        }),
      );
    }
  }

  return rank(options);
}

// ---------------------------------------------------------------- cancel trip

function cancelOptions(trip: Trip, now: string): ChangeOption[] {
  const items = activeItems(trip);
  const cancelAll: PlannedAction[] = items.map((i) => ({
    itemId: i.id,
    kind: "cancel",
    description: `Cancel ${i.title}${cancellationPenalty(i, now) ? ` (penalty ₹${cancellationPenalty(i, now).toLocaleString("en-IN")})` : " (free)"}`,
    supplierCost: cancellationPenalty(i, now),
    priceDelta: -i.net,
    needsSupplier: i.kind === "hotel" || i.kind === "flight",
  }));
  const opts: ChangeOption[] = [
    finalize(trip, { countLost: false, id: "cancel-all", title: "Cancel everything now", summary: "Refund per each supplier's policy.", actions: cancelAll, recovered: 0, tradeoffs: ["Penalties are final", "Agent loses the booking margin"] }),
  ];
  const releasable = items.filter((i) => i.kind === "hotel" && i.partner && cancellationPenalty(i, now) > 0);
  if (releasable.length) {
    const actions = cancelAll.map((a) => {
      const it = releasable.find((r) => r.id === a.itemId);
      if (!it) return a;
      const fee = round100((a.supplierCost * it.partner!.releaseBackFeePct) / 100);
      return { ...a, kind: "flex_release" as const, description: `List the room on Flex Exchange instead of paying the ₹${a.supplierCost.toLocaleString("en-IN")} penalty; if resold, only a ₹${fee.toLocaleString("en-IN")} fee applies`, supplierCost: fee };
    });
    const recovered = sum(releasable.map((r) => cancellationPenalty(r, now))) - sum(actions.filter((a) => a.kind === "flex_release").map((a) => a.supplierCost));
    opts.push(finalize(trip, { countLost: false, id: "cancel-flex", title: "Cancel, and resell the hotel nights on Flex Exchange", summary: "Other TBO agents can buy the room at a discount. The penalty is waived when it sells.", actions, recovered, tradeoffs: ["Refund lands when the room sells", "If unsold 48 h before check-in, the normal penalty applies"] }));
  }
  // The traveller asked to cancel: recommend the cancellation that returns the most money.
  const ranked = [...opts].sort((a, b) => a.travellerDelta - b.travellerDelta).map((o, i) => ({ ...o, recommended: i === 0 }));
  const shift = dateShiftOptions(trip, 7, now)[0];
  if (shift) ranked.push({ ...shift, id: "cancel-shift", title: "Suggest moving by a week instead of cancelling", summary: `Keeps the trip and the client. ${shift.summary}`, recommended: false });
  return ranked;
}

// ---------------------------------------------------------------- disruption cascade

export interface CascadeStep {
  itemId: string;
  title: string;
  impact: string;
  severity: "info" | "conflict" | "lost";
}

/** Walk the dependency chain from the outbound flight and say what the new arrival time breaks. */
export function cascade(trip: Trip, newArrival: string): CascadeStep[] {
  const steps: CascadeStep[] = [];
  for (const item of activeItems(trip)) {
    if (item.kind === "flight") continue;
    if (toMs(item.start) > toMs(addDays(newArrival, 1)) && item.kind !== "hotel") continue;
    if (item.kind === "transfer" && toMs(item.start) < toMs(newArrival)) {
      steps.push({ itemId: item.id, title: item.title, impact: `Pick-up at ${fmtDateTime(item.start)} is before the new landing time`, severity: "conflict" });
    } else if (item.kind === "hotel" && toMs(newArrival) > toMs(item.start)) {
      const lateBy = hoursBetween(item.start, newArrival);
      const lost = toMs(newArrival) > toMs(`${dateOnly(addDays(item.start, 1))}T04:00`);
      steps.push({
        itemId: item.id,
        title: item.title,
        impact: lost ? `Family will miss the first night (arrives ${fmtDateTime(newArrival)})` : `Arrives ${Math.round(lateBy + 2)} h after check-in opens; room must be held for late arrival`,
        severity: lost ? "lost" : "info",
      });
    } else if ((item.kind === "activity" || item.kind === "dining") && toMs(item.start) < toMs(addHours(newArrival, 2.5))) {
      steps.push({ itemId: item.id, title: item.title, impact: `Starts ${fmtDateTime(item.start)}, before the family can get there`, severity: "conflict" });
    }
  }
  return steps;
}

/**
 * Find a new slot for a displaced activity: from the arrival day onward, on a day with fewer than two
 * activities, at its usual time or right after the day's last activity (1 h buffer, start by 17:00).
 */
function freeSlot(trip: Trip, item: BookingItem, after: string, taken: { start: string; end: string }[]): string | null {
  const booked = activeItems(trip).filter((i) => i.kind === "activity" && i.id !== item.id).map((i) => ({ start: i.start, end: i.end }));
  const all = [...booked, ...taken];
  const lastDay = dateOnly(addDays(trip.end, -1));
  const dur = hoursBetween(item.start, item.end);
  const earliest = toMs(addHours(after, 3));
  for (let d = 0; d <= 10; d++) {
    const cand = dateOnly(addDays(after, d));
    if (cand >= lastDay) break;
    const sameDay = all.filter((x) => dateOnly(x.start) === cand);
    if (sameDay.length >= 2) continue;
    const lastEnd = sameDay.reduce((m, x) => Math.max(m, toMs(x.end)), 0);
    const options = [`${cand}T${item.start.slice(11, 16)}`];
    if (lastEnd) {
      const t = new Date(lastEnd + 3_600_000);
      const mins = Math.ceil(t.getUTCMinutes() / 30) * 30;
      options.push(addHours(`${cand}T${String(t.getUTCHours()).padStart(2, "0")}:00`, mins / 60));
    }
    for (const start of options) {
      const end = addHours(start, dur);
      if (toMs(start) < earliest || toMs(end) > toMs(`${cand}T18:30`)) continue;
      const clash = sameDay.some((x) => toMs(start) < toMs(x.end) + 3_600_000 && toMs(x.start) < toMs(end) + 3_600_000);
      if (!clash) {
        taken.push({ start, end });
        return start;
      }
    }
  }
  return null;
}

function planChain(trip: Trip, newArrival: string, now: string) {
  const steps = cascade(trip, newArrival);
  const byId = new Map(activeItems(trip).map((i) => [i.id, i]));

  const rescue: PlannedAction[] = [];
  const minimal: PlannedAction[] = [];
  const taken: { start: string; end: string }[] = [];
  for (const s of steps) {
    const it = byId.get(s.itemId)!;
    if (it.kind === "transfer") {
      const a: PlannedAction = { itemId: it.id, kind: "amend", description: `Re-time pick-up to ${fmtDateTime(addHours(newArrival, 0.75))} (free re-timing)`, supplierCost: 0, priceDelta: 0, newStart: addHours(newArrival, 0.75), newEnd: addHours(newArrival, 2), needsSupplier: true };
      rescue.push(a);
      minimal.push(a);
    } else if (it.kind === "hotel") {
      if (s.severity === "lost") {
        const nightNet = round100(it.net / (it.nights ?? 1));
        const pen = Math.min(nightNet, cancellationPenalty(it, now) || nightNet);
        if (it.partner) {
          const fee = round100((pen * it.partner.releaseBackFeePct) / 100);
          rescue.push({ itemId: it.id, kind: "flex_release", description: `Release night 1 to Flex Exchange (premium partner): if resold, the ₹${pen.toLocaleString("en-IN")} no-show charge becomes a ₹${fee.toLocaleString("en-IN")} fee; keep nights 2+`, supplierCost: fee, priceDelta: 0, needsSupplier: true });
        } else {
          rescue.push({ itemId: it.id, kind: "notify", description: `Tell hotel the family arrives a day late so the rest of the stay is not cancelled as a no-show (night 1 charged ₹${pen.toLocaleString("en-IN")})`, supplierCost: pen, priceDelta: 0, needsSupplier: true });
        }
        minimal.push({ itemId: it.id, kind: "notify", description: `Tell hotel about the late arrival; night 1 charged as no-show (₹${pen.toLocaleString("en-IN")})`, supplierCost: pen, priceDelta: 0, needsSupplier: true });
      } else {
        const a: PlannedAction = { itemId: it.id, kind: "notify", description: `Guarantee the room for late arrival (${fmtDateTime(addHours(newArrival, 1.5))})`, supplierCost: 0, priceDelta: 0, needsSupplier: true };
        rescue.push(a);
        minimal.push(a);
      }
    } else if (it.kind === "activity") {
      const slot = freeSlot(trip, it, newArrival, taken);
      const pen = cancellationPenalty(it, now);
      if (slot) {
        const newStart = slot;
        rescue.push({ itemId: it.id, kind: pen ? "rebook" : "amend", description: `Move to ${fmtDateTime(newStart)} (a lighter day)${pen ? `. Date-change request sent; if the supplier refuses, ₹${pen.toLocaleString("en-IN")} applies` : ""}`, supplierCost: 0, priceDelta: 0, newStart, newEnd: addHours(newStart, hoursBetween(it.start, it.end)), needsSupplier: true });
      } else {
        rescue.push({ itemId: it.id, kind: "cancel", description: `No free day left: cancel${pen ? ` (₹${pen.toLocaleString("en-IN")} penalty)` : " (free)"}`, supplierCost: pen, priceDelta: -it.net });
      }
      minimal.push({ itemId: it.id, kind: "cancel", description: `Cancel ${it.title}${pen ? ` (₹${pen.toLocaleString("en-IN")} penalty)` : " (free)"}`, supplierCost: pen, priceDelta: -it.net });
    } else if (it.kind === "dining") {
      const pen = cancellationPenalty(it, now);
      const a: PlannedAction = { itemId: it.id, kind: "cancel", description: `Cancel dinner${pen ? ` (₹${pen.toLocaleString("en-IN")} no-show fee avoided if cancelled now)` : " (free)"}; suggest late room-service or 24-h cafe near hotel`, supplierCost: pen, priceDelta: -it.net };
      rescue.push(a);
      minimal.push(a);
    }
  }

  return { steps, rescue, minimal };
}

function disruptionOptions(trip: Trip, delayHours: number, now: string, cancelled: boolean): ChangeOption[] {
  const flight = activeItems(trip).find((i) => i.kind === "flight");
  if (!flight) return [];
  const newArrival = addHours(flight.end, delayHours);
  const { steps, rescue, minimal } = planChain(trip, newArrival, now);

  const flightAction: PlannedAction = cancelled
    ? { itemId: flight.id, kind: "rebook", description: `Airline re-accommodated on the same flight tomorrow (lands ${fmtDateTime(newArrival)}); no fare difference`, supplierCost: 0, priceDelta: 0, newStart: addHours(flight.start, delayHours), newEnd: newArrival }
    : { itemId: flight.id, kind: "keep", description: `Flight now lands ${fmtDateTime(newArrival)} (delayed ${delayHours} h)`, supplierCost: 0, priceDelta: 0, newStart: addHours(flight.start, delayHours), newEnd: newArrival };

  const opts: ChangeOption[] = [
    finalize(trip, {
      id: "rescue",
      title: "Rescue plan: re-plan the whole chain",
      summary: `${steps.length} linked bookings fixed in one go. Nothing is lost that can be saved.`,
      actions: [flightAction, ...rescue],
      recovered: sum(minimal.map((a) => a.supplierCost)) - sum(rescue.map((a) => a.supplierCost)),
      tradeoffs: ["Moved activities go to the lightest remaining days", "Supplier confirmations arrive in minutes"],
    }),
    finalize(trip, {
      id: "minimal",
      title: "Minimal fix: re-time transfer, drop the rest",
      summary: "Fastest, but the family loses what they paid for on day one.",
      actions: [flightAction, ...minimal],
      recovered: 0,
      tradeoffs: ["Penalties paid in full", "Less work for the agent"],
    }),
  ];

  if (cancelled) {
    // Alternative routing that lands the same evening and saves the first night.
    const sameDay = addHours(flight.end, 9);
    const extra = round100(14_000 * flight.pax);
    opts.push(
      finalize(trip, {
        id: "reroute",
        title: "Re-route via Dubai today, keep night 1",
        summary: `Land ${fmtDateTime(sameDay)} the same day. Costs more, but the hotel night and day-1 plans survive.`,
        actions: [
          { itemId: flight.id, kind: "rebook", description: `Rebook on EK-511 via DXB, lands ${fmtDateTime(sameDay)} (₹${extra.toLocaleString("en-IN")} extra)`, supplierCost: 0, priceDelta: extra, newStart: addHours(flight.start, 2), newEnd: sameDay, needsSupplier: true },
          ...planChain(trip, sameDay, now).rescue,
        ],
        recovered: 0,
        tradeoffs: ["Higher fare", "One stop with children"],
      }),
    );
  }
  return rank(opts);
}

/** Recommend the cheapest option for the traveller that does not lose the agent money. */
function rank(opts: ChangeOption[]): ChangeOption[] {
  // Score = what the traveller pays + the value of experiences they lose. Lower is better.
  // Options that cost the agent more than twice the service fee are not recommended.
  const score = (o: ChangeOption) => o.travellerDelta + (o.lostValue ?? 0);
  const sorted = [...opts].sort((a, b) => score(a) - score(b));
  const best = sorted.find((o) => o.agentMarginDelta > -2 * SERVICE_FEE) ?? sorted[0];
  return sorted.map((o) => ({ ...o, recommended: o.id === best?.id }));
}

export function optionsFor(trip: Trip, req: ChangeRequest, now: string): ChangeOption[] {
  switch (req.type) {
    case "date_shift":
      return dateShiftOptions(trip, req.shiftDays ?? 7, now);
    case "cancel_trip":
      return cancelOptions(trip, now);
    case "flight_delay":
      return disruptionOptions(trip, req.delayHours ?? 6, now, false);
    case "flight_cancelled":
      return disruptionOptions(trip, 24, now, true);
    default:
      return [];
  }
}
