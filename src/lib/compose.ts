import { firstName } from "./names";
import { STARTUP_NAMES } from "./data";
import { INSTITUTIONS, KNOWN_COMPANIES } from "./dictionaries";
import { findInstitutions } from "./extract";
import type { Match, Profile, Reason } from "./types";

/**
 * Grounded email composer.
 *
 * Each sentence is generated from one structured fact (a Reason produced by the
 * matcher, or a field of the user's profile), so the email can never claim
 * common ground that doesn't exist. The UI shows every sentence's source.
 * An optional local LLM pass can rephrase, and the truth-check below re-verifies
 * the result against the same facts.
 */

export type Tone = "concise" | "warm" | "bold";

export interface Sentence {
  text: string;
  source: string; // human-readable provenance, e.g. "Match: Both from IIT Delhi"
}

export interface Draft {
  subject: string;
  sentences: Sentence[];
  body: string;
}

/** Stable small hash so phrasing varies per person but is reproducible. */
function pick<T>(arr: T[], seed: string): T {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

function lowerFirst(s: string) {
  // keep acronyms ("AI voice agents", "UPI") intact
  if (/^[A-Z]{2,}/.test(s)) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

function stripPeriod(s: string) {
  return s.replace(/[.\s]+$/, "");
}

function hookSentence(r: Reason, m: Match, profile: Profile, tone: Tone): string {
  const p = m.person;
  const s = p.startup;
  const seed = p.id + tone;
  switch (r.kind) {
    case "school": {
      const school = r.text.replace(/^Both from /, "").replace(/ network$/, "");
      if (r.text.endsWith("network")) {
        const theirs = r.theirFact?.split(" studied at ")[1] ?? school;
        return pick([
          `As someone from the ${school} system too, I've followed how you went from ${theirs} to building ${s.name}.`,
          `I've followed your path from ${theirs} to ${s.name} with a lot of interest.`,
        ], seed);
      }
      // Don't repeat the school if the one-line pitch already names it.
      if (profile.pitch.toLowerCase().includes(school.toLowerCase()) || findInstitutions(profile.pitch).includes(school)) {
        return pick([
          `Seeing a fellow ${school} alum build ${s.name} is a big part of why I'm writing.`,
          `You went from ${school} to building ${s.name}, which is exactly the path I'd love to learn from.`,
        ], seed);
      }
      return pick([
        `I'm a student at ${school}, which you also attended, and I've been following what you're building at ${s.name}.`,
        `We share ${school}, and seeing a fellow alum build ${s.name} is a big part of why I'm writing.`,
      ], seed);
    }
    case "company": {
      const co = r.text.replace(/^Both worked at /, "");
      return `We both spent time at ${co}, and I've followed ${s.name} since you started it.`;
    }
    case "product": {
      const proj = r.userFact?.match(/in your project (.+)$/)?.[1];
      if (proj) {
        return pick([
          `I integrated ${s.name} into my project ${proj}, so I've seen first-hand what your team ships.`,
          `I built ${proj} on top of ${s.name}, which is how I got curious about the team behind it.`,
        ], seed);
      }
      return `${s.name} is part of my everyday toolkit, which is how I got curious about the team behind it.`;
    }
    case "project": {
      const title = r.userFact?.replace(/^You built /, "") ?? "a project";
      return pick([
        `I recently built ${title}, which is close to what ${s.name} does: ${lowerFirst(stripPeriod(s.oneLiner))}.`,
        `${s.name}'s work stood out to me because I recently built ${title}, a smaller take on a similar problem.`,
      ], seed);
    }
    case "sector":
      return `I've been spending most of my time on ${r.text.replace(/^Into /, "").split(" & ").map((x) => (/^[A-Z]{2,}/.test(x) ? x : lowerFirst(x))).join(" and ")}, and ${s.name} is one of the teams I most admire in that space.`;
    case "city":
      return `I'm based close to your ${s.city} team, and ${s.name} has been on my list for a while.`;
    default:
      return `I've been following ${s.name}: ${lowerFirst(stripPeriod(s.oneLiner))}.`;
  }
}

const SKILL_PHRASE: Record<string, string> = { Speech: "voice AI", APIs: "REST APIs", "Data structures & algorithms": "DSA" };

function listJoin(xs: string[]) {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

function achievementPhrase(a: string): string | null {
  const won = a.match(/^winner,?\s*(?:of\s+)?(?:the\s+)?([^:.(]+)/i);
  if (won) return `I also won the ${won[1].trim()}`;
  const fin = a.match(/^(finalist|runner[- ]up|semi-?finalist),?\s*(?:at\s+|of\s+)?(?:the\s+)?([^:(.]+)/i);
  if (fin) return `I was also a ${fin[1].toLowerCase()} at ${fin[2].trim()}`;
  const head = a.split(/[:.]/)[0].trim();
  if (/\b(won|finalist|rank(ed)?|top \d+)/i.test(head) && head.length < 90) return `I was also ${lowerFirst(head)}`;
  return null;
}

function credibilitySentence(m: Match, profile: Profile): Sentence | null {
  const s = m.person.startup;
  const mentioned = m.reasons.filter((r) => r.kind === "project" || r.kind === "product").map((r) => r.userFact ?? "");
  const lowerStack = s.stack.map((x) => x.toLowerCase());
  const relevantSkills = profile.skills.filter((sk) => lowerStack.includes(sk.toLowerCase())).slice(0, 3);
  // The project with the most overlap with this startup's stack/description, not already mentioned
  const startupText = `${s.oneLiner} ${s.stack.join(" ")} ${s.sectors.join(" ")}`.toLowerCase();
  const scored = profile.projects
    .filter((p) => !mentioned.some((f) => f.includes(p.title)))
    .map((p) => ({ p, n: `${p.title} ${p.summary}`.toLowerCase().split(/\W+/).filter((w) => w.length > 3 && startupText.includes(w)).length }))
    .sort((a, b) => b.n - a.n);
  const proj = scored[0] && scored[0].n >= 2 ? scored[0].p : undefined;
  const achievement = profile.achievements.map(achievementPhrase).find(Boolean) ?? null;

  const skills = (relevantSkills.length ? relevantSkills : profile.skills.slice(0, 3)).map((k) => SKILL_PHRASE[k] ?? k);
  const parts: string[] = [];
  if (skills.length) parts.push(`I work day to day in ${listJoin(skills)}`);
  if (proj) parts.push(`${parts.length ? "recently" : "I recently"} built ${proj.title}`);
  if (!parts.length && !achievement) return null;
  let text = parts.length ? `${parts.join(", and ")}.` : "";
  const sources = [skills.length ? "Profile: skills ∩ their stack" : "", proj ? `Profile: project "${proj.title}"` : ""].filter(Boolean);
  if (achievement) {
    text += `${text ? " " : ""}${achievement}.`;
    sources.push("Profile: achievements");
  }
  return { text: text.trim(), source: sources.join(" · ") };
}

function askSentence(m: Match, profile: Profile, tone: Tone): string {
  const s = m.person.startup;
  const role = m.reasons.find((r) => r.kind === "role")?.text.replace(/^Hires /, "").replace(/s$/, "") ?? profile.targetRoles[0] ?? "engineering";
  const what = profile.lookingFor === "Full-time" ? `a ${role.toLowerCase()} role` : `${/^[aeiou]/i.test(role) ? "an" : "a"} ${role.toLowerCase()} internship`;
  if (tone === "bold") return `I'd love to earn ${what} at ${s.name}. Could I send you a short proof-of-work, or grab 15 minutes this week?`;
  if (tone === "warm") return `Would you be open to a 15-minute chat about ${what} at ${s.name}? Happy to work around your schedule.`;
  return `Would you be open to a quick 15-minute chat about ${what} at ${s.name}?`;
}

export function composeEmail(m: Match, profile: Profile, tone: Tone = "concise"): Draft {
  const p = m.person;
  const hookKinds = ["school", "company", "product", "project", "sector", "city"];
  // Specific, personal hooks beat generic ones regardless of score weight.
  const hooks = m.reasons.filter((r) => hookKinds.includes(r.kind)).sort((a, b) => hookKinds.indexOf(a.kind) - hookKinds.indexOf(b.kind) || b.weight - a.weight);
  const primary = hooks[0];
  const secondary = hooks.find((r) => r !== primary && ["school", "company", "product", "project"].includes(r.kind));

  const sentences: Sentence[] = [];
  sentences.push({ text: `Hi ${firstName(p.name)},`, source: "Founder record" });

  const intro = profile.name
    ? `I'm ${profile.name.split(" ")[0]}${profile.pitch ? `, ${lowerFirst(stripPeriod(profile.pitch))}` : profile.headline ? "" : ""}.`
    : "";
  if (intro) sentences.push({ text: intro, source: profile.pitch ? "Profile: your one-line pitch" : "Profile: name" });

  if (primary) sentences.push({ text: hookSentence(primary, m, profile, tone), source: `Match: ${primary.text}` });
  else sentences.push({ text: hookSentence({ kind: "quality", weight: 0, text: "" }, m, profile, tone), source: "Startup record: one-liner" });
  if (secondary && tone !== "concise") sentences.push({ text: hookSentence(secondary, m, profile, tone), source: `Match: ${secondary.text}` });

  const cred = credibilitySentence(m, profile);
  if (cred) sentences.push(cred);

  sentences.push({ text: askSentence(m, profile, tone), source: "Startup record: hiring for + your target role" });

  const links = profile.links.slice(0, 2).map((l) => (l.startsWith("http") ? l : `https://${l}`));
  const sign = ["Thanks,", profile.name || "", ...links].filter(Boolean).join("\n");
  sentences.push({ text: sign, source: "Profile: name & links" });

  const [greeting, ...rest] = sentences;
  const signOff = rest.pop()!;
  const middle = rest.map((x) => x.text);
  // group: intro + hook(s) in paragraph 1, credibility paragraph 2, ask paragraph 3
  const askText = middle.pop()!;
  const credText = cred ? middle.pop()! : null;
  const body = [greeting.text, middle.join(" "), credText, askText, signOff.text].filter(Boolean).join("\n\n");

  const subject = subjectFor(primary, m, profile);
  return { subject, sentences, body };
}

function subjectFor(primary: Reason | undefined, m: Match, profile: Profile): string {
  const s = m.person.startup;
  const me = profile.name.split(" ")[0] || "A developer";
  if (!primary) return `${me} → ${s.name}`;
  switch (primary.kind) {
    case "school":
      return primary.text.endsWith("network") ? `Fellow ${primary.text.replace(/ network$/, "")} student → ${s.name}?` : `${primary.text.replace(/^Both from /, "")} → ${s.name}?`;
    case "company":
      return `Fellow ${primary.text.replace(/^Both worked at /, "")} alum → ${s.name}`;
    case "product":
      return `Built with ${s.name}, would love to build at it`;
    case "project":
      return `Built something close to ${s.name}'s work`;
    default:
      return `${me} → ${s.name}: ${profile.targetRoles[0] ?? "engineering"}`;
  }
}

/* ------------------------------------------------------------------ */
/* Truth check                                                          */
/* ------------------------------------------------------------------ */

export interface TruthIssue {
  claim: string;
  message: string;
}

/**
 * Scans an (edited or LLM-polished) email for named entities — schools and
 * companies — that are not supported by either the user's profile or the
 * founder record. Cheap, deterministic hallucination guard.
 */
export function truthCheck(text: string, m: Match, profile: Profile): TruthIssue[] {
  const issues: TruthIssue[] = [];
  const p = m.person;
  const allowedSchools = new Set([...profile.education, ...p.education].flatMap((e) => findInstitutions(e).concat(e)).map((x) => x.toLowerCase()));
  for (const school of findInstitutions(text)) {
    if (!allowedSchools.has(school.toLowerCase())) {
      issues.push({ claim: school, message: `Neither you nor ${p.name} list ${school}. Remove it or add it to your profile.` });
    }
  }
  const allowedCos = new Set([...profile.companies, ...p.companies, p.startup.name, ...profile.toolsUsed].map((x) => x.toLowerCase()));
  // Anything the user wrote in their own profile (achievements, projects) is fair game.
  const profileText = JSON.stringify(profile);
  for (const co of [...KNOWN_COMPANIES, ...STARTUP_NAMES]) {
    const re = new RegExp(`(^|[^A-Za-z])${co.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^A-Za-z])`);
    if (re.test(text) && !allowedCos.has(co.toLowerCase()) && !re.test(profileText) && !re.test(p.bio)) {
      issues.push({ claim: co, message: `${co} isn't in your profile or ${p.name}'s background. Make sure this claim is true.` });
    }
  }
  // Common over-claims
  if (/\b(we met|as we discussed|you mentioned|great chatting)\b/i.test(text)) {
    issues.push({ claim: "prior contact", message: "The email implies you've spoken before. Remove it unless that's true." });
  }
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words > 170) issues.push({ claim: `${words} words`, message: "Founders skim. Aim for under 150 words." });
  void INSTITUTIONS;
  return issues;
}
