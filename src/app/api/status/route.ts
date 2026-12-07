import { NextResponse } from "next/server";
import { maskEmail, ollamaConfig, smtpConfig } from "@/lib/server/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const s = smtpConfig();
  const o = ollamaConfig();
  let ollama = false;
  if (o.url) {
    try {
      const r = await fetch(`${o.url}/api/tags`, { signal: AbortSignal.timeout(1500) });
      ollama = r.ok;
    } catch {}
  }
  return NextResponse.json({
    smtp: s.configured,
    safeMode: !s.allowRealSend,
    testRecipient: maskEmail(s.testRecipient),
    ollama,
    ollamaModel: ollama ? o.model : null,
  });
}
