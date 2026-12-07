/**
 * Name handling + email pattern templates. Shared by the server-side email
 * finder and the client (which re-derives an address from a stored pattern so we
 * never commit raw founder addresses to the repo).
 */

export interface NameParts {
  first: string;
  last: string;
  /** first letter of first name */
  f: string;
  /** first letter of last name */
  l: string;
}

function clean(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]/g, "");
}

/**
 * Indian names often carry an initial or a short family/village token
 * (e.g. "Rishikesh SR", "Nishchay AG", "Thiyagarajan T"). Those trailing
 * all-caps tokens are initials, not a surname, so we treat the person as
 * first-name-only for patterns that need a last name.
 */
export function splitName(full: string): NameParts {
  const tokens = full.trim().split(/\s+/).filter(Boolean);
  const meaningful = tokens.filter((t, i) => !(i > 0 && /^[A-Z]{1,3}$/.test(t)));
  const first = clean(meaningful[0] ?? "");
  const last = meaningful.length > 1 ? clean(meaningful[meaningful.length - 1]) : "";
  return { first, last, f: first.slice(0, 1), l: last.slice(0, 1) };
}

/** Ordered by how common each format is for founders at Indian startups. */
export const PATTERNS = [
  "{first}",
  "{first}.{last}",
  "{first}{last}",
  "{f}{last}",
  "{first}{l}",
  "{f}.{last}",
  "{first}_{last}",
  "{last}",
  "{last}.{first}",
  "{first}.{l}",
] as const;

/** Prior probability of each pattern (used when SMTP can't confirm). */
export const PATTERN_PRIOR: Record<string, number> = {
  "{first}": 0.42,
  "{first}.{last}": 0.2,
  "{first}{last}": 0.1,
  "{f}{last}": 0.08,
  "{first}{l}": 0.05,
  "{f}.{last}": 0.04,
  "{first}_{last}": 0.03,
  "{last}": 0.03,
  "{last}.{first}": 0.02,
  "{first}.{l}": 0.03,
};

export function applyPattern(pattern: string, name: string, domain: string): string | null {
  const p = splitName(name);
  if (pattern.includes("{last}") || pattern.includes("{l}")) {
    if (!p.last) return null;
  }
  if (!p.first) return null;
  const local = pattern
    .replace("{first}", p.first)
    .replace("{last}", p.last)
    .replace("{f}", p.f)
    .replace("{l}", p.l);
  return `${local}@${domain}`;
}

export function candidates(name: string, domain: string): { email: string; pattern: string }[] {
  const seen = new Set<string>();
  const out: { email: string; pattern: string }[] = [];
  for (const pattern of PATTERNS) {
    const email = applyPattern(pattern, name, domain);
    if (email && !seen.has(email)) {
      seen.add(email);
      out.push({ email, pattern });
    }
  }
  return out;
}

/** Given a known person's address, infer which pattern the domain uses. */
export function inferPattern(email: string, name: string): string | null {
  const [local, domain] = email.toLowerCase().split("@");
  if (!domain) return null;
  for (const c of candidates(name, domain)) if (c.email.split("@")[0] === local) return c.pattern;
  return null;
}

export function firstName(full: string): string {
  const t = full.trim().split(/\s+/)[0] ?? full;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
