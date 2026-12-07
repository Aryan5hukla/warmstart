/**
 * Batch founder-email discovery + verification over the real startup database.
 *   npx tsx scripts/find-emails.ts            # all founders
 *   npx tsx scripts/find-emails.ts sarvam     # only startups whose id matches
 *
 * Writes:
 *   src/data/email-findings.json        (committed: pattern + status + evidence, no raw addresses)
 *   private/email-findings.full.json    (gitignored: includes the addresses and SMTP codes)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PEOPLE } from "@/lib/data";
import { findEmail, type FinderResult } from "@/lib/server/emailFinder";

const filter = process.argv[2];
const people = PEOPLE.filter((p) => !filter || p.startup.id.includes(filter));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const full: FinderResult[] = [];
  let ghBudget = 12;
  for (const [i, p] of people.entries()) {
    const github = /cto/i.test(p.role) && ghBudget-- > 0;
    const t0 = Date.now();
    const r = await findEmail(p.id, p.name, p.startup.domain, { smtp: true, site: true, github, altDomains: p.startup.altDomains });
    // A first-name-only mailbox at a large company could belong to a namesake.
    if (r.pattern === "{first}" && /500|1000/.test(p.startup.teamSize) && r.confidence > 0.75) {
      r.confidence = 0.75;
      r.evidence.push(`Team of ${p.startup.teamSize}: a first-name-only mailbox could belong to a namesake, so confidence is capped.`);
    }
    full.push(r);
    console.log(`[${i + 1}/${people.length}] ${p.name.padEnd(28)} ${p.startup.domain.padEnd(18)} ${r.status.padEnd(12)} ${(r.pattern ?? "-").padEnd(16)} conf=${r.confidence} ${r.mxProvider ?? ""} catchAll=${r.catchAll} (${Date.now() - t0}ms)`);
    await sleep(1200); // be gentle with receiving servers
  }
  const publicResults = full.map(({ email: _e, probes, mxHost: _m, ...rest }) => ({
    ...rest,
    // Never commit our own IP address (it appears in some SMTP rejection texts).
    evidence: rest.evidence.map((e) => e.replace(/\[?\d{1,3}(?:\.\d{1,3}){3}\]?/g, "[our IP]")),
    probes: probes.map((p) => ({ pattern: p.pattern, code: p.code, verdict: p.verdict })),
  }));
  // Merge into existing results so a filtered run only updates the founders it checked.
  const merge = <T extends { personId: string }>(file: string, fresh: T[], wrap: boolean) => {
    const prev: T[] = existsSync(file) ? (wrap ? JSON.parse(readFileSync(file, "utf8")).results : JSON.parse(readFileSync(file, "utf8"))) ?? [] : [];
    const byId = new Map(prev.map((r) => [r.personId, r]));
    for (const r of fresh) byId.set(r.personId, r);
    const order = new Map(PEOPLE.map((p, i) => [p.id, i]));
    return [...byId.values()].filter((r) => order.has(r.personId)).sort((a, b) => order.get(a.personId)! - order.get(b.personId)!);
  };
  const pub = merge("src/data/email-findings.json", publicResults, true);
  writeFileSync("src/data/email-findings.json", JSON.stringify({ generatedAt: new Date().toISOString(), results: pub }, null, 2));
  mkdirSync("private", { recursive: true });
  writeFileSync("private/email-findings.full.json", JSON.stringify(merge("private/email-findings.full.json", full, false), null, 2));
  const by = (s: string) => full.filter((r) => r.status === s).length;
  console.log(`\nverified=${by("verified")} likely=${by("likely")} invalid=${by("invalid")} unverifiable=${by("unverifiable")} of ${full.length}`);
})();
