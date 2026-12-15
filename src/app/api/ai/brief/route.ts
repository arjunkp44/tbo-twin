import { NextResponse } from "next/server";
import { z } from "zod";
import { askJson } from "@/lib/ai/provider";
import { parseBriefRules } from "@/lib/ai/rules";

const Schema = z.object({
  destination: z.string().nullable(),
  origin: z.string().nullable(),
  adults: z.number().int().nullable(),
  childAges: z.array(z.number().int()).nullable(),
  budget: z.number().nullable(),
  startDate: z.string().nullable(),
  nights: z.number().int().nullable(),
  interests: z.array(z.enum(["museums", "history", "science", "kids", "views", "theatre", "film", "nature", "shopping"])).nullable(),
  vegetarian: z.boolean().nullable(),
  pace: z.enum(["relaxed", "balanced", "packed"]).nullable(),
});

const SYSTEM = `You extract a structured trip brief from a traveller's message to their travel agent.
Budget is total INR (1 lakh = 100000). startDate is YYYY-MM-DD; assume year 2027 if not given.
Use null for anything the traveller did not say. Do not guess.`;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.slice(0, 3000) : "";
  if (!text) return NextResponse.json({ error: "text is required" }, { status: 400 });
  const ai = await askJson(SYSTEM, text, Schema);
  if (ai.data) {
    const clean = Object.fromEntries(Object.entries(ai.data).filter(([, v]) => v !== null));
    return NextResponse.json({ brief: clean, source: "ai", meta: ai.meta });
  }
  return NextResponse.json({ brief: parseBriefRules(text), source: "rules", meta: ai.meta });
}
