import { z } from "zod";
import { env } from "../env";

/** Works with any service that offers the OpenAI chat completions format. */
export const aiConfigured = () => !!(env().AI_API_KEY && env().AI_MODEL);

type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
export async function aiJson<T extends z.ZodType>(system: string, user: string | Part[], schema: T, name: string): Promise<z.infer<T> | null> {
  const e = env();
  if (!aiConfigured()) return null;
  try {
    const r = await fetch(`${e.AI_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST", headers: { Authorization: `Bearer ${e.AI_API_KEY}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(45000),
      body: JSON.stringify({ model: e.AI_MODEL, messages: [{ role: "system", content: system }, { role: "user", content: user }], response_format: { type: "json_schema", json_schema: { name, strict: true, schema: z.toJSONSchema(schema) } } }),
    });
    if (!r.ok) { console.error("AI request failed", r.status); return null; }
    const parsed = schema.safeParse(JSON.parse((await r.json()).choices?.[0]?.message?.content ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch (err) { console.error("AI request failed", (err as Error).message); return null; }
}

const numbers = (s: string) => (s.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))).replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
/** True when every number in `text` also appears in `source`. Stops a model from introducing figures of its own. */
export function numbersGrounded(text: string, source: string): boolean {
  const have = new Set(numbers(source).flatMap((n) => [n, Math.round(n), Math.round(n * 10) / 10]));
  return numbers(text).every((n) => n <= 12 && Number.isInteger(n) || have.has(n));
}
