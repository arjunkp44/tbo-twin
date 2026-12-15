// Seed trips for the demo board. Built with the same composer the app uses, so they behave exactly like live bookings.
import { buildPlan, tripFromPlan, type TripBrief } from "../engine/compose";
import { FLIGHTS, HOTELS } from "./inventory";
import type { Trip } from "../types";

export const AGENCY = "Sharma Travels, New Delhi";
export const AGENT = "Priya Sharma";
export const DEMO_START = "2027-01-20T10:00";


function brief(p: Partial<TripBrief>): TripBrief {
  return {
    destination: "London",
    origin: "Delhi",
    adults: 2,
    childAges: [],
    budget: 600_000,
    startDate: "2027-05-20",
    nights: 6,
    interests: ["museums", "kids"],
    vegetarian: true,
    pace: "balanced",
    leadName: "",
    ...p,
  };
}

function make(id: string, b: TripBrief, flightCode: string, hotelCode: string, bookedAt: string, msgs: Trip["messages"] = []): Trip {
  const plan = buildPlan(b, FLIGHTS.find((f) => f.code === flightCode)!, HOTELS.find((h) => h.code === hotelCode)!, "seed", "seed", "");
  const trip = tripFromPlan(plan, b, 10, AGENCY, bookedAt);
  return { ...trip, id, messages: msgs };
}

export function seedTrips(): Trip[] {
  return [
    make(
      "TBOH4821937",
      brief({ leadName: "Rohan Mehta", childAges: [8, 12], interests: ["museums", "science", "kids", "history"], startDate: "2027-05-20", nights: 6 }),
      "AI-161",
      "H-KFS",
      "2026-12-28T11:20",
      [
        { id: "m1", at: "2026-12-28T11:20", from: "agent", channel: "whatsapp", text: "Booked! London 20-26 May for the four of you. Vouchers are in your trip page." },
        { id: "m2", at: "2026-12-28T11:24", from: "traveller", channel: "whatsapp", text: "Thank you Priya ji, kids are super excited!" },
        { id: "m3", at: "2026-12-28T11:26", from: "agent", channel: "whatsapp", text: "Our pleasure! Message me here any time if plans change." },
      ],
    ),
    make("TBOH4810025", brief({ leadName: "Anil Kapoor", childAges: [6], startDate: "2027-01-22", nights: 5, interests: ["kids", "views"] }), "BA-256", "H-TVA", "2026-11-02T16:00"),
    make("TBOH4815510", brief({ leadName: "Lakshmi Iyer", startDate: "2027-01-26", nights: 4, interests: ["history", "theatre"], vegetarian: true }), "AI-161", "H-BGH", "2026-12-10T12:30"),
    make("TBOH4802231", brief({ leadName: "Sanjay Shah", childAges: [10, 14], startDate: "2027-01-17", nights: 6, interests: ["film", "kids"] }), "EK-511", "H-PCI", "2026-10-15T09:00"),
    make("TBOH4830410", brief({ leadName: "Meera Banerjee", childAges: [9], startDate: "2027-03-05", nights: 5, interests: ["science", "nature"] }), "AI-161", "H-ECF", "2027-01-08T15:45"),
    make("TBOH4833177", brief({ leadName: "Vikram Reddy", adults: 4, startDate: "2027-02-12", nights: 4, interests: ["history", "views"], vegetarian: false }), "BA-256", "H-CGR", "2027-01-12T10:10"),
  ];
}
