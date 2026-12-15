import { NextResponse } from "next/server";
import { askText } from "@/lib/ai/provider";

const SYSTEM = `You write short WhatsApp-style messages for an Indian travel agency, in plain, warm English.
Use only the facts given. Never change or invent amounts, dates or names. Under 70 words. No emoji.`;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const facts = typeof body?.facts === "string" ? body.facts.slice(0, 3000) : "";
  const fallback = typeof body?.fallback === "string" ? body.fallback : "";
  if (!facts) return NextResponse.json({ error: "facts are required" }, { status: 400 });
  const out = await askText(SYSTEM, `Write the message. Facts:\n${facts}`);
  return NextResponse.json({ text: out.text ?? fallback, source: out.text ? "ai" : "rules", meta: out.meta });
}
