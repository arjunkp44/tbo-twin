// Demo content for the traveller website. Distances, timings and prices are indicative, for the prototype only.

export type Vibe = "mountains" | "beaches" | "heritage" | "pilgrimage" | "events" | "food" | "adventure" | "city";

export const VIBES: { key: Vibe; label: string; emoji: string }[] = [
  { key: "mountains", label: "Mountains", emoji: "🏔️" },
  { key: "beaches", label: "Beaches", emoji: "🏖️" },
  { key: "heritage", label: "Heritage", emoji: "🏛️" },
  { key: "pilgrimage", label: "Pilgrimage", emoji: "🛕" },
  { key: "events", label: "Concerts & events", emoji: "🎶" },
  { key: "food", label: "Food trails", emoji: "🍜" },
  { key: "adventure", label: "Adventure", emoji: "🪂" },
  { key: "city", label: "Big cities", emoji: "🌆" },
];

export interface Destination {
  name: string;
  region: string;
  vibes: Vibe[];
  /** Door-to-door hours from Delhi by the usual mode. */
  hours: number;
  mode: "road" | "rail" | "flight";
  /** Months (1-12) when it is at its best. */
  months: number[];
  /** Indicative cost per person for 3-4 nights, INR. */
  costPP: number;
  international?: boolean;
  /** Seats or rooms left in TBO inventory for the next window (demo). */
  availability: "good" | "limited" | "few";
  note: string;
}

export const DESTINATIONS: Destination[] = [
  { name: "Rishikesh", region: "Uttarakhand", vibes: ["adventure", "pilgrimage", "mountains"], hours: 6, mode: "road", months: [2, 3, 4, 5, 9, 10, 11], costPP: 12000, availability: "good", note: "Rafting, Ganga aarti, cafes" },
  { name: "Manali", region: "Himachal Pradesh", vibes: ["mountains", "adventure"], hours: 12, mode: "road", months: [3, 4, 5, 6, 10, 11, 12], costPP: 18000, availability: "limited", note: "Snow points, Solang valley, old Manali" },
  { name: "Mussoorie", region: "Uttarakhand", vibes: ["mountains"], hours: 7, mode: "road", months: [3, 4, 5, 6, 9, 10], costPP: 14000, availability: "good", note: "Easy hill weekend from Delhi" },
  { name: "Amritsar", region: "Punjab", vibes: ["pilgrimage", "food", "heritage"], hours: 6, mode: "rail", months: [10, 11, 12, 1, 2, 3], costPP: 10000, availability: "good", note: "Golden Temple, Wagah border, kulchas" },
  { name: "Varanasi", region: "Uttar Pradesh", vibes: ["pilgrimage", "heritage", "food"], hours: 1.5, mode: "flight", months: [10, 11, 12, 1, 2, 3], costPP: 15000, availability: "limited", note: "Ghats at dawn, Kashi Vishwanath" },
  { name: "Vaishno Devi (Katra)", region: "Jammu & Kashmir", vibes: ["pilgrimage", "mountains"], hours: 8, mode: "rail", months: [3, 4, 5, 6, 9, 10, 11], costPP: 9000, availability: "few", note: "Vande Bharat to Katra, helicopter slots sell out" },
  { name: "Jaipur", region: "Rajasthan", vibes: ["heritage", "food", "city"], hours: 5, mode: "road", months: [10, 11, 12, 1, 2, 3], costPP: 11000, availability: "good", note: "Forts, bazaars, Rajasthani thali" },
  { name: "Udaipur", region: "Rajasthan", vibes: ["heritage"], hours: 1.2, mode: "flight", months: [9, 10, 11, 12, 1, 2, 3], costPP: 20000, availability: "limited", note: "Lakes and palace hotels" },
  { name: "Goa", region: "Goa", vibes: ["beaches", "events", "food"], hours: 2.5, mode: "flight", months: [11, 12, 1, 2, 3], costPP: 22000, availability: "few", note: "December music festivals, beach shacks" },
  { name: "Andaman (Havelock)", region: "Andaman & Nicobar", vibes: ["beaches", "adventure"], hours: 6, mode: "flight", months: [11, 12, 1, 2, 3, 4], costPP: 38000, availability: "limited", note: "Scuba, Radhanagar beach" },
  { name: "Mumbai", region: "Maharashtra", vibes: ["city", "events", "food"], hours: 2.2, mode: "flight", months: [11, 12, 1, 2, 3], costPP: 20000, availability: "good", note: "Stadium concerts, street food, Marine Drive" },
  { name: "Leh", region: "Ladakh", vibes: ["mountains", "adventure"], hours: 1.5, mode: "flight", months: [5, 6, 7, 8, 9], costPP: 30000, availability: "limited", note: "Pangong, Nubra, needs a day to acclimatise" },
  { name: "Dubai", region: "UAE", vibes: ["city", "beaches", "events"], hours: 3.5, mode: "flight", months: [11, 12, 1, 2, 3], costPP: 55000, international: true, availability: "good", note: "Visa on e-application, shows and malls" },
  { name: "Bali", region: "Indonesia", vibes: ["beaches", "adventure", "food"], hours: 8, mode: "flight", months: [4, 5, 6, 7, 8, 9, 10], costPP: 65000, international: true, availability: "good", note: "Visa on arrival for Indians" },
  { name: "Swiss Alps", region: "Switzerland", vibes: ["mountains"], hours: 11, mode: "flight", months: [6, 7, 8, 12, 1, 2], costPP: 180000, international: true, availability: "limited", note: "Schengen visa, apply 6-8 weeks ahead" },
];

/** City guide for the trip destination. In production this comes from TBO sightseeing content. */
export const CITY_GUIDE: Record<string, { intro: string; areas: { name: string; why: string }[]; shop: { name: string; area: string; what: string }[]; tips: string[] }> = {
  London: {
    intro: "Big, walkable in pieces, and best done one area per day. Your plan already groups activities this way.",
    areas: [
      { name: "South Kensington", why: "Three free museums side by side; perfect for kids" },
      { name: "Westminster and South Bank", why: "Big Ben, the London Eye and a river walk" },
      { name: "Tower Hill", why: "Tower of London, Tower Bridge, river views" },
      { name: "Covent Garden", why: "Street performers, theatres, easy food" },
      { name: "Greenwich", why: "Observatory, park views, a calmer day" },
    ],
    shop: [
      { name: "Hamleys, Regent Street", area: "Mayfair", what: "Seven floors of toys" },
      { name: "Covent Garden Market", area: "Covent Garden", what: "Crafts, gifts, street food" },
      { name: "Oxford Street", area: "West End", what: "High-street brands" },
      { name: "Borough Market", area: "South Bank", what: "Food stalls, closed Mondays" },
      { name: "Camden Market", area: "Camden", what: "Vintage, music, quirky stalls" },
    ],
    tips: [
      "Tap a contactless card on the Tube; daily fares cap automatically.",
      "Children under 11 travel free on the Tube with a paying adult.",
      "Carry a light rain jacket even in May.",
      "UK plugs are type G; pack an adapter.",
    ],
  },
};

export const TRAVEL_GROUPS = [
  { name: "Delhi families: Kashmir in spring", from: "Delhi", when: "Apr 2027", seats: 6, of: 24, price: 42000, vibe: "mountains" as Vibe },
  { name: "Gen Z road trip: Spiti circuit", from: "Delhi", when: "Jun 2027", seats: 4, of: 12, price: 28000, vibe: "adventure" as Vibe },
  { name: "Char Dham yatra (helicopter)", from: "Delhi", when: "May 2027", seats: 9, of: 30, price: 165000, vibe: "pilgrimage" as Vibe },
  { name: "Goa New Year music weekend", from: "Delhi", when: "Dec 2027", seats: 11, of: 40, price: 34000, vibe: "events" as Vibe },
];

/** Verified TBO agents a traveller can pick from (illustrative profiles for the prototype). */
export interface AgentProfile {
  name: string; agency: string; city: string; tboId: string; since: number; trips: number; rating: number; reviews: number;
  reply: string; complaints: string; languages: string[]; speciality: string;
}
export const AGENTS: AgentProfile[] = [
  { name: "Priya Sharma", agency: "Sharma Travels", city: "New Delhi", tboId: "TBO-AG-DEL-20431", since: 2016, trips: 1240, rating: 4.8, reviews: 312, reply: "about 20 min", complaints: "2 raised, both resolved", languages: ["Hindi", "English", "Punjabi"], speciality: "Family trips, Europe" },
  { name: "Arif Khan", agency: "Skyline Holidays", city: "Gurugram", tboId: "TBO-AG-GGN-11872", since: 2019, trips: 640, rating: 4.6, reviews: 158, reply: "about 35 min", complaints: "1 raised, resolved", languages: ["Hindi", "English", "Urdu"], speciality: "Pilgrimage, Middle East" },
  { name: "Neha Iyer", agency: "Coastline Trips", city: "Noida", tboId: "TBO-AG-NOI-30915", since: 2021, trips: 410, rating: 4.7, reviews: 97, reply: "about 25 min", complaints: "None", languages: ["English", "Hindi", "Tamil"], speciality: "Beaches, concerts and events" },
];
