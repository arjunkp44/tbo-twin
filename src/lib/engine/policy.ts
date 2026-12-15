// Cancellation policy maths. Deterministic code, never the LLM: money decisions must be exact and auditable.
import type { BookingItem, Trip, Zone } from "../types";
import { addHours, hoursBetween, toMs } from "./time";

/** Supplier penalty (net INR) if this item were cancelled at `now`. */
export function cancellationPenalty(item: BookingItem, now: string): number {
  if (item.status === "cancelled") return 0;
  if (!item.policy.refundable) return item.net;
  const hoursBefore = hoursBetween(now, item.start);
  if (hoursBefore <= 0) return item.net;
  let charge = 0;
  for (const tier of item.policy.tiers) {
    if (hoursBefore <= tier.withinHours) {
      charge = chargeFor(item, tier.charge);
    }
  }
  return Math.min(Math.round(charge / 100) * 100, item.net);
}

function chargeFor(item: BookingItem, c: BookingItem["policy"]["tiers"][number]["charge"]): number {
  switch (c.type) {
    case "percent":
      return (item.net * c.value) / 100;
    case "nights":
      return item.nights ? (item.net / item.nights) * c.value : item.net;
    case "fixed":
      return c.value;
  }
}

/** Last cancellation date: the last moment the item can be cancelled free. Null when non-refundable. */
export function lastCancellationDate(item: BookingItem): string | null {
  if (!item.policy.refundable) return null;
  if (item.policy.tiers.length === 0) return item.start;
  const widest = Math.max(...item.policy.tiers.map((t) => t.withinHours));
  return addHours(item.start, -widest);
}

export function isPastLcd(item: BookingItem, now: string): boolean {
  const lcd = lastCancellationDate(item);
  return lcd === null || toMs(now) >= toMs(lcd);
}

export function activeItems(trip: Trip): BookingItem[] {
  return trip.items.filter((i) => i.status !== "cancelled");
}

/**
 * The Change Clock.
 * green  = every item can still be changed free (re-shop territory)
 * amber  = at least one item now carries a penalty, more than 72 h to travel (negotiate)
 * red    = under 72 h to departure, or travelling (rescue)
 */
export function changeZone(trip: Trip, now: string): Zone {
  if (toMs(now) > toMs(trip.end)) return "done";
  const hoursToStart = hoursBetween(now, trip.start);
  if (hoursToStart <= 72) return "red";
  const anyPenalty = activeItems(trip).some((i) => cancellationPenalty(i, now) > 0);
  return anyPenalty ? "amber" : "green";
}

/** Next LCD that has not passed yet, for countdowns on the trip board. */
export function nextLcd(trip: Trip, now: string): { item: BookingItem; lcd: string } | null {
  const upcoming = activeItems(trip)
    .map((item) => ({ item, lcd: lastCancellationDate(item) }))
    .filter((x): x is { item: BookingItem; lcd: string } => x.lcd !== null && toMs(x.lcd) > toMs(now))
    .sort((a, b) => toMs(a.lcd) - toMs(b.lcd));
  return upcoming[0] ?? null;
}

export function tripTotals(trip: Trip) {
  const items = activeItems(trip);
  const net = items.reduce((s, i) => s + i.net, 0);
  const sell = items.reduce((s, i) => s + i.sell, 0);
  return { net, sell, margin: sell - net };
}

export function exposure(trip: Trip, now: string): number {
  return activeItems(trip).reduce((s, i) => s + cancellationPenalty(i, now), 0);
}

export const ZONE_META: Record<Zone, { label: string; playbook: string; color: string; bg: string }> = {
  green: { label: "Re-shop", playbook: "Changes are free. Re-price and save.", color: "#1E8E5A", bg: "#E6F5EE" },
  amber: { label: "Negotiate", playbook: "Some penalties apply. Use partner flex and waivers.", color: "#B7791F", bg: "#FDF3E1" },
  red: { label: "Rescue", playbook: "Time beats price. Re-plan the whole chain now.", color: "#D64545", bg: "#FCE9E9" },
  done: { label: "Completed", playbook: "Trip finished.", color: "#5C5F62", bg: "#EEF0F2" },
};
