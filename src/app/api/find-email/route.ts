import { NextResponse } from "next/server";
import { PEOPLE_BY_ID } from "@/lib/data";
import { findEmail } from "@/lib/server/emailFinder";

export const runtime = "nodejs";
export const maxDuration = 30;

// Simple in-memory rate limit so the live checker can't be used to hammer mail servers.
const recent = new Map<string, number>();

/** POST { personId } -> live MX + site evidence + SMTP RCPT verification for one founder. */
export async function POST(req: Request) {
  const { personId } = await req.json().catch(() => ({}));
  const person = PEOPLE_BY_ID[String(personId)];
  if (!person) return NextResponse.json({ error: "Unknown person" }, { status: 404 });

  const now = Date.now();
  const last = recent.get(person.startup.domain) ?? 0;
  if (now - last < 10_000) return NextResponse.json({ error: "Checked this domain a few seconds ago. Try again shortly." }, { status: 429 });
  recent.set(person.startup.domain, now);

  const result = await findEmail(person.id, person.name, person.startup.domain, { smtp: true, site: true, github: false, altDomains: person.startup.altDomains });
  return NextResponse.json(result);
}
