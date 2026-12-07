import { promises as dns } from "node:dns";
import net from "node:net";
import { PATTERN_PRIOR, candidates, inferPattern, splitName } from "../names";
import type { EmailFinding, EmailStatus } from "../types";

/**
 * Founder email finder + verifier. Zero paid APIs:
 *
 *  1. MX lookup (DNS)               -> does the domain receive mail, and who hosts it?
 *  2. Public pattern evidence       -> emails published on the company's own site,
 *                                      security.txt, or a founder's public GitHub commits
 *  3. Candidate permutations        -> first@, first.last@, flast@ ... ordered by prior
 *  4. SMTP RCPT TO handshake        -> ask the receiving server whether the mailbox
 *                                      exists, WITHOUT sending a message (we QUIT
 *                                      before DATA)
 *  5. Catch-all detection           -> probe a random address; if it is also
 *                                      accepted, SMTP can't distinguish, so we fall
 *                                      back to evidence + pattern priors
 */

export interface Probe {
  email: string;
  pattern: string;
  code: number | null;
  verdict: "accepted" | "rejected" | "blocked" | "unknown";
}

export interface FinderResult extends EmailFinding {
  email: string | null;
  probes: Probe[];
  mxHost: string | null;
}

const HELO = process.env.VERIFY_HELO_DOMAIN || "mail-verify.local";
const FROM = process.env.VERIFY_MAIL_FROM || ""; // empty = null sender "<>"

export function providerFromMx(host: string): string {
  const h = host.toLowerCase();
  if (h.includes("google.com") || h.includes("googlemail")) return "Google Workspace";
  if (h.includes("outlook.com") || h.includes("protection.outlook")) return "Microsoft 365";
  if (h.includes("zoho")) return "Zoho Mail";
  if (h.includes("pphosted") || h.includes("proofpoint")) return "Proofpoint";
  if (h.includes("mimecast")) return "Mimecast";
  if (h.includes("fortimail")) return "FortiMail";
  if (h.includes("amazonaws") || h.includes("awsapps")) return "Amazon WorkMail/SES";
  return host;
}

export async function lookupMx(domain: string): Promise<{ host: string; provider: string } | null> {
  try {
    const mx = await dns.resolveMx(domain);
    if (!mx.length) return null;
    const best = mx.sort((a, b) => a.priority - b.priority)[0];
    return { host: best.exchange, provider: providerFromMx(best.exchange) };
  } catch {
    return null;
  }
}

/** One SMTP session: EHLO, MAIL FROM, then RCPT TO for each address, then QUIT. */
export interface Reply {
  code: number;
  text: string;
}

export function smtpProbe(host: string, emails: string[], timeoutMs = 12000): Promise<Record<string, Reply | null>> {
  return new Promise((resolve) => {
    const result: Record<string, Reply | null> = Object.fromEntries(emails.map((e) => [e, null]));
    const socket = net.connect(25, host);
    let buf = "";
    let step = 0; // 0 banner, 1 ehlo, 2 mail, 3.. rcpt
    let rcptIndex = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try {
        socket.write("QUIT\r\n");
      } catch {}
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeoutMs, finish);
    socket.on("error", finish);
    socket.on("close", finish);
    socket.on("data", (d) => {
      buf += d.toString();
      // wait for a complete (final) reply line: "250 ..." not "250-..."
      const lines = buf.split("\r\n").filter(Boolean);
      const last = lines[lines.length - 1];
      if (!last || !/^\d{3} /.test(last) || !buf.endsWith("\r\n")) return;
      const code = parseInt(last.slice(0, 3), 10);
      const text = lines.join(" ").slice(0, 300);
      buf = "";
      if (step === 0) {
        if (code !== 220) return finish();
        step = 1;
        socket.write(`EHLO ${HELO}\r\n`);
      } else if (step === 1) {
        if (code !== 250) return finish();
        step = 2;
        socket.write(`MAIL FROM:<${FROM}>\r\n`);
      } else if (step === 2) {
        if (code !== 250) return finish();
        step = 3;
        socket.write(`RCPT TO:<${emails[rcptIndex]}>\r\n`);
      } else {
        result[emails[rcptIndex]] = { code, text };
        rcptIndex++;
        if (rcptIndex >= emails.length) return finish();
        socket.write(`RCPT TO:<${emails[rcptIndex]}>\r\n`);
      }
    });
  });
}

/**
 * Classify an RCPT reply. A 5xx is only a "mailbox doesn't exist" signal when the
 * enhanced status / text says so (5.1.x, "does not exist", "user unknown").
 * 5.7.x / "blocked" / "Spamhaus" means the server refused to talk to *us*
 * (IP reputation / policy), which says nothing about the mailbox.
 */
export function verdict(r: Reply | null | undefined): Probe["verdict"] {
  if (!r) return "unknown";
  if (r.code >= 250 && r.code < 260) return "accepted";
  const t = r.text.toLowerCase();
  if (/5\.7\.\d|spamhaus|blocklist|blacklist|banned|client host|reputation|blocked/.test(t)) return "blocked";
  // 5.4.1 "Recipient address rejected: Access denied" is how Microsoft 365
  // (directory-based edge blocking) says the mailbox doesn't exist.
  if (r.code >= 550 && r.code <= 553 && /5\.1\.\d|5\.4\.1|recipient address rejected|does not exist|doesn't exist|no such|unknown|not found|invalid (recipient|mailbox|address)|user not|unrouteable|recipientnotfound/.test(t)) return "rejected";
  if (/policy|denied|not permitted|relay/.test(t)) return "blocked";
  if (r.code >= 550 && r.code <= 553 && !/\d\.\d\.\d/.test(t)) return "rejected"; // bare 550 with no enhanced code
  return "unknown"; // 4xx greylisting, 452 too many recipients, etc.
}

const ROLE = /^(info|hello|hi|contact|support|help|careers|jobs|hr|press|media|security|privacy|legal|sales|team|admin|billing|partners|grievance|compliance|abuse|noreply|no-reply)$/i;

function robotsAllows(robots: string, path: string): boolean {
  // minimal robots.txt check for User-agent: * groups
  let applies = false;
  for (const raw of robots.split("\n")) {
    const line = raw.split("#")[0].trim();
    const [k, ...rest] = line.split(":");
    const v = rest.join(":").trim();
    if (/^user-agent$/i.test(k)) applies = v === "*";
    else if (applies && /^disallow$/i.test(k) && v && path.startsWith(v)) return false;
  }
  return true;
}

async function fetchText(url: string, ms = 7000): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "WarmstartResearchBot/0.1 (+student assignment; respects robots.txt)" }, redirect: "follow" });
    if (!r.ok) return "";
    const ct = r.headers.get("content-type") ?? "";
    if (!/text|json|xml/.test(ct)) return "";
    return (await r.text()).slice(0, 600_000);
  } catch {
    return "";
  } finally {
    clearTimeout(t);
  }
}

/** Emails published on the company's own website / security.txt (robots.txt respected). */
const siteCache = new Map<string, Promise<{ email: string; url: string }[]>>();

export function sitePublishedEmails(domain: string): Promise<{ email: string; url: string }[]> {
  if (!siteCache.has(domain)) siteCache.set(domain, crawlSite(domain));
  return siteCache.get(domain)!;
}

async function crawlSite(domain: string): Promise<{ email: string; url: string }[]> {
  const base = `https://${domain}`;
  const robots = await fetchText(`${base}/robots.txt`, 5000);
  const paths = ["/", "/about", "/about-us", "/contact", "/contact-us", "/team", "/.well-known/security.txt"];
  const found = new Map<string, string>();
  const re = new RegExp(`[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\\.)*${domain.replace(/\./g, "\\.")}`, "gi");
  await Promise.all(
    paths.map(async (path) => {
      if (robots && !robotsAllows(robots, path)) return;
      const html = await fetchText(base + path);
      for (const m of html.match(re) ?? []) {
        const e = m.toLowerCase();
        if (!found.has(e)) found.set(e, base + path);
      }
    }),
  );
  return [...found].map(([email, url]) => ({ email, url }));
}

/**
 * Public GitHub commit emails. Founders who code often commit with their work
 * address. Only addresses at the company's own domain are kept (we never
 * collect personal addresses). Unauthenticated API: 60 req/hour, so this is
 * used sparingly in the batch job.
 */
export async function githubCommitEmails(fullName: string, domain: string): Promise<{ email: string; url: string }[]> {
  const headers: Record<string, string> = { "User-Agent": "warmstart-assignment", Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const out: { email: string; url: string }[] = [];
  try {
    const q = encodeURIComponent(`${fullName} in:name`);
    const users = await fetch(`https://api.github.com/search/users?q=${q}&per_page=3`, { headers }).then((r) => (r.ok ? r.json() : { items: [] }));
    for (const u of (users.items ?? []).slice(0, 3)) {
      const events = await fetch(`https://api.github.com/users/${u.login}/events/public?per_page=100`, { headers }).then((r) => (r.ok ? r.json() : []));
      for (const ev of Array.isArray(events) ? events : []) {
        for (const c of ev?.payload?.commits ?? []) {
          const e = String(c?.author?.email ?? "").toLowerCase();
          if (e.endsWith(`@${domain}`)) out.push({ email: e, url: `https://github.com/${u.login}` });
        }
      }
    }
  } catch {}
  return out;
}

export interface FindOptions {
  smtp?: boolean;
  site?: boolean;
  github?: boolean;
  /** other domains the company uses for staff mail (e.g. zoho.com -> zohocorp.com) */
  altDomains?: string[];
  /** extra known (name, email) pairs at the same domain, used to learn the pattern */
  knownColleagues?: { name: string; email: string }[];
}

export async function findEmail(personId: string, name: string, domain: string, opts: FindOptions = {}): Promise<FinderResult> {
  const r = await findEmailOnDomain(personId, name, domain, opts);
  // If every pattern was rejected on the main domain, try the company's other mail domains.
  for (const alt of opts.altDomains ?? []) {
    if (r.status !== "invalid") break;
    const next = await findEmailOnDomain(personId, name, alt, { ...opts, altDomains: [] });
    next.evidence.unshift(`All patterns rejected on ${domain}; tried alternate company domain ${alt}.`);
    if (next.status !== "invalid") return next;
  }
  return r;
}

async function findEmailOnDomain(personId: string, name: string, domain: string, opts: FindOptions = {}): Promise<FinderResult> {
  const { smtp = true, site = true, github = false } = opts;
  const evidence: string[] = [];
  const base: FinderResult = {
    personId, domain, pattern: null, status: "unverifiable", confidence: 0, mxProvider: null, catchAll: null,
    evidence, checkedAt: new Date().toISOString(), email: null, probes: [], mxHost: null,
  };

  const mx = await lookupMx(domain);
  if (!mx) {
    evidence.push(`No MX record for ${domain}: the domain does not receive email.`);
    return { ...base, status: "invalid" };
  }
  base.mxProvider = mx.provider;
  base.mxHost = mx.host;
  evidence.push(`MX: ${mx.host} (${mx.provider})`);

  const cands = candidates(name, domain);
  const parts = splitName(name);
  const priors: Record<string, number> = { ...PATTERN_PRIOR };

  // --- public evidence about the domain's pattern -----------------------
  const published: { email: string; url: string }[] = [];
  if (site) published.push(...(await sitePublishedEmails(domain)));
  if (github) published.push(...(await githubCommitEmails(name, domain)));
  for (const k of opts.knownColleagues ?? []) published.push({ email: k.email, url: "known colleague" });

  for (const { email, url } of published) {
    const local = email.split("@")[0];
    const direct = cands.find((c) => c.email === email);
    if (direct) {
      evidence.push(`Found ${direct.pattern} address published at ${url}`);
      priors[direct.pattern] = (priors[direct.pattern] ?? 0) + 3; // direct hit is very strong
      continue;
    }
    if (ROLE.test(local)) continue;
    // Learn the pattern from colleagues: does the local part look like a name pattern?
    const colleague = opts.knownColleagues?.find((k) => k.email === email);
    const pat = colleague ? inferPattern(email, colleague.name) : /^[a-z]+\.[a-z]+$/.test(local) ? "{first}.{last}" : null;
    if (pat) {
      evidence.push(`Pattern hint: ${email} (${url}) suggests ${pat}`);
      priors[pat] = (priors[pat] ?? 0) + 0.6;
    }
  }

  if (!smtp) {
    const best = [...cands].sort((a, b) => (priors[b.pattern] ?? 0) - (priors[a.pattern] ?? 0))[0];
    const conf = Math.min(0.85, (priors[best.pattern] ?? 0.1) + 0.15);
    return { ...base, pattern: best.pattern, email: best.email, status: "likely", confidence: round(conf) };
  }

  // --- SMTP verification -------------------------------------------------
  const random = `${parts.first || "x"}${Math.random().toString(36).slice(2, 10)}zz@${domain}`;
  const toProbe = [random, ...cands.slice(0, 7).map((c) => c.email)];
  const codes = await smtpProbe(mx.host, toProbe);
  const randomVerdict = verdict(codes[random]);
  base.probes = cands.slice(0, 7).map((c) => ({ ...c, code: codes[c.email]?.code ?? null, verdict: verdict(codes[c.email]) }));
  const byPrior = () => [...cands].sort((a, b) => (priors[b.pattern] ?? 0) - (priors[a.pattern] ?? 0))[0];

  if (Object.values(codes).every((c) => c === null)) {
    evidence.push("SMTP server did not answer (port 25 blocked or rate-limited). Falling back to pattern evidence.");
    const best = byPrior();
    return { ...base, pattern: best.pattern, email: best.email, status: "likely", confidence: round(Math.min(0.7, priors[best.pattern] ?? 0.1)) };
  }

  const blocked = [codes[random], ...cands.slice(0, 7).map((c) => codes[c.email])].find((r) => verdict(r) === "blocked");
  if (blocked && randomVerdict !== "rejected") {
    evidence.push(`${mx.provider} refused to verify from this network (${blocked.code}: "${blocked.text.replace(/\[?\d{1,3}(\.\d{1,3}){3}\]?/g, "[our IP]").replace(/https?:\S+/g, "").replace(/\s+/g, " ").slice(0, 90)}…"). That's an IP-reputation block, not an answer about the mailbox. Re-run from a server with a clean static IP, or use a verification API.`);
    const best = byPrior();
    return { ...base, pattern: best.pattern, email: best.email, status: "likely", confidence: round(Math.min(0.6, (priors[best.pattern] ?? 0.1) + 0.1)) };
  }

  if (randomVerdict === "accepted") {
    base.catchAll = true;
    evidence.push(`Catch-all domain: the server also accepted a random address (${random.split("@")[0].slice(0, 6)}…@${domain}), so SMTP cannot confirm a specific mailbox.`);
    const best = [...cands].sort((a, b) => (priors[b.pattern] ?? 0) - (priors[a.pattern] ?? 0))[0];
    const conf = Math.min(0.8, (priors[best.pattern] ?? 0.1) + 0.2);
    return { ...base, pattern: best.pattern, email: best.email, status: "likely", confidence: round(conf) };
  }

  base.catchAll = randomVerdict === "rejected" ? false : null;
  if (randomVerdict === "rejected") evidence.push("Server rejects unknown mailboxes (not catch-all), so an accepted RCPT is a real signal.");

  const accepted = base.probes.filter((p) => p.verdict === "accepted");
  if (accepted.length && base.catchAll === false) {
    // prefer the accepted address with the highest prior (several aliases can exist)
    const best = accepted.sort((a, b) => (priors[b.pattern] ?? 0) - (priors[a.pattern] ?? 0))[0];
    evidence.push(`SMTP accepted ${best.pattern} (code ${best.code}); ${base.probes.filter((p) => p.verdict === "rejected").length} other patterns rejected.`);
    if (accepted.length > 1) evidence.push(`Also accepted: ${accepted.filter((a) => a !== best).map((a) => a.pattern).join(", ")} (aliases).`);
    return { ...base, pattern: best.pattern, email: best.email, status: "verified", confidence: accepted.length > 1 ? 0.9 : 0.95 };
  }

  // Side-channel: some servers (e.g. Zoho) answer "does not exist" (5.1.1) for unknown
  // mailboxes but a *policy* rejection (5.7.1) for real ones they protect. If the
  // random address got 5.1.1 and a candidate got a policy block, that mailbox exists.
  const policyHits = base.probes.filter((p) => p.verdict === "blocked");
  if (base.catchAll === false && policyHits.length && base.probes.some((p) => p.verdict === "rejected")) {
    const best = policyHits.sort((a, b) => (priors[b.pattern] ?? 0) - (priors[a.pattern] ?? 0))[0];
    evidence.push(`Unknown mailboxes get "does not exist" (5.1.1), but ${policyHits.map((p) => p.pattern).join(", ")} got a policy rejection instead, which means the mailbox exists and is protected. Picked ${best.pattern} by pattern prior.`);
    return { ...base, pattern: best.pattern, email: best.email, status: policyHits.length === 1 ? "verified" : "likely", confidence: policyHits.length === 1 ? 0.85 : round(Math.min(0.8, (priors[best.pattern] ?? 0.1) + 0.3)) };
  }

  if (base.probes.length && base.probes.every((p) => p.verdict === "rejected")) {
    evidence.push("All common patterns were rejected. The founder may use a different domain or an uncommon format.");
    return { ...base, status: "invalid" as EmailStatus, confidence: 0 };
  }

  evidence.push("Server gave inconclusive answers (greylisting / temporary codes).");
  const best = [...cands].sort((a, b) => (priors[b.pattern] ?? 0) - (priors[a.pattern] ?? 0))[0];
  return { ...base, pattern: best.pattern, email: best.email, status: "likely", confidence: round(Math.min(0.6, priors[best.pattern] ?? 0.1)) };
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}
