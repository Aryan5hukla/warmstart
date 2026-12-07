import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { smtpConfig } from "@/lib/server/config";

export const runtime = "nodejs";

/**
 * Sends an email through the user's own SMTP account (configured via env vars).
 *
 * SAFE MODE (default, and forced while the assignment is being evaluated):
 * every message is redirected to TEST_RECIPIENT — the user's own inbox — with
 * the intended founder address shown in the subject and headers. Real founders
 * are never emailed. Set ALLOW_REAL_SEND=true to lift this after the assignment.
 */
export async function POST(req: Request) {
  const cfg = smtpConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      { error: "SMTP isn't configured. Add SMTP_HOST, SMTP_USER, SMTP_PASS and TEST_RECIPIENT to .env.local, or use 'Open in Gmail'." },
      { status: 501 },
    );
  }
  const { to, subject, body } = await req.json().catch(() => ({}));
  if (!subject || !body) return NextResponse.json({ error: "Subject and body are required." }, { status: 400 });
  if (String(body).length > 10_000) return NextResponse.json({ error: "Email too long." }, { status: 400 });

  const intended = String(to ?? "").trim();
  const safe = !cfg.allowRealSend;
  const recipient = safe ? cfg.testRecipient! : intended;
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return NextResponse.json({ error: "No valid recipient." }, { status: 400 });
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
  });

  try {
    const info = await transporter.sendMail({
      from: cfg.from,
      to: recipient,
      subject: safe ? `[TEST → ${intended || "founder"}] ${subject}` : String(subject),
      text: safe
        ? `This is a test send from Warmstart. In production this email would go to: ${intended || "(no address)"}\n\n------------------------------------------\n\n${body}`
        : String(body),
      headers: safe ? { "X-Warmstart-Intended-Recipient": intended } : undefined,
    });
    return NextResponse.json({ ok: true, messageId: info.messageId, deliveredTo: recipient, safeMode: safe });
  } catch (e) {
    return NextResponse.json({ error: `SMTP error: ${(e as Error).message}` }, { status: 502 });
  }
}
