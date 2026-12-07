import { CITY_CLUSTERS, INSTITUTION_FAMILY, PRODUCT_ALIASES, RELATED, canonCity } from "./dictionaries";
import { findInstitutions } from "./extract";
import { curationScore } from "./data";
import type { Match, Person, Profile, Reason, Startup } from "./types";

/**
 * Explainable ranking. Every point a person earns comes from a named signal with
 * the user-side fact and the founder-side fact attached, so the UI can show
 * "why this person" and the email composer can only use common ground that is
 * actually true.
 */

export const WEIGHTS = {
  school: 30,
  schoolFamily: 6,
  company: 28,
  product: 22,
  projectMax: 16,
  stackPer: 4,
  stackMax: 18,
  sectorPer: 6,
  sectorMax: 18,
  role: 8,
  city: 8,
  cityCluster: 5,
  stage: 5,
  qualityMax: 10,
  access: 4,
};

const STOP = new Set(
  "a an the and or of to for in on with by at from as is are was were be been it its this that these those we our you your their they he she his her using use used build built building based into across more most than over under via per new real time app apps platform tool tools system systems".split(" "),
);

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#. ]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter((t) => t.length > 2 && !STOP.has(t));
}

function canonSchool(s: string): string[] {
  const hits = findInstitutions(s);
  return hits.length ? hits : [s.trim()];
}

function sameCity(a: string, b: string): "same" | "cluster" | null {
  const x = canonCity(a);
  const y = canonCity(b);
  if (!x || !y) return null;
  if (x.toLowerCase() === y.toLowerCase()) return "same";
  if (CITY_CLUSTERS.some((c) => c.includes(x) && c.includes(y))) return "cluster";
  return null;
}

function hasSkill(userSkills: string[], s: string): "exact" | "related" | null {
  const lower = userSkills.map((u) => u.toLowerCase());
  if (lower.includes(s.toLowerCase())) return "exact";
  const rel = RELATED[s] ?? [];
  if (rel.some((r) => lower.includes(r.toLowerCase()))) return "related";
  return null;
}

function roleMatches(targets: string[], hiring: string[]): string | null {
  for (const t of targets) {
    const tt = tokens(t);
    for (const h of hiring) {
      const ht = tokens(h);
      if (tt.some((w) => ht.includes(w) && !["engineer", "intern"].includes(w))) return h;
      if (t.toLowerCase() === h.toLowerCase()) return h;
    }
  }
  // generic: anyone looking for "software"/"engineer" roles matches an engineering opening
  if (targets.some((t) => /engineer|developer|sde/i.test(t))) {
    const eng = hiring.find((h) => /engineer|developer|sde/i.test(h));
    if (eng) return eng;
  }
  return null;
}

/** Cosine similarity between a user's projects and each startup's description. */
function buildIdf(startups: Startup[]) {
  const df: Record<string, number> = {};
  for (const s of startups) {
    for (const t of new Set(tokens(`${s.oneLiner} ${s.sectors.join(" ")} ${s.why}`))) df[t] = (df[t] ?? 0) + 1;
  }
  const n = startups.length;
  return (t: string) => Math.log((n + 1) / ((df[t] ?? 0) + 1)) + 1;
}

function vec(ts: string[], idf: (t: string) => number) {
  const v: Record<string, number> = {};
  for (const t of ts) v[t] = (v[t] ?? 0) + 1;
  for (const k of Object.keys(v)) v[k] *= idf(k);
  return v;
}

function cosine(a: Record<string, number>, b: Record<string, number>) {
  let dot = 0, na = 0, nb = 0;
  for (const [k, x] of Object.entries(a)) {
    na += x * x;
    if (b[k]) dot += x * b[k];
  }
  for (const y of Object.values(b)) nb += y * y;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function scorePerson(profile: Profile, person: Person, idf: (t: string) => number): Match {
  const s = person.startup;
  const reasons: Reason[] = [];

  // 1. Same school (strongest warm signal)
  const userSchools = profile.education.flatMap(canonSchool);
  const theirSchools = person.education.flatMap(canonSchool);
  const sharedSchool = userSchools.find((u) => theirSchools.some((t) => t.toLowerCase() === u.toLowerCase()));
  if (sharedSchool) {
    reasons.push({ kind: "school", weight: WEIGHTS.school, text: `Both from ${sharedSchool}`, userFact: `You studied at ${sharedSchool}`, theirFact: `${person.name} studied at ${sharedSchool}` });
  } else {
    const fam = userSchools.map((u) => INSTITUTION_FAMILY[u]).find((f) => f && theirSchools.some((t) => INSTITUTION_FAMILY[t] === f));
    if (fam) {
      const theirs = theirSchools.find((t) => INSTITUTION_FAMILY[t] === fam)!;
      reasons.push({ kind: "school", weight: WEIGHTS.schoolFamily, text: `${fam} network`, userFact: `You are from the ${fam} system`, theirFact: `${person.name} studied at ${theirs}` });
    }
  }

  // 2. Same past company
  const sharedCo = profile.companies.find((c) => person.companies.some((pc) => pc.toLowerCase() === c.toLowerCase()));
  if (sharedCo) {
    reasons.push({ kind: "company", weight: WEIGHTS.company, text: `Both worked at ${sharedCo}`, userFact: `You worked at ${sharedCo}`, theirFact: `${person.name} worked at ${sharedCo}` });
  }

  // 3. The user has built with this company's product
  const aliases = PRODUCT_ALIASES[s.id];
  const usedProduct = profile.toolsUsed.find((t) => t.toLowerCase() === s.name.toLowerCase() || (aliases ?? []).includes(t.toLowerCase()));
  if (usedProduct) {
    // Built *with* it inside a project beats merely listing it as a tool.
    const names = [s.name, ...(aliases ?? [])].map((x) => x.toLowerCase());
    const inProject = profile.projects.find((p) => names.some((n) => `${p.title} ${p.summary}`.toLowerCase().includes(n)));
    reasons.push(
      inProject
        ? { kind: "product", weight: WEIGHTS.product, text: `You've built with ${s.name}`, userFact: `You used ${s.name} in your project ${inProject.title}`, theirFact: `${s.name}: ${s.oneLiner}` }
        : { kind: "product", weight: Math.round(WEIGHTS.product / 2), text: `You use ${s.name}`, userFact: `You list ${s.name} among your tools`, theirFact: `${s.name}: ${s.oneLiner}` },
    );
  }

  // 4. A project that resembles what the startup does
  const startupVec = vec(tokens(`${s.oneLiner} ${s.sectors.join(" ")} ${s.why}`), idf);
  let best = { sim: 0, title: "" };
  for (const p of profile.projects) {
    const sim = cosine(vec(tokens(`${p.title} ${p.title} ${p.summary}`), idf), startupVec);
    if (sim > best.sim) best = { sim, title: p.title };
  }
  if (best.sim > 0.08) {
    const w = Math.round(Math.min(1, best.sim / 0.3) * WEIGHTS.projectMax);
    if (w >= 4) reasons.push({ kind: "project", weight: w, text: `Your "${best.title}" is close to their work`, userFact: `You built ${best.title}`, theirFact: `${s.name}: ${s.oneLiner}` });
  }

  // 5. Stack overlap
  const exact: string[] = [];
  const related: string[] = [];
  for (const st of s.stack) {
    const h = hasSkill(profile.skills, st);
    if (h === "exact") exact.push(st);
    else if (h === "related") related.push(st);
  }
  const stackW = Math.min(WEIGHTS.stackMax, exact.length * WEIGHTS.stackPer + related.length * (WEIGHTS.stackPer / 2));
  if (stackW > 0) {
    const list = [...exact, ...related].slice(0, 3).join(", ");
    reasons.push({ kind: "stack", weight: stackW, text: `Stack overlap: ${list}`, userFact: `You work with ${[...exact, ...related].join(", ")}`, theirFact: `${s.name}'s stack includes ${s.stack.join(", ")}` });
  }

  // 6. Sector interest
  const sectorHits = s.sectors.filter((sec) => profile.interests.some((i) => i.toLowerCase() === sec.toLowerCase()));
  if (sectorHits.length) {
    reasons.push({ kind: "sector", weight: Math.min(WEIGHTS.sectorMax, sectorHits.length * WEIGHTS.sectorPer), text: `Into ${sectorHits.slice(0, 2).join(" & ")}`, userFact: `You're interested in ${sectorHits.join(", ")}`, theirFact: `${s.name} works in ${s.sectors.join(", ")}` });
  }

  // 7. They hire for the role the user wants
  const role = roleMatches(profile.targetRoles, s.hiringFor);
  if (role) reasons.push({ kind: "role", weight: WEIGHTS.role, text: `Hires ${role}s`, userFact: `You want a ${profile.targetRoles[0] ?? role} role`, theirFact: `${s.name} hires for ${s.hiringFor.join(", ")}` });

  // 8. Location
  const cities = [...profile.preferredCities, profile.location].filter(Boolean);
  for (const c of cities) {
    if (/remote/i.test(c)) continue;
    const m = sameCity(c, s.city);
    if (m) {
      reasons.push({ kind: "city", weight: m === "same" ? WEIGHTS.city : WEIGHTS.cityCluster, text: m === "same" ? `Based in ${s.city}` : `${s.city} is near ${canonCity(c)}`, userFact: `You're based in / prefer ${canonCity(c)}`, theirFact: `${s.name} is in ${s.city}` });
      break;
    }
  }

  // 9. Stage preference
  if (profile.preferredStages.some((p) => s.stage.toLowerCase().includes(p.toLowerCase()) || (p === "Early" && /seed|series a/i.test(s.stage)) || (p === "Growth" && /series [b-d]/i.test(s.stage)) || (p === "Late" && /series [e-h]|late|listed|bootstrapped/i.test(s.stage)))) {
    reasons.push({ kind: "stage", weight: WEIGHTS.stage, text: `${s.stage} stage`, userFact: `You prefer ${profile.preferredStages.join("/")} startups`, theirFact: `${s.name} is ${s.stage}` });
  }

  // 10. Founder accessibility: CTOs for engineering asks; CEOs at small teams
  const engAsk = profile.targetRoles.some((r) => /engineer|developer|sde/i.test(r)) || profile.targetRoles.length === 0;
  if (engAsk && /cto/i.test(person.role)) reasons.push({ kind: "access", weight: WEIGHTS.access, text: "Runs engineering", theirFact: `${person.name} is ${person.role}` });
  else if (s.curation.access >= 4 && /ceo|founder/i.test(person.role)) reasons.push({ kind: "access", weight: WEIGHTS.access, text: "Small team, reachable founder", theirFact: `${s.name} has ${s.teamSize} people` });

  // 11. Baseline quality of the company (my curation score)
  const q = curationScore(s);
  const qualityW = Math.round((q / 100) * WEIGHTS.qualityMax);

  const raw = reasons.reduce((a, r) => a + r.weight, 0) + qualityW;
  // squash to 0-100: ~70 raw points is an excellent match
  const score = Math.round(100 * (1 - Math.exp(-raw / 45)));
  reasons.sort((a, b) => b.weight - a.weight);
  return { person, score, reasons };
}

export function rankPeople(profile: Profile, people: Person[], startups: Startup[]): Match[] {
  const idf = buildIdf(startups);
  return people
    .map((p) => scorePerson(profile, p, idf))
    .sort((a, b) => b.score - a.score || a.person.startup.name.localeCompare(b.person.startup.name));
}
