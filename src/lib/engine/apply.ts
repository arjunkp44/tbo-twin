// Executing an approved option against the (mock) TBO booking APIs. Idempotent per option id:
// applying the same option twice does nothing the second time, so a retry never double-books.
import type { AuditEntry, BookingItem, ChangeOption, FlexListing, PartnerRequest, Trip } from "../types";
import { round100 } from "./pricing";
import { addHours, dateOnly, hoursBetween } from "./time";

export interface ApplyResult {
  trip: Trip;
  audit: AuditEntry[];
  partnerRequests: PartnerRequest[];
  listings: FlexListing[];
  supplierCalls: { api: string; itemId: string; ok: boolean }[];
}

let n = 0;
const id = (p: string) => `${p}-${Date.now().toString(36)}-${(n += 1)}`;

export function applyOption(trip: Trip, option: ChangeOption, now: string, approvedBy: string): ApplyResult {
  const appliedTag = `applied:${option.id}:${now}`;
  if (trip.tags.includes(appliedTag)) {
    return { trip, audit: [], partnerRequests: [], listings: [], supplierCalls: [] };
  }
  const audit: AuditEntry[] = [
    { id: id("au"), at: now, tripId: trip.id, actor: approvedBy, action: `Approved option: ${option.title}`, detail: `Traveller ${option.travellerDelta >= 0 ? "pays" : "gets back"} ₹${Math.abs(option.travellerDelta).toLocaleString("en-IN")}` },
  ];
  const partnerRequests: PartnerRequest[] = [];
  const listings: FlexListing[] = [];
  const supplierCalls: ApplyResult["supplierCalls"] = [];
  const m = trip.markupPct / 100;

  const items: BookingItem[] = trip.items.map((item) => {
    const action = option.actions.find((a) => a.itemId === item.id);
    if (!action) return item;
    const api = { amend: "Booking/Amend", cancel: "Booking/Cancel", rebook: "Booking/Cancel + Book", keep: "-", notify: "Supplier/Message", waiver_request: "Partner/WaiverRequest", flex_shift: "Partner/FlexShift", flex_release: "FlexExchange/List" }[action.kind];
    if (api !== "-") supplierCalls.push({ api, itemId: item.id, ok: true });
    audit.push({ id: id("au"), at: now, tripId: trip.id, actor: "TWIN executor", action: `${api} · ${item.title.split(",")[0]}`, detail: action.description });

    switch (action.kind) {
      case "cancel":
        return { ...item, status: "cancelled" as const };
      case "amend":
      case "flex_shift":
      case "rebook": {
        const base = action.replacement ? { ...item, ...action.replacement } : item;
        const net = action.replacement?.net ?? item.net + (action.kind === "rebook" && !action.replacement ? action.priceDelta : action.priceDelta);
        if (action.kind === "flex_shift" && item.partner) {
          partnerRequests.push({ id: id("pr"), tripId: trip.id, itemId: item.id, hotel: item.supplier, kind: "flex_shift", detail: action.description, amount: 0, status: "accepted", createdAt: now });
        }
        let meta = base.meta;
        if (item.kind === "flight" && action.shiftsReturn && action.newStart && meta?.returnDep) {
          const shift = hoursBetween(item.start, action.newStart);
          meta = { ...meta, returnDep: addHours(String(meta.returnDep), shift), returnArr: addHours(String(meta.returnArr), shift) };
        }
        return {
          ...base,
          meta,
          start: action.newStart ?? item.start,
          end: action.newEnd ?? item.end,
          net,
          sell: round100(net * (1 + m)),
          status: "amended" as const,
          confirmation: action.replacement ? `HB${Math.floor(100000 + Math.random() * 899999)}` : item.confirmation,
        };
      }
      case "keep":
        return { ...item, start: action.newStart ?? item.start, end: action.newEnd ?? item.end, status: "amended" as const };
      case "waiver_request":
        partnerRequests.push({ id: id("pr"), tripId: trip.id, itemId: item.id, hotel: item.supplier, kind: "waiver", detail: action.description, amount: option.actions.find((a) => a.itemId === item.id)?.supplierCost || round100(item.net / (item.nights ?? 1)), status: "pending", createdAt: now });
        return { ...item, start: action.newStart ?? item.start, end: action.newEnd ?? item.end, status: "on_hold" as const };
      case "flex_release": {
        const nightNet = round100(item.net / (item.nights ?? 1));
        const disc = item.partner?.resaleDiscountPct ?? 20;
        listings.push({ id: id("fx"), hotel: item.supplier, area: item.area ?? "", night: dateOnly(item.start), rooms: 1, originalNet: nightNet, resaleNet: round100(nightNet * (1 - disc / 100)), fromTripId: trip.id, status: "listed" });
        partnerRequests.push({ id: id("pr"), tripId: trip.id, itemId: item.id, hotel: item.supplier, kind: "release", detail: action.description, amount: nightNet, status: "pending", createdAt: now });
        return { ...item, status: "amended" as const };
      }
      case "notify":
        if (item.kind === "hotel") partnerRequests.push({ id: id("pr"), tripId: trip.id, itemId: item.id, hotel: item.supplier, kind: "late_arrival", detail: action.description, amount: 0, status: "pending", createdAt: now });
        return item;
    }
  });

  // If the hotel was swapped, keep transfer titles in step with the new hotel name.
  const swaps = option.actions.filter((a) => a.replacement?.supplier).map((a) => ({ from: trip.items.find((i) => i.id === a.itemId)!.supplier, to: a.replacement!.supplier! }));
  for (const sw of swaps) items.forEach((it, k) => { if (it.kind === "transfer") items[k] = { ...it, title: it.title.replace(sw.from, sw.to) }; });

  const flight = items.find((i) => i.kind === "flight");
  return {
    trip: { ...trip, items, start: flight?.start ?? trip.start, end: String(flight?.meta?.returnArr ?? trip.end), tags: [...trip.tags, appliedTag] },
    audit,
    partnerRequests,
    listings,
    supplierCalls,
  };
}
