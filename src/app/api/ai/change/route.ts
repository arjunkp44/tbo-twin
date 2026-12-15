import { NextResponse } from "next/server";
import { z } from "zod";
import { askJson } from "@/lib/ai/provider";
import { parseChangeRules } from "@/lib/ai/rules";

const Schema = z.object({
  type: z.enum(["date_shift", "reduce_pax", "cancel_trip", "flight_delay", "flight_cancelled", "question"]),
  shiftDays: z.number().int().nullable(),
  delayHours: z.number().nullable(),
  summary: z.string(),
  confidence: z.number(),
});

const SYSTEM = `You classify a travel agent's incoming message about an existing booking.
Return the change type, the number of days to shift (positive = later, negative = earlier) for date_shift,
delay hours for flight_delay, a one-line summary in plain English, and your confidence 0-1.
Use "question" if the message asks something without requesting a change. Never invent numbers that are not in the message;
use null when unknown.`;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.slice(0, 2000) : "";
  if (!text) return NextResponse.json({ error: "text is required" }, { status: 400 });
  const rules = parseChangeRules(text);
  const ai = await askJson(SYSTEM, `Trip context: ${String(body?.context ?? "").slice(0, 500)}\nMessage: ${text}`, Schema);
  if (ai.data && ai.data.confidence >= 0.6) {
    return NextResponse.json({
      request: { type: ai.data.type, shiftDays: ai.data.shiftDays ?? undefined, delayHours: ai.data.delayHours ?? undefined, summary: ai.data.summary, confidence: ai.data.confidence, source: "ai" },
      meta: ai.meta,
    });
  }
  return NextResponse.json({ request: rules, meta: { ...ai.meta, fallbackReason: ai.meta.fallbackReason ?? "Low AI confidence, used rules" } });
}
