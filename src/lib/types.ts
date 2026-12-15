// Domain model for TBO TWIN. All money is in INR (whole rupees).

export type ItemKind = "flight" | "hotel" | "transfer" | "activity" | "dining";

/** One step of a cancellation policy: inside `withinHours` of service start, this charge applies. */
export interface PolicyTier {
  withinHours: number;
  charge: { type: "percent"; value: number } | { type: "nights"; value: number } | { type: "fixed"; value: number };
}

export interface CancellationPolicy {
  /** Non-refundable items charge 100% from the moment of booking. */
  refundable: boolean;
  /** Tiers sorted from the widest window to the narrowest. Before the widest window, cancelling is free. */
  tiers: PolicyTier[];
  /** Fixed fee to change date/time (flights). Fare difference is added on top. */
  changeFee?: number;
  label: string;
}

/** Terms a premium partner hotel offers through Flex Exchange. */
export interface PartnerTerms {
  premium: true;
  /** One free date shift, up to `maxShiftDays`, if requested more than `untilHours` before check-in. */
  flexShift: { maxShiftDays: number; untilHours: number };
  /** If an unusable room night is resold on Flex Exchange, the penalty is waived minus this fee (%). */
  releaseBackFeePct: number;
  /** Discount (%) at which released nights are offered to other agents. */
  resaleDiscountPct: number;
}

export interface BookingItem {
  id: string;
  kind: ItemKind;
  title: string;
  supplier: string;
  /** Local ISO date-time when the service starts (check-in, departure, tour start). */
  start: string;
  /** Local ISO date-time when it ends (check-out, arrival, tour end). */
  end: string;
  area?: string;
  /** Net cost to the agent from TBO. */
  net: number;
  /** Price the traveller pays (net + agent markup). */
  sell: number;
  nights?: number;
  pax: number;
  policy: CancellationPolicy;
  partner?: PartnerTerms;
  /** Ids of items that depend on this one (e.g. flight -> transfer -> hotel check-in). */
  dependents: string[];
  status: "confirmed" | "amended" | "cancelled" | "on_hold";
  confirmation: string;
  meta?: Record<string, string | number>;
}

export interface Traveller {
  name: string;
  type: "adult" | "child";
  age?: number;
}

export interface TripMessage {
  id: string;
  at: string;
  from: "traveller" | "agent" | "twin" | "supplier" | "system";
  channel: "whatsapp" | "email" | "portal" | "feed";
  text: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  tripId: string;
  actor: string; // "Agent: Priya (Sharma Travels)", "TWIN policy engine", "TWIN AI (cached)" ...
  action: string;
  detail?: string;
}

export interface Trip {
  id: string; // TBOH-style booking reference
  agency: string;
  leadName: string;
  travellers: Traveller[];
  destination: string;
  origin: string;
  start: string; // departure date-time
  end: string;
  items: BookingItem[];
  markupPct: number;
  messages: TripMessage[];
  tags: string[];
  createdAt: string;
}

export type Zone = "green" | "amber" | "red" | "done";

export type ChangeType = "date_shift" | "reduce_pax" | "cancel_trip" | "flight_delay" | "flight_cancelled" | "question";

export interface ChangeRequest {
  type: ChangeType;
  shiftDays?: number;
  removePax?: number;
  delayHours?: number;
  summary: string;
  confidence: number; // 0..1
  source: "ai" | "rules";
}

export type ActionKind =
  | "amend"
  | "cancel"
  | "rebook"
  | "keep"
  | "notify"
  | "waiver_request"
  | "flex_shift"
  | "flex_release";

export interface PlannedAction {
  itemId: string;
  kind: ActionKind;
  description: string;
  /** Penalty or fee charged by the supplier (net, INR). */
  supplierCost: number;
  /** Change in net price from re-pricing (negative = cheaper). */
  priceDelta: number;
  newStart?: string;
  newEnd?: string;
  replacement?: Partial<BookingItem>;
  needsSupplier?: boolean;
  /** Date shift of the whole trip: the return flight moves too. */
  shiftsReturn?: boolean;
}

export interface ChangeOption {
  id: string;
  title: string;
  summary: string;
  actions: PlannedAction[];
  /** What the traveller pays extra (+) or gets back (-), including agent service fee. */
  travellerDelta: number;
  /** Change in the agent's margin (INR). */
  agentMarginDelta: number;
  /** Total supplier penalties paid. */
  penalties: number;
  /** Penalties avoided through flex terms, waivers or Flex Exchange (estimate). */
  recovered: number;
  /** Sell value of booked experiences the traveller would lose (used for ranking). */
  lostValue?: number;
  recommended?: boolean;
  tradeoffs: string[];
}

export interface FlexListing {
  id: string;
  hotel: string;
  area: string;
  night: string; // check-in date of the released night
  rooms: number;
  originalNet: number;
  resaleNet: number;
  fromTripId: string;
  status: "listed" | "sold";
  soldTo?: string;
}

export interface PartnerRequest {
  id: string;
  tripId: string;
  itemId: string;
  hotel: string;
  kind: "waiver" | "flex_shift" | "late_arrival" | "release";
  detail: string;
  amount: number;
  status: "pending" | "accepted" | "declined" | "countered";
  createdAt: string;
}
