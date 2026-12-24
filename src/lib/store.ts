"use client";
// App state for the demo. Persisted in the browser so a refresh never wipes the board.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuditEntry, ChangeOption, ChangeRequest, FlexListing, PartnerRequest, Trip, TripMessage, Zone } from "./types";

export interface Proposal {
  tripId: string;
  request: ChangeRequest;
  options: ChangeOption[];
  zone: Zone;
  createdAt: string;
  baselineDelta: number;
  status: "awaiting_traveller" | "approved";
  chosen?: string;
}
import { AGENT, DEMO_START, seedTrips } from "./data/seed";
import { applyOption } from "./engine/apply";
import { round100 } from "./engine/pricing";

export interface Metrics {
  changesHandled: number;
  minutesSaved: number;
  travellerSaved: number; // INR saved vs the minimal/default option
  penaltiesAvoided: number;
  supplierCalls: number;
  autoSteps: number;
  humanSteps: number;
  aiCalls: number;
  ruleCalls: number;
  aiCostInr: number;
  changeLog: { at: string; tripId: string; title: string; zone: string; minutes: number; travellerDelta: number; recovered: number }[];
}

const EMPTY_METRICS: Metrics = {
  changesHandled: 0,
  minutesSaved: 0,
  travellerSaved: 0,
  penaltiesAvoided: 0,
  supplierCalls: 0,
  autoSteps: 0,
  humanSteps: 0,
  aiCalls: 0,
  ruleCalls: 0,
  aiCostInr: 0,
  changeLog: [],
};

/** Manual baseline per change, from the briefing: agent reads policies, calls each supplier, re-quotes. Estimate. */
/** A new-trip request sent from the traveller website; the agent turns it into priced options on New trip. */
export interface TripRequest {
  id: string;
  at: string;
  name: string;
  phone: string;
  destination: string;
  text: string;
  status: "new" | "planning" | "booked";
  tripId?: string;
}

export const MANUAL_MINUTES_PER_SUPPLIER_TOUCH = 12;

interface State {
  now: string;
  trips: Trip[];
  audit: AuditEntry[];
  partnerRequests: PartnerRequest[];
  listings: FlexListing[];
  metrics: Metrics;
  proposals: Record<string, Proposal>;
  tripRequests: TripRequest[];
  addTripRequest: (r: Omit<TripRequest, "id" | "at" | "status">) => string;
  setRequestStatus: (id: string, status: TripRequest["status"], tripId?: string) => void;
  propose: (p: Proposal) => void;
  clearProposal: (tripId: string) => void;
  setNow: (now: string) => void;
  addTrip: (t: Trip) => void;
  addMessage: (tripId: string, m: Omit<TripMessage, "id">) => void;
  log: (e: Omit<AuditEntry, "id">) => void;
  recordAi: (source: "ai" | "rules", costInr: number) => void;
  execute: (tripId: string, option: ChangeOption, zone: string, baselineDelta: number) => void;
  resolveRequest: (id: string, status: PartnerRequest["status"]) => void;
  sellListing: (id: string, buyer: string) => void;
  reset: () => void;
}

const nid = () => Math.random().toString(36).slice(2, 10);

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      now: DEMO_START,
      trips: seedTrips(),
      audit: [],
      partnerRequests: [],
      listings: [],
      metrics: EMPTY_METRICS,
      proposals: {},
      tripRequests: [],
      addTripRequest: (r) => {
        const id = `REQ-${Math.floor(1000 + Math.random() * 9000)}`;
        set((s) => ({
          tripRequests: [{ ...r, id, at: s.now, status: "new" }, ...s.tripRequests],
          audit: [{ id: nid(), at: s.now, tripId: id, actor: `Traveller: ${r.name}`, action: `New trip request from the traveller website: ${r.destination}` }, ...s.audit],
        }));
        return id;
      },
      setRequestStatus: (id, status, tripId) =>
        set((s) => ({ tripRequests: s.tripRequests.map((q) => (q.id === id ? { ...q, status, tripId: tripId ?? q.tripId } : q)) })),
      propose: (p) => set((s) => ({ proposals: { ...s.proposals, [p.tripId]: p } })),
      clearProposal: (tripId) =>
        set((s) => {
          const next = { ...s.proposals };
          delete next[tripId];
          return { proposals: next };
        }),
      setNow: (now) => set({ now }),
      addTrip: (t) => set((s) => ({ trips: [t, ...s.trips] })),
      addMessage: (tripId, m) =>
        set((s) => ({ trips: s.trips.map((t) => (t.id === tripId ? { ...t, messages: [...t.messages, { ...m, id: nid() }] } : t)) })),
      log: (e) => set((s) => ({ audit: [{ ...e, id: nid() }, ...s.audit] })),
      recordAi: (source, costInr) =>
        set((s) => ({
          metrics: {
            ...s.metrics,
            aiCalls: s.metrics.aiCalls + (source === "ai" ? 1 : 0),
            ruleCalls: s.metrics.ruleCalls + (source === "rules" ? 1 : 0),
            aiCostInr: s.metrics.aiCostInr + costInr,
          },
        })),
      execute: (tripId, option, zone, baselineDelta) => {
        const { trips, now } = get();
        const trip = trips.find((t) => t.id === tripId);
        if (!trip) return;
        const res = applyOption(trip, option, now, `Agent: ${AGENT} (approved)`);
        if (res.supplierCalls.length === 0 && res.audit.length === 0) return; // idempotent retry
        const touches = option.actions.filter((a) => a.kind !== "keep").length;
        const supplierTouches = option.actions.filter((a) => a.needsSupplier).length;
        const minutes = Math.max(10, supplierTouches * MANUAL_MINUTES_PER_SUPPLIER_TOUCH) - 2;
        set((s) => ({
          trips: s.trips.map((t) => (t.id === tripId ? res.trip : t)),
          audit: [...res.audit.reverse(), ...s.audit],
          partnerRequests: [...res.partnerRequests, ...s.partnerRequests],
          listings: [...res.listings, ...s.listings],
          metrics: {
            ...s.metrics,
            changesHandled: s.metrics.changesHandled + 1,
            minutesSaved: s.metrics.minutesSaved + minutes,
            travellerSaved: s.metrics.travellerSaved + Math.max(0, round100(baselineDelta - option.travellerDelta)),
            penaltiesAvoided: s.metrics.penaltiesAvoided + option.recovered,
            supplierCalls: s.metrics.supplierCalls + res.supplierCalls.length,
            autoSteps: s.metrics.autoSteps + touches,
            humanSteps: s.metrics.humanSteps + 1,
            changeLog: [{ at: now, tripId, title: option.title, zone, minutes, travellerDelta: option.travellerDelta, recovered: option.recovered }, ...s.metrics.changeLog],
          },
        }));
      },
      resolveRequest: (id, status) => {
        const req = get().partnerRequests.find((r) => r.id === id);
        set((s) => ({
          partnerRequests: s.partnerRequests.map((r) => (r.id === id ? { ...r, status } : r)),
          trips: s.trips.map((t) =>
            req && t.id === req.tripId
              ? { ...t, items: t.items.map((i) => (i.id === req.itemId && i.status === "on_hold" ? { ...i, status: status === "accepted" ? "amended" : "on_hold" } : i)) }
              : t,
          ),
          audit: req ? [{ id: nid(), at: s.now, tripId: req.tripId, actor: `Partner: ${req.hotel}`, action: `${status === "accepted" ? "Accepted" : status === "declined" ? "Declined" : "Countered"} ${req.kind.replace("_", " ")} request` }, ...s.audit] : s.audit,
        }));
      },
      sellListing: (id, buyer) => {
        const l = get().listings.find((x) => x.id === id);
        set((s) => ({
          listings: s.listings.map((x) => (x.id === id ? { ...x, status: "sold", soldTo: buyer } : x)),
          audit: l ? [{ id: nid(), at: s.now, tripId: l.fromTripId, actor: "Flex Exchange", action: `Released night at ${l.hotel} resold to ${buyer}`, detail: `Resale ₹${l.resaleNet.toLocaleString("en-IN")}; original penalty waived minus release fee` }, ...s.audit] : s.audit,
        }));
      },
      reset: () => set({ now: DEMO_START, trips: seedTrips(), audit: [], partnerRequests: [], listings: [], metrics: EMPTY_METRICS, proposals: {}, tripRequests: [] }),
    }),
    { name: "tbo-twin-demo-v1" },
  ),
);
