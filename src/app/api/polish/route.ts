import { NextResponse } from "next/server";
import { ollamaConfig } from "@/lib/server/config";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Optional: rephrase a grounded draft with a local open-source model via Ollama
 * (e.g. llama3.2:3b). The prompt forbids new facts; the client re-runs the
 * truth check on whatever comes back, and the user still reviews it.
 */
export async function POST(req: Request) {
  const { url, model } = ollamaConfig();
  if (!url) return NextResponse.json({ error: "No local model configured (set OLLAMA_URL)." }, { status: 501 });
  const { body, facts } = await req.json().catch(() => ({}));
  if (!body) return NextResponse.json({ error: "Nothing to polish." }, { status: 400 });

  const prompt = `You are editing a short cold email from a student to a startup founder.
Rewrite it to sound natural, warm and confident. Keep it under 130 words.
STRICT RULES:
- Do NOT add any fact, name, company, school, number or claim that is not in the email or in FACTS.
- Keep the greeting, the ask and the signature lines.
- Return only the email body, no subject, no commentary.

FACTS:
${(facts as string[] | undefined)?.map((f) => `- ${f}`).join("\n") ?? "(none)"}

EMAIL:
${body}`;

  try {
    const r = await fetch(`${url}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false, options: { temperature: 0.4 } }),
      signal: AbortSignal.timeout(55_000),
    });
    if (!r.ok) return NextResponse.json({ error: `Model error (${r.status})` }, { status: 502 });
    const data = await r.json();
    return NextResponse.json({ body: String(data.response ?? "").trim(), model });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
