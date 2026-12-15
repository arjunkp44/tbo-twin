import { NextResponse } from "next/server";
import { aiConfigured } from "@/lib/ai/provider";

export async function GET() {
  const mode = aiConfigured();
  const model = mode === "anthropic" ? process.env.ANTHROPIC_MODEL || "claude-opus-5-5" : mode === "gemini" ? process.env.GEMINI_MODEL || "gemini-2.5-flash" : "rules-v1";
  return NextResponse.json({ mode: mode === "rules" ? "rules" : `${mode} · ${model}` });
}
