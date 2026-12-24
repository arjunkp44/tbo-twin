# TBO TWIN · Travel Agent Copilot

VoyageHack 4.0 prototype for TBO's *Virtual Travel Agent / Travel Agent Copilot* problem statement.

**Live demo:** https://tbo-twin.vercel.app (no sign-in, no API key needed; *Reset demo* at the top right restores the start)
**Team:** Arjun and Dr. Muskan Bansal, DMS IIT Delhi · VoyageHack 4.0, Round 2 (Prototype Submission)

| Round 2 deliverable | Where |
| --- | --- |
| Agent website | https://tbo-twin.vercel.app |
| Traveller app | https://tbo-twin.vercel.app/traveller |
| Code and run guide | this repository (see *Run it* and *Architecture* below) |
| 10-slide deck | [Google Drive](https://docs.google.com/presentation/d/1ES5Xek56QgQzJFKlaCBQTmc6UWJwciY7/edit?usp=sharing) · [PDF](TBO_TWIN_Round2_Final_Deck.pdf) · [PPTX](docs/TBO_TWIN_Round2_Deck.pptx) in this repository |
| Explainer video | [Google Drive](https://drive.google.com/file/d/1uc_LSG7b7vgyIDAcJvLr_LfOi-_SHKVr/view?usp=sharing) |

TBO TWIN plans a trip from a traveller's message, books it from (simulated) TBO inventory, and then stays on the trip.
Its core is the **Change Desk**: when plans change after booking, TWIN reads the request, checks every linked booking
against its cancellation policy, and lays out priced options for the agent to approve.

**The big idea is the Change Clock.** A change made early is a chance to save; a change made late is a rescue.

| Zone | When | Playbook |
| --- | --- | --- |
| Green · Re-shop | Before every free-cancel deadline (LCD) | Re-price the whole trip, rebook cheaper where it is free |
| Amber · Negotiate | Some items now carry penalties, more than 72 h to travel | Use premium-partner flex, ask for waivers |
| Red · Rescue | Under 72 h to departure, or travelling | Re-plan the whole chain (transfer, hotel, activities, dinner) in one go |

**Supply-side idea: Flex Exchange.** Premium partner hotels give agents one free date shift and a release-back rule.
When a night becomes unusable, it is resold to other TBO agents instead of being charged as a no-show.

## Run it

Needs Node.js 20 or later.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # policy engine tests
```

No API key is needed. To switch on live AI, copy `.env.example` to `.env.local` and set a provider and key.

## Demo script (3 to 4 minutes)

1. **Trip board.** Bookings sorted by Change Clock zone, with free-cancel deadlines and penalty exposure.
2. **New trip.** Use the sample request, press *Understand request*, answer the one follow-up, *Compose itineraries*,
   *Check prices and hold* (a hotel price moves and is re-validated), set markup, book.
3. **Green change.** Open *Rohan Mehta*, click *Traveller: push by a week*, *Analyse with TWIN*. TWIN re-shops:
   cancel-and-rebook the flight free instead of paying the change fee, and finds a cheaper comparable hotel.
   Approve, or *Send options to traveller* and approve from the *Traveller view*.
4. **Amber change.** Click *5 days before travel* in the top bar and send the same request: the premium partner's free
   date shift replaces a one-night penalty.
5. **Red rescue.** Click *Travel day*, then *Airline feed: cancelled*. TWIN shows the knock-on effects on five linked
   bookings and a rescue plan that releases night 1 to Flex Exchange and moves day-one activities.
6. **Hotel partner view.** Accept the request; simulate another agent buying the released night.
7. **Impact.** Changes handled, minutes saved, money saved, penalties avoided, automation rate, AI cost per change.

8. **Traveller website** (`/traveller`). It starts with sign-in (mobile number plus a one-time code; in the demo any
   4 digits work), then *My trips* and **Plan a new trip**: destination, dates, who is going, budget and tastes. The
   request lands on the agent's *New trip* screen under "From the traveller website"; *Start planning* loads it,
   and once the agent books, the trip appears in the traveller's *My trips*. Home also shows the verified agent profile (history, rating, complaints, switch agent), and sign-in offers a guided call for travellers new to apps. Inside a trip,
   - *My trip*: day-by-day timeline, live flight status and alerts, visa steps, vouchers.
   - *Chat*: one history across calls, WhatsApp and the app, with switches for what the agent may see. Requests typed
     here reach the agent's Change Desk; options sent back can be approved here. Open the agent and traveller pages in
     two tabs of the same browser and they stay in sync.
   - *Payments*: supplier charges by product, the agency's service charge and TBO's charge shown separately; a refund
     ladder ("cancel before X, get Y back") and refund rules for every booking; payment-safety checks.
   - *Explore*: a local guide (spots, food, shopping) that marks what is already in the plan.
   - *For you*: after-trip ratings, a "what places do you love" quiz (mountains, beaches, pilgrimage, concerts…), next-trip
     ideas ranked by taste, season, distance from home, budget and availability, group departures, and points.

*Reset demo* (top right) restores the starting state. Data persists in the browser between refreshes.

## Feature checklist against the problem statement

| Requirement | Where |
| --- | --- |
| Understand intent, ask relevant follow-ups | New trip: brief extraction + only the questions that change the plan |
| Itinerary across flights, hotels, transfers, sightseeing, dining | New trip: day-by-day plan clustered by area, opening days, veg-friendly dining |
| Agentic: compare, validate price and availability, total cost | Two options with fit score, price check and 30-minute hold, markup and budget left |
| Trip management, vouchers, reservation questions | Trip page itinerary with confirmations and policies; Traveller view |
| Cancellations, modifications, rebooking, disruptions across products | Change Desk: date shift, cancel, flight delay, flight cancellation with cascade |
| Explain options and implications; confirm before acting | Option cards with traveller cost, agent margin, penalties; nothing executes without approval |
| Early vs last-minute changes | Change Clock zones and their playbooks |
| Supply side, premium partners, crisis | Flex Exchange and the Hotel partner view |
| Reliability | Money logic is deterministic and unit-tested; AI never sets a price; idempotent execution; audit log |

## Architecture

```
Traveller (WhatsApp / web / Roamer)      Airline and supplier feeds
                 \                          /
                  Change inbox (one thread per TBOH booking)
                                |
          AI layer (language only)        Rules fallback (no key, low confidence)
          parse request, write messages
                                |
          Policy engine (TypeScript, tested): Change Clock, penalties, LCDs,
          re-pricing, cascade over linked bookings, option ranking
                                |
          Approval gate (agent, or traveller via link)  ->  Audit log
                                |
          TBO API layer (mocked here): search, pre-book, book, amend, cancel,
          partner requests, Flex Exchange listings
```

- `src/lib/engine/` policy, pricing, compose, change (options and cascade), apply (idempotent execution)
- `src/lib/ai/` provider-agnostic adapter (Anthropic or Gemini by configuration) and the rule-based fallback
- `src/lib/data/` simulated inventory and seed bookings
- `src/app/` screens and API routes

## Assumptions

- All inventory, prices, schedules and supplier responses are simulated. Real TBO API shapes would replace `src/lib/data` and `src/lib/engine/pricing.ts`.
- Agent minutes saved use a stated baseline of 12 minutes per supplier touch (estimate).
- Exchange rate for AI cost: ₹88 per US$ (assumption).
- Single agency, single agent, demo login.

## AI tools used

- Claude (Anthropic) via Claude Code: research, planning, and writing most of the code, reviewed and tested by the team.
- In the app: optional Gemini or Claude for reading messages and drafting replies. Without a key, rules handle both.
