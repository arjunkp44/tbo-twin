// Simulated TBO inventory for London. Shapes mirror what TBO's hotel, air and sightseeing APIs return,
// but every name, schedule and price here is mock data for the prototype.
import type { CancellationPolicy, PartnerTerms } from "../types";

export interface FlightOffer {
  code: string;
  carrier: string;
  route: string;
  outDep: string; // local time HH:mm at origin
  outDurationH: number; // hours, including time-zone shift, so arrival = dep + duration
  retDep: string;
  retDurationH: number;
  stops: number;
  adultFare: number;
  childFare: number;
  policy: CancellationPolicy;
}

export interface HotelOffer {
  code: string;
  name: string;
  area: string;
  stars: number;
  roomType: string;
  nightly: number; // family room, base season, net INR
  policy: CancellationPolicy;
  partner?: PartnerTerms;
  tags: string[];
}

export interface ActivityOffer {
  code: string;
  name: string;
  area: string;
  startTime: string; // HH:mm
  durationH: number;
  closedOn: number[]; // 0 = Sunday
  adult: number;
  child: number;
  interests: string[];
  fullDay?: boolean;
}

export interface DiningOffer {
  code: string;
  name: string;
  area: string;
  priceFor4: number;
  veg: boolean;
  cuisine: string;
}

const flexiFare = (paxFeeChange: number): CancellationPolicy => ({
  refundable: true,
  label: "Flexi fare: free cancel up to 30 days, then fee; no-show forfeits fare",
  tiers: [
    { withinHours: 720, charge: { type: "percent", value: 15 } },
    { withinHours: 3, charge: { type: "percent", value: 100 } },
  ],
  changeFee: paxFeeChange,
});

export const FLIGHTS: FlightOffer[] = [
  {
    code: "AI-161",
    carrier: "Air India",
    route: "DEL-LHR nonstop",
    outDep: "02:15",
    outDurationH: 6, // 10h flight minus 4.5h time difference, rounded for the demo
    retDep: "21:30",
    retDurationH: 14,
    stops: 0,
    adultFare: 58_000,
    childFare: 52_000,
    policy: flexiFare(6_000),
  },
  {
    code: "BA-256",
    carrier: "British Airways",
    route: "DEL-LHR nonstop",
    outDep: "13:05",
    outDurationH: 5.5,
    retDep: "17:40",
    retDurationH: 14,
    stops: 0,
    adultFare: 71_000,
    childFare: 64_000,
    policy: flexiFare(7_500),
  },
  {
    code: "EK-511",
    carrier: "Emirates",
    route: "DEL-DXB-LHR, 1 stop",
    outDep: "04:20",
    outDurationH: 10,
    retDep: "14:15",
    retDurationH: 19,
    stops: 1,
    adultFare: 49_000,
    childFare: 44_000,
    policy: flexiFare(5_000),
  },
];

const PREMIUM: PartnerTerms = {
  premium: true,
  flexShift: { maxShiftDays: 7, untilHours: 72 },
  releaseBackFeePct: 15,
  resaleDiscountPct: 20,
};

export const HOTELS: HotelOffer[] = [
  {
    code: "H-KFS",
    name: "Kensington Family Suites",
    area: "South Kensington",
    stars: 4,
    roomType: "Family suite (2 adults + 2 children)",
    nightly: 24_500,
    tags: ["museums", "family"],
    partner: PREMIUM,
    policy: {
      refundable: true,
      label: "Free cancellation until 7 days before check-in, then 1 night; 100% within 24 h",
      tiers: [
        { withinHours: 168, charge: { type: "nights", value: 1 } },
        { withinHours: 24, charge: { type: "percent", value: 100 } },
      ],
    },
  },
  {
    code: "H-BGH",
    name: "Bloomsbury Garden Hotel",
    area: "Bloomsbury",
    stars: 4,
    roomType: "Family room (2 adults + 2 children)",
    nightly: 19_800,
    tags: ["museums", "history", "family"],
    partner: PREMIUM,
    policy: {
      refundable: true,
      label: "Free cancellation until 3 days before check-in, then 2 nights",
      tiers: [{ withinHours: 72, charge: { type: "nights", value: 2 } }],
    },
  },
  {
    code: "H-TVA",
    name: "Thames View Apartments",
    area: "South Bank",
    stars: 4,
    roomType: "2-bedroom apartment",
    nightly: 27_000,
    tags: ["views", "family"],
    policy: {
      refundable: true,
      label: "Free cancellation until 14 days before check-in, then 50%",
      tiers: [{ withinHours: 336, charge: { type: "percent", value: 50 } }],
    },
  },
  {
    code: "H-PCI",
    name: "Paddington Comfort Inn",
    area: "Paddington",
    stars: 3,
    roomType: "Family room",
    nightly: 14_500,
    tags: ["value"],
    partner: PREMIUM,
    policy: { refundable: false, label: "Non-refundable", tiers: [] },
  },
  {
    code: "H-ECF",
    name: "Earl's Court Family Hotel",
    area: "Earl's Court",
    stars: 4,
    roomType: "Family room (2 adults + 2 children)",
    nightly: 18_600,
    tags: ["museums", "family", "value"],
    partner: PREMIUM,
    policy: {
      refundable: true,
      label: "Free cancellation until 5 days before check-in, then 1 night",
      tiers: [{ withinHours: 120, charge: { type: "nights", value: 1 } }],
    },
  },
  {
    code: "H-CGR",
    name: "Covent Garden Residence",
    area: "Covent Garden",
    stars: 5,
    roomType: "Family suite",
    nightly: 33_000,
    tags: ["theatre", "luxury"],
    policy: {
      refundable: true,
      label: "Free cancellation until 2 days before check-in, then 100%",
      tiers: [{ withinHours: 48, charge: { type: "percent", value: 100 } }],
    },
  },
];

export const ACTIVITIES: ActivityOffer[] = [
  { code: "A-NHM", name: "Natural History Museum guided family tour", area: "South Kensington", startTime: "10:00", durationH: 3, closedOn: [], adult: 2_000, child: 1_400, interests: ["museums", "science", "kids"] },
  { code: "A-SCI", name: "Science Museum Wonderlab", area: "South Kensington", startTime: "14:00", durationH: 2.5, closedOn: [], adult: 1_600, child: 1_300, interests: ["science", "museums", "kids"] },
  { code: "A-BRM", name: "British Museum highlights tour", area: "Bloomsbury", startTime: "10:30", durationH: 3, closedOn: [], adult: 2_800, child: 2_000, interests: ["museums", "history"] },
  { code: "A-TOL", name: "Tower of London and Crown Jewels", area: "Tower Hill", startTime: "10:00", durationH: 3.5, closedOn: [], adult: 3_500, child: 1_800, interests: ["history", "kids"] },
  { code: "A-EYE", name: "London Eye fast-track", area: "South Bank", startTime: "16:00", durationH: 1, closedOn: [], adult: 3_900, child: 3_300, interests: ["views", "kids"] },
  { code: "A-CRU", name: "Thames river cruise, Westminster to Greenwich", area: "Westminster", startTime: "15:00", durationH: 1.5, closedOn: [], adult: 1_900, child: 1_000, interests: ["views", "history"] },
  { code: "A-HPS", name: "Studio tour: the making of a wizard film series (with coach)", area: "Leavesden", startTime: "09:00", durationH: 7, closedOn: [], adult: 7_500, child: 6_000, interests: ["kids", "film"], fullDay: true },
  { code: "A-WWT", name: "Westminster walking tour", area: "Westminster", startTime: "10:00", durationH: 2.5, closedOn: [0], adult: 1_500, child: 800, interests: ["history"] },
  { code: "A-KEW", name: "Kew Gardens and treetop walkway", area: "Kew", startTime: "10:30", durationH: 4, closedOn: [], adult: 2_200, child: 600, interests: ["nature"] },
  { code: "A-LKM", name: "West End musical matinee", area: "Covent Garden", startTime: "14:30", durationH: 2.75, closedOn: [1], adult: 9_000, child: 9_000, interests: ["theatre", "kids"] },
  { code: "A-GRN", name: "Royal Observatory Greenwich", area: "Greenwich", startTime: "11:00", durationH: 2.5, closedOn: [], adult: 2_400, child: 1_200, interests: ["science", "history"] },
  { code: "A-TOY", name: "Toy-store trail on Regent Street", area: "Mayfair", startTime: "15:00", durationH: 2, closedOn: [], adult: 0, child: 0, interests: ["kids", "shopping"] },
];

export const DINING: DiningOffer[] = [
  { code: "D-SAF", name: "Saffron Kitchen", area: "South Kensington", priceFor4: 9_500, veg: true, cuisine: "North Indian" },
  { code: "D-BOR", name: "Borough Market tasting lunch", area: "South Bank", priceFor4: 6_000, veg: true, cuisine: "Street food" },
  { code: "D-RIV", name: "Riverside Pizzeria", area: "Westminster", priceFor4: 7_000, veg: true, cuisine: "Italian" },
  { code: "D-THA", name: "Covent Garden Thali House", area: "Covent Garden", priceFor4: 8_000, veg: true, cuisine: "Gujarati thali" },
  { code: "D-BLB", name: "Bloomsbury Bistro", area: "Bloomsbury", priceFor4: 10_500, veg: false, cuisine: "British" },
  { code: "D-GFC", name: "Greenwich fish and chips", area: "Greenwich", priceFor4: 6_500, veg: false, cuisine: "British" },
  { code: "D-TWR", name: "Tower Bridge Dosa Co.", area: "Tower Hill", priceFor4: 6_800, veg: true, cuisine: "South Indian" },
  { code: "D-KEW", name: "Kew Garden Cafe", area: "Kew", priceFor4: 5_200, veg: true, cuisine: "Cafe" },
  { code: "D-PAD", name: "Little Lahore, Paddington", area: "Paddington", priceFor4: 6_200, veg: true, cuisine: "Punjabi" },
  { code: "D-ECT", name: "Earl's Court Mezze", area: "Earl's Court", priceFor4: 7_400, veg: true, cuisine: "Lebanese" },
];

export const TRANSFER = {
  code: "T-LHR",
  name: "Heathrow private family transfer",
  price: 9_000,
  policy: {
    refundable: true,
    label: "Free cancellation until 24 h before pick-up; re-timing is free",
    tiers: [{ withinHours: 24, charge: { type: "percent", value: 100 } }],
  } satisfies CancellationPolicy,
};

export const ACTIVITY_POLICY: CancellationPolicy = {
  refundable: true,
  label: "Free cancellation until 24 h before start",
  tiers: [{ withinHours: 24, charge: { type: "percent", value: 100 } }],
};

export const DINING_POLICY: CancellationPolicy = {
  refundable: true,
  label: "Free cancellation until 4 h before; no-show fee",
  tiers: [{ withinHours: 4, charge: { type: "fixed", value: 2_000 } }],
};

/** Rough walking/transit closeness, for clustering a day's plan. */
export const NEIGHBOURS: Record<string, string[]> = {
  "South Kensington": ["Earl's Court", "Mayfair", "Paddington"],
  "Earl's Court": ["South Kensington", "Kew"],
  Bloomsbury: ["Covent Garden", "Mayfair"],
  "Covent Garden": ["Bloomsbury", "Westminster", "South Bank"],
  "South Bank": ["Westminster", "Covent Garden", "Tower Hill"],
  Westminster: ["South Bank", "Covent Garden", "Mayfair"],
  "Tower Hill": ["South Bank", "Greenwich"],
  Greenwich: ["Tower Hill"],
  Paddington: ["Mayfair", "South Kensington"],
  Mayfair: ["Paddington", "Westminster", "Bloomsbury", "South Kensington"],
  Kew: ["Earl's Court"],
  Leavesden: [],
};
