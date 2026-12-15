// Deterministic mock re-pricing, standing in for TBO's live search and pre-book price check.
import { addDays, dateOnly, toMs, weekday } from "./time";

const SEASON = [0.85, 0.85, 0.9, 1.0, 1.05, 1.12, 1.2, 1.18, 1.0, 0.95, 0.88, 1.1];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** Price multiplier for a product on a date: season x weekend x small product-specific jitter. */
export function priceFactor(key: string, date: string): number {
  const d = new Date(toMs(date));
  const season = SEASON[d.getUTCMonth()];
  const wd = weekday(date);
  const weekend = wd === 5 || wd === 6 ? 1.06 : 1;
  const jitter = 1 + (hash(`${key}|${dateOnly(date)}`) - 0.5) * 0.08;
  return season * weekend * jitter;
}

export function round100(n: number): number {
  return Math.round(n / 100) * 100;
}

export function hotelStayPrice(code: string, nightly: number, checkIn: string, nights: number): number {
  let total = 0;
  for (let i = 0; i < nights; i++) total += nightly * priceFactor(code, addDays(checkIn, i));
  return round100(total);
}

export function flightPrice(code: string, adultFare: number, childFare: number, adults: number, children: number, outDate: string): number {
  return round100((adultFare * adults + childFare * children) * priceFactor(code, outDate));
}
