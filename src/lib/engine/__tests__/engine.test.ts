import { describe, expect, it } from "vitest";
import { seedTrips } from "../../data/seed";
import { cancellationPenalty, changeZone, lastCancellationDate } from "../policy";
import { optionsFor, cascade } from "../change";
import { applyOption } from "../apply";
import { parseChangeRules, parseBriefRules } from "../../ai/rules";
import { composeOptions, followUps, priceCheck } from "../compose";
import { addHours } from "../time";

const mehta = () => seedTrips()[0];

describe("policy", () => {
  it("hotel is free before LCD and charges one night after it", () => {
    const hotel = mehta().items.find((i) => i.kind === "hotel")!;
    expect(lastCancellationDate(hotel)).toBe("2027-05-13T14:00");
    expect(cancellationPenalty(hotel, "2027-05-01T10:00")).toBe(0);
    expect(Math.abs(cancellationPenalty(hotel, "2027-05-15T10:00") - hotel.net / 6)).toBeLessThanOrEqual(50);
    expect(cancellationPenalty(hotel, "2027-05-20T10:00")).toBe(hotel.net);
  });
  it("Change Clock zones follow LCD and check-in", () => {
    const t = mehta();
    expect(changeZone(t, "2027-01-20T10:00")).toBe("green");
    expect(changeZone(t, "2027-05-15T10:00")).toBe("amber");
    expect(changeZone(t, "2027-05-19T10:00")).toBe("red");
    expect(changeZone(t, "2027-06-10T10:00")).toBe("done");
  });
});

describe("change options", () => {
  it("green zone date shift costs no penalties and offers a re-shop", () => {
    const opts = optionsFor(mehta(), { type: "date_shift", shiftDays: 7, summary: "", confidence: 1, source: "rules" }, "2027-01-20T10:00");
    const same = opts.find((o) => o.id === "shift-same")!;
    const hotelAction = same.actions.find((a) => a.description.includes("Kensington"))!;
    expect(hotelAction.supplierCost).toBe(0);
    expect(opts.filter((o) => o.recommended)).toHaveLength(1);
  });
  it("amber zone uses premium-partner flex instead of a penalty", () => {
    const opts = optionsFor(mehta(), { type: "date_shift", shiftDays: 7, summary: "", confidence: 1, source: "rules" }, "2027-05-15T10:00");
    const same = opts.find((o) => o.id === "shift-same")!;
    expect(same.actions.some((a) => a.kind === "flex_shift")).toBe(true);
    expect(same.recovered).toBeGreaterThan(0);
  });
  it("flight cancellation cascades to transfer, hotel and day-one plans", () => {
    const t = mehta();
    const flight = t.items.find((i) => i.kind === "flight")!;
    const steps = cascade(t, addHours(flight.end, 24));
    expect(steps.some((s) => s.severity === "lost")).toBe(true);
    const opts = optionsFor(t, { type: "flight_cancelled", summary: "", confidence: 1, source: "rules" }, "2027-05-20T00:30");
    const rescue = opts.find((o) => o.id === "rescue")!;
    expect(rescue.actions.some((a) => a.kind === "flex_release")).toBe(true);
    expect(rescue.penalties).toBeLessThan(opts.find((o) => o.id === "minimal")!.penalties);
  });
  it("applying an option twice does not double-book", () => {
    const t = mehta();
    const opt = optionsFor(t, { type: "date_shift", shiftDays: 7, summary: "", confidence: 1, source: "rules" }, "2027-01-20T10:00")[0];
    const r1 = applyOption(t, opt, "2027-01-20T10:05", "Agent");
    const r2 = applyOption(r1.trip, opt, "2027-01-20T10:05", "Agent");
    expect(r2.supplierCalls).toHaveLength(0);
    expect(r1.trip.start.startsWith("2027-05-27")).toBe(true);
  });
});

describe("rules parser", () => {
  it("reads date shifts, delays and cancellations", () => {
    expect(parseChangeRules("Can we push the trip by a week? Office leave got moved").shiftDays).toBe(7);
    expect(parseChangeRules("prepone by 3 days please").shiftDays).toBe(-3);
    expect(parseChangeRules("AI-161 delayed 14 hours").delayHours).toBe(14);
    expect(parseChangeRules("Our flight got cancelled!").type).toBe("flight_cancelled");
    expect(parseChangeRules("We need to cancel, my father is unwell").type).toBe("cancel_trip");
  });
  it("reads a trip brief", () => {
    const b = parseBriefRules("We want to go to London with family on 20 May for 6 nights, kids are 8 and 12, budget around 6 lakh, they love museums. Vegetarian.");
    expect(b).toMatchObject({ destination: "London", budget: 600000, nights: 6, childAges: [8, 12], vegetarian: true, startDate: "2027-05-20" });
  });
});

describe("compose", () => {
  it("builds two priced options and asks only missing questions", () => {
    const b = { destination: "London", origin: "Delhi", adults: 2, childAges: [8, 12], budget: 600000, startDate: "2027-05-20", nights: 6, interests: ["museums", "kids"], vegetarian: true, pace: "balanced" as const, leadName: "Test" };
    expect(followUps(b)).toHaveLength(0);
    const opts = composeOptions(b);
    expect(opts).toHaveLength(2);
    expect(opts[0].net).toBeGreaterThan(opts[1].net);
    expect(priceCheck(opts[0]).priceCheck.changed).toBe(true);
  });
});
