import {
  CITIES,
  INSTITUTIONS,
  INTEREST_KEYWORDS,
  KNOWN_COMPANIES,
  PRODUCT_ALIASES,
  SKILLS,
  canonCity,
} from "./dictionaries";
import type { Profile, Project } from "./types";

/**
 * Rule-based CV -> Profile extractor.
 *
 * Why rules and not an LLM: the brief asks for no API keys and frugality, and a
 * CV is semi-structured text with predictable headings. Rules are instant, free,
 * deterministic and never invent a fact. The user reviews and edits every field
 * afterwards, which covers the long tail rules miss.
 */

const SECTION_ALIASES: Record<string, string[]> = {
  summary: ["summary", "objective", "about", "about me", "profile", "professional summary"],
  education: ["education", "academics", "academic background", "qualifications"],
  experience: ["experience", "work experience", "professional experience", "employment", "internships", "work history"],
  skills: ["skills", "technical skills", "tech stack", "technologies", "core skills", "tools"],
  projects: ["projects", "personal projects", "key projects", "academic projects"],
  achievements: ["achievements", "awards", "honors", "honours", "achievements & extracurriculars", "extracurriculars", "accomplishments", "leadership"],
  certifications: ["certifications", "certificates", "courses"],
  interests: ["interests", "hobbies"],
};

export type Sections = Record<string, string[]>;

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normaliseText(raw: string): string {
  return raw
    .replace(/\r/g, "")
    .replace(/[•●▪‣⁃◦]/g, "•")
    .replace(/[–—]/g, "–")
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .reduce<string[]>((acc, line) => {
      // Re-join lines that PDF extraction wrapped: a line starting with a
      // lowercase letter or "[" continues the previous line.
      const prev = acc[acc.length - 1];
      if (prev && line && /^[a-z([]/.test(line) && !headingKey(prev) && (prev.startsWith("•") || prev.length > 50) && !/@|\|/.test(line.slice(0, 40))) acc[acc.length - 1] = `${prev} ${line}`;
      else acc.push(line);
      return acc;
    }, [])
    .join("\n");
}

function headingKey(line: string): string | null {
  const clean = line.replace(/[:|]/g, "").trim().toLowerCase();
  if (!clean || clean.length > 40) return null;
  for (const [key, aliases] of Object.entries(SECTION_ALIASES)) {
    if (aliases.includes(clean)) return key;
  }
  return null;
}

export function splitSections(text: string): Sections {
  const sections: Sections = { header: [] };
  let current = "header";
  for (const line of text.split("\n")) {
    if (!line) continue;
    const key = headingKey(line);
    if (key) {
      current = key;
      sections[current] = sections[current] ?? [];
      continue;
    }
    (sections[current] = sections[current] ?? []).push(line);
  }
  return sections;
}

export function findSkills(text: string): string[] {
  const lower = " " + text.toLowerCase() + " ";
  const found = new Set<string>();
  for (const [canon, aliases] of Object.entries(SKILLS)) {
    if (canon === "C" || canon === "Go") continue; // handled below (too ambiguous)
    for (const a of aliases) {
      const re = new RegExp(`(^|[^a-z0-9+#])${a}(?=$|[^a-z0-9+#])`, "i");
      if (re.test(lower)) {
        found.add(canon);
        break;
      }
    }
  }
  // "C" and "Go" only count inside comma/pipe separated lists, e.g. "Python, C, Go"
  if (/(^|[,:|/]\s*)c(\s*[,|/]|\s*$)/im.test(text)) found.add("C");
  if (/golang|(^|[,:|/]\s*)go(\s*[,|/]|\s*$)/im.test(text)) found.add("Go");
  return [...found];
}

export function findInstitutions(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const [canon, aliases] of Object.entries(INSTITUTIONS)) {
    if (aliases.some((a) => new RegExp(`(^|[^a-z])${escapeRe(a)}(?=$|[^a-z])`, "i").test(lower))) found.push(canon);
  }
  return found;
}

function findEducation(sections: Sections, full: string): string[] {
  const edu = new Set(findInstitutions((sections.education ?? []).join("\n") || full));
  // Unknown institutions: lines in the education section that look like a school name.
  for (const line of sections.education ?? []) {
    if (/(university|institute|college|iit|nit|iiit|bits)/i.test(line) && !/school/i.test(line)) {
      const name = line
        .replace(/•/g, "")
        .split(/\s[–-]\s|\||,\s*(?=[A-Z][a-z]+\s*$)|\s{2,}|(?=\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})|(?=\b(19|20)\d{2}\b)/)[0]
        .trim();
      const already = [...edu].some((e) => findInstitutions(name).includes(e));
      if (name && name.length < 90 && !already) edu.add(name.replace(/,\s*$/, ""));
    }
  }
  return [...edu];
}

function findCompanies(sections: Sections, full: string, startupNames: string[]): string[] {
  const out = new Set<string>();
  const exp = (sections.experience ?? []).join("\n");
  const scope = exp || full;
  for (const c of [...KNOWN_COMPANIES, ...startupNames]) {
    if (new RegExp(`(^|[^A-Za-z])${escapeRe(c)}(?=$|[^A-Za-z])`).test(scope)) out.add(c);
  }
  // Experience lines like "Acme Corp | Software Developer   Apr 2026 – Present"
  for (const line of sections.experience ?? []) {
    if (line.startsWith("•")) continue;
    const m = line.match(/^([A-Z0-9][\w&.'’³² -]{1,60}?)\s*(\||–|-|,| at )\s*(.+)$/);
    const hasDate = /(19|20)\d{2}|present/i.test(line);
    if (m && hasDate) {
      const name = m[1].replace(/\s+/g, " ").trim();
      if (name.length > 1 && !/intern|engineer|developer|manager|analyst|contributor|freelanc|volunteer|lead|member|founder/i.test(name)) out.add(name);
    }
  }
  return [...out];
}

function findProjects(sections: Sections): Project[] {
  const lines = sections.projects ?? [];
  const projects: Project[] = [];
  let cur: Project | null = null;
  for (const line of lines) {
    if (line.startsWith("•")) {
      if (cur) cur.summary += (cur.summary ? " " : "") + line.replace(/^•\s*/, "");
      continue;
    }
    // A title line: strip trailing links / "| Team Project"
    const title = line
      .split(/\s+(?:github\.com|gitlab\.com|https?:\/\/)\S*/i)[0]
      .split("|")[0]
      .replace(/\s[–-]\s.*$/, (m) => (m.length < 50 ? m : ""))
      .trim();
    if (title.length < 3) continue;
    if (cur && !cur.summary && title.length < 60) {
      // continuation of a wrapped title
      cur.title = `${cur.title} ${title}`.trim();
      continue;
    }
    cur = { title, summary: "" };
    projects.push(cur);
  }
  return projects
    .map((p) => ({ title: p.title.slice(0, 80), summary: p.summary.slice(0, 400) }))
    .filter((p) => p.title && p.summary)
    .slice(0, 6);
}

function findAchievements(sections: Sections): string[] {
  const src = sections.achievements ?? [];
  const out: string[] = [];
  for (const line of src) {
    const l = line.replace(/^•\s*/, "").replace(/\[.*?\]/g, "").trim();
    if (!l) continue;
    if (line.startsWith("•") || out.length === 0) out.push(l);
    else out[out.length - 1] += " " + l;
  }
  return out.map((a) => a.slice(0, 220)).slice(0, 6);
}

export function findInterests(text: string): string[] {
  const lower = text.toLowerCase();
  const scores: [string, number][] = [];
  for (const [tag, kws] of Object.entries(INTEREST_KEYWORDS)) {
    let n = 0;
    for (const k of kws) {
      const m = lower.match(new RegExp(`(^|[^a-z])${escapeRe(k)}(?=$|[^a-z])`, "g"));
      if (m) n += m.length;
    }
    if (n > 0) scores.push([tag, n]);
  }
  return scores.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t);
}

export function findToolsUsed(text: string, startupNameById: Record<string, string>): string[] {
  const lower = text.toLowerCase();
  const out: string[] = [];
  for (const [id, aliases] of Object.entries(PRODUCT_ALIASES)) {
    if (aliases.some((a) => new RegExp(`(^|[^a-z])${escapeRe(a)}(?=$|[^a-z])`).test(lower))) {
      out.push(startupNameById[id] ?? id);
    }
  }
  return out;
}

function findName(header: string[]): string {
  for (const line of header.slice(0, 4)) {
    const l = line.replace(/[|•].*$/, "").trim();
    if (/@|\d{4}|http|linkedin|github/i.test(l)) continue;
    const words = l.split(/\s+/);
    if (words.length >= 1 && words.length <= 5 && words.every((w) => /^[A-Za-z][A-Za-z.'-]*$/.test(w))) {
      return words.map((w) => (w === w.toUpperCase() && w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w)).join(" ");
    }
  }
  return "";
}

function findHeadline(sections: Sections): string {
  const s = (sections.summary ?? []).join(" ").trim();
  if (!s) return "";
  const first = s.split(/(?<=\.)\s/)[0];
  return first.slice(0, 200);
}

function findLocation(text: string): string {
  // The earliest city mentioned near the top (contact line, then current college/job) wins.
  const top = text.split("\n").slice(0, 25).join(" ");
  let best: { i: number; c: string } | null = null;
  for (const c of CITIES) {
    const m = new RegExp(`\\b${escapeRe(c)}\\b`, "i").exec(top);
    if (m && (!best || m.index < best.i)) best = { i: m.index, c };
  }
  return best ? canonCity(best.c) : "";
}

function defaultPitch(p: Profile): string {
  const school = p.education[0];
  const fullStack = ["React", "Node.js", "Next.js", "Express.js"].filter((s) => p.skills.includes(s)).length >= 2;
  const ai = p.skills.some((s) => ["LLMs", "RAG", "LangGraph", "AI agents"].includes(s));
  const builds = [fullStack ? "full-stack" : "", ai ? "AI" : ""].filter(Boolean).join(" and ");
  if (!school && !builds) return "";
  return `${school ? `a student at ${school}` : "a developer"}${builds ? ` who builds ${builds} products` : ""}`;
}

export function emptyProfile(): Profile {
  return {
    name: "", email: "", phone: "", links: [], headline: "", education: [], companies: [], skills: [],
    interests: [], projects: [], achievements: [], toolsUsed: [], location: "", targetRoles: [],
    preferredCities: [], preferredStages: [], lookingFor: "Internship", pitch: "",
  };
}

export interface ExtractOptions {
  startupNames?: string[];
  startupNameById?: Record<string, string>;
}

export function extractProfile(raw: string, opts: ExtractOptions = {}): Profile {
  const text = normaliseText(raw);
  const sections = splitSections(text);
  const email = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0] ?? "";
  const phone = text.match(/(\+?\d{1,3}[\s-]?)?\d{10}\b|\+\d{1,3}[\s-]\d{3,5}[\s-]?\d{3,5}[\s-]?\d{0,5}/)?.[0]?.trim() ?? "";
  const links = [...new Set((text.match(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in|github\.com)\/[A-Za-z0-9_-]+/gi) ?? []).map((l) => l.replace(/^https?:\/\/(www\.)?/, "")))];

  const education = findEducation(sections, text);
  const skillsText = [(sections.skills ?? []).join("\n"), (sections.projects ?? []).join("\n"), (sections.experience ?? []).join("\n"), (sections.summary ?? []).join("\n")].join("\n");
  const skills = findSkills(skillsText || text);
  const projects = findProjects(sections);

  const profile: Profile = {
    ...emptyProfile(),
    name: findName(sections.header ?? []),
    email,
    phone,
    links,
    headline: findHeadline(sections),
    education,
    companies: findCompanies(sections, text, opts.startupNames ?? []),
    skills,
    interests: findInterests(text),
    projects,
    achievements: findAchievements(sections),
    toolsUsed: findToolsUsed(text, opts.startupNameById ?? {}),
    location: findLocation(text),
  };
  profile.pitch = defaultPitch(profile);
  return profile;
}
