"use client";
// What the traveller controls: what they share with the agent, their tastes and their feedback.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Vibe } from "./data/traveller";

export type ShareKey = "history" | "preferences" | "feedback" | "documents" | "phone";

export const SHARE_ITEMS: { key: ShareKey; label: string; detail: string }[] = [
  { key: "history", label: "Conversation history", detail: "Every call note, WhatsApp and request, so you never repeat yourself" },
  { key: "preferences", label: "Travel preferences", detail: "Vegetarian, kids' ages, pace, favourite kinds of places" },
  { key: "feedback", label: "Past trips and ratings", detail: "Used to recommend your next trip" },
  { key: "documents", label: "Passport and visa documents", detail: "Only needed for international bookings" },
  { key: "phone", label: "Phone number for alerts", detail: "Flight changes and approvals by SMS or WhatsApp" },
];

interface TravellerState {
  signedIn: boolean;
  name: string;
  phone: string;
  agent: string;
  helpRequested: boolean;
  setAgent: (name: string) => void;
  requestHelp: () => void;
  signIn: (name: string, phone: string) => void;
  signOut: () => void;
  share: Record<ShareKey, boolean>;
  vibes: Vibe[];
  month: number;
  maxHours: number;
  budgetPP: number;
  ratings: Record<string, number>; // itemId -> 1..5
  wouldReturn: boolean | null;
  feedbackNote: string;
  feedbackSent: boolean;
  dismissedAlerts: string[];
  setShare: (k: ShareKey, v: boolean) => void;
  toggleVibe: (v: Vibe) => void;
  set: (p: Partial<Pick<TravellerState, "month" | "maxHours" | "budgetPP" | "wouldReturn" | "feedbackNote" | "feedbackSent">>) => void;
  rate: (id: string, stars: number) => void;
  dismiss: (id: string) => void;
  resetTraveller: () => void;
}

const START = {
  signedIn: false,
  name: "Rohan Mehta",
  phone: "+91 98100 48219",
  agent: "Priya Sharma",
  helpRequested: false,
  share: { history: true, preferences: true, feedback: true, documents: false, phone: true } as Record<ShareKey, boolean>,
  vibes: [] as Vibe[],
  month: 10,
  maxHours: 8,
  budgetPP: 40000,
  ratings: {} as Record<string, number>,
  wouldReturn: null as boolean | null,
  feedbackNote: "",
  feedbackSent: false,
  dismissedAlerts: [] as string[],
};

export const useTraveller = create<TravellerState>()(
  persist(
    (set) => ({
      ...START,
      signIn: (name, phone) => set({ signedIn: true, name, phone }),
      signOut: () => set({ signedIn: false }),
      setAgent: (agent) => set({ agent }),
      requestHelp: () => set({ helpRequested: true }),
      setShare: (k, v) => set((s) => ({ share: { ...s.share, [k]: v } })),
      toggleVibe: (v) => set((s) => ({ vibes: s.vibes.includes(v) ? s.vibes.filter((x) => x !== v) : [...s.vibes, v] })),
      set: (p) => set(p),
      rate: (id, stars) => set((s) => ({ ratings: { ...s.ratings, [id]: stars } })),
      dismiss: (id) => set((s) => ({ dismissedAlerts: [...s.dismissedAlerts, id] })),
      resetTraveller: () => set(START),
    }),
    { name: "tbo-twin-traveller-v1" },
  ),
);
