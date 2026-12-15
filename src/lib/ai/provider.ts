// Provider-agnostic AI adapter (server-side only). Switching provider is configuration, not code:
//   AI_PROVIDER=anthropic  + ANTHROPIC_API_KEY (optional ANTHROPIC_MODEL)
//   AI_PROVIDER=gemini     + GEMINI_API_KEY    (optional GEMINI_MODEL)
//   unset                  -> rule-based fallback only
// The AI is used for language (understanding requests, writing messages). It never computes money.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

export interface AiMeta {
  provider: "anthropic" | "gemini" | "rules";
  model: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  costInr: number;
  fallbackReason?: string;
}

const USD_INR = 88; // assumption, update in README if it moves

// $ per million tokens [input, output]. Source: provider price pages, Dec 2026. Unknown models cost 0 in the meter.
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

export function aiConfigured(): AiMeta["provider"] {
  const p = process.env.AI_PROVIDER;
  if (p === "anthropic" && process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (p === "gemini" && process.env.GEMINI_API_KEY) return "gemini";
  return "rules";
}

function cost(model: string, inp: number, out: number): number {
  const p = PRICES[model];
  if (!p) return 0;
  return ((inp * p[0] + out * p[1]) / 1_000_000) * USD_INR;
}

/** Ask the configured model for JSON matching `schema`. Returns null on any failure, so callers fall back to rules. */
export async function askJson<T extends z.ZodType>(system: string, user: string, schema: T): Promise<{ data: z.infer<T>; meta: AiMeta } | { data: null; meta: AiMeta }> {
  const provider = aiConfigured();
  const t0 = Date.now();
  if (provider === "rules") return { data: null, meta: { provider: "rules", model: "rules-v1", latencyMs: 0, inputTokens: 0, outputTokens: 0, costInr: 0, fallbackReason: "No AI key configured" } };

  try {
    if (provider === "anthropic") {
      const model = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";
      const client = new Anthropic();
      const res = await client.messages.parse({
        model,
        max_tokens: 2000,
        system,
        output_config: { effort: "low", format: zodOutputFormat(schema) },
        messages: [{ role: "user", content: user }],
      });
      const meta: AiMeta = { provider, model, latencyMs: Date.now() - t0, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens, costInr: cost(model, res.usage.input_tokens, res.usage.output_tokens) };
      if (res.stop_reason === "refusal" || res.parsed_output == null) return { data: null, meta: { ...meta, fallbackReason: `Model returned ${res.stop_reason}` } };
      return { data: res.parsed_output as z.infer<T>, meta };
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: `${user}\n\nReply with JSON only.` }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      }),
    });
    if (!r.ok) throw new Error(`Gemini HTTP ${r.status}`);
    const j = await r.json();
    const text: string = j?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = schema.safeParse(JSON.parse(text));
    const meta: AiMeta = { provider, model, latencyMs: Date.now() - t0, inputTokens: j?.usageMetadata?.promptTokenCount ?? 0, outputTokens: j?.usageMetadata?.candidatesTokenCount ?? 0, costInr: 0 };
    if (!parsed.success) return { data: null, meta: { ...meta, fallbackReason: "Model JSON failed validation" } };
    return { data: parsed.data, meta };
  } catch (e) {
    return { data: null, meta: { provider, model: "error", latencyMs: Date.now() - t0, inputTokens: 0, outputTokens: 0, costInr: 0, fallbackReason: e instanceof Error ? e.message : "AI call failed" } };
  }
}

export async function askText(system: string, user: string): Promise<{ text: string | null; meta: AiMeta }> {
  const { z } = await import("zod");
  const out = await askJson(system, user, z.object({ message: z.string() }));
  return { text: out.data?.message ?? null, meta: out.meta };
}
