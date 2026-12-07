import startupsJson from "@/data/startups.json";
import findingsJson from "@/data/email-findings.json";
import type { EmailFinding, Person, Startup } from "./types";

export const STARTUPS = startupsJson as Startup[];

export function slug(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function personId(startupId: string, name: string) {
  return `${startupId}--${slug(name)}`;
}

export const PEOPLE: Person[] = STARTUPS.flatMap((s) =>
  s.founders.map((f) => ({ ...f, id: personId(s.id, f.name), startup: s })),
);

export const PEOPLE_BY_ID: Record<string, Person> = Object.fromEntries(PEOPLE.map((p) => [p.id, p]));

export const STARTUP_NAMES = STARTUPS.map((s) => s.name);
export const STARTUP_NAME_BY_ID: Record<string, string> = Object.fromEntries(STARTUPS.map((s) => [s.id, s.name]));

export const FINDINGS = (findingsJson as { results: EmailFinding[] }).results ?? [];
export const FINDINGS_BY_ID: Record<string, EmailFinding> = Object.fromEntries(FINDINGS.map((f) => [f.personId, f]));

export function curationScore(s: Startup): number {
  const c = s.curation;
  // engineering & learning weigh most for an early-career engineer, then founder access, then growth
  return Math.round(((c.engineering * 0.3 + c.learning * 0.3 + c.access * 0.25 + c.growth * 0.15) / 5) * 100);
}
