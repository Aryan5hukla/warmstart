import { composeEmail, type Tone } from "./compose";
import { FINDINGS_BY_ID } from "./data";
import { applyPattern } from "./names";
import type { EmailFinding, Match, Outreach, Person, Profile } from "./types";

/** Best known address for a founder, derived from the verified/likely pattern. */
export function addressFor(person: Person, finding?: EmailFinding | null): { email: string | null; finding: EmailFinding | null } {
  const f = finding ?? FINDINGS_BY_ID[person.id] ?? null;
  if (f?.pattern && f.status !== "invalid") return { email: applyPattern(f.pattern, person.name, f.domain || person.startup.domain), finding: f };
  return { email: applyPattern("{first}", person.name, person.startup.domain), finding: f };
}

export function createDraft(m: Match, profile: Profile, tone: Tone): Outreach {
  const d = composeEmail(m, profile, tone);
  const now = new Date().toISOString();
  return {
    id: m.person.id,
    personId: m.person.id,
    to: addressFor(m.person).email ?? "",
    subject: d.subject,
    body: d.body,
    status: "draft",
    createdAt: now,
    notes: "",
    history: [{ status: "draft", at: now }],
  };
}
