"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { FINDINGS, FINDINGS_BY_ID, PEOPLE, STARTUPS, curationScore, personId } from "@/lib/data";
import { Badge, Card, SectionTitle, cx, inputCls } from "@/components/ui";
import { EmailBadge } from "@/components/EmailBadge";

const PIPELINE = [
  ["1 · MX lookup", "DNS tells us whether the domain takes mail and who hosts it (Google Workspace, Microsoft 365, Zoho…). Free."],
  ["2 · Public evidence", "Crawl the company's own site and security.txt (robots.txt respected) and, for technical founders, public GitHub commits. Only addresses on the company domain are kept."],
  ["3 · Candidates", "Generate first@, first.last@, flast@ and 7 more, ordered by how often Indian founders use each. Initials like “SR” or “KS” are handled."],
  ["4 · SMTP handshake", "Connect to the MX on port 25, say EHLO and RCPT TO for each candidate, then QUIT before DATA. Nothing is ever sent."],
  ["5 · Catch-all test", "Probe a random address too. If it's accepted, the server accepts everything, so we fall back to evidence and priors and say so."],
  ["6 · Read the reply text", "5.1.1 = no such user. 5.7.1 / Spamhaus = the server is blocking our IP, which says nothing about the mailbox. Zoho-style policy rejects on real mailboxes are a usable signal."],
];

export default function DatabasePage() {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"curation" | "name" | "founded">("curation");
  const counts = useMemo(() => {
    const c = { verified: 0, likely: 0, invalid: 0 } as Record<string, number>;
    for (const f of FINDINGS) c[f.status] = (c[f.status] ?? 0) + 1;
    return c;
  }, []);
  const providers = useMemo(() => {
    const m: Record<string, number> = {};
    const seen = new Set<string>();
    for (const f of FINDINGS) if (f.mxProvider && !seen.has(f.domain)) { seen.add(f.domain); m[f.mxProvider] = (m[f.mxProvider] ?? 0) + 1; }
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, []);

  const rows = useMemo(() => {
    const t = q.toLowerCase();
    return STARTUPS.filter((s) => !t || `${s.name} ${s.sectors.join(" ")} ${s.city} ${s.founders.map((f) => f.name).join(" ")}`.toLowerCase().includes(t)).sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : sort === "founded" ? b.founded - a.founded : curationScore(b) - curationScore(a),
    );
  }, [q, sort]);

  return (
    <div className="fade-in">
      <SectionTitle
        eyebrow="The database"
        title={<>{STARTUPS.length} Indian startups I&apos;d want to work at</>}
        sub="Hand-picked from company sites, YC's directory, GitHub and Wikipedia, then scored 1–5 on engineering culture, learning, founder access and growth. Founder emails are discovered and checked with free tools only."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4"><div className="text-[12px] text-muted">Founders</div><div className="display text-3xl">{PEOPLE.length}</div></Card>
        <Card className="p-4"><div className="text-[12px] text-muted">SMTP-verified emails</div><div className="display text-3xl text-moss">{counts.verified ?? 0}</div></Card>
        <Card className="p-4"><div className="text-[12px] text-muted">Likely (catch-all / blocked)</div><div className="display text-3xl text-amber">{counts.likely ?? 0}</div></Card>
        <Card className="p-4"><div className="text-[12px] text-muted">Mail hosts</div><div className="mt-1 text-[13px]">{providers.slice(0, 3).map(([p, n]) => <div key={p}>{p} · {n}</div>)}</div></Card>
      </div>

      <Card className="mb-8 p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div className="font-semibold">How founder emails are found and checked</div>
          <div className="text-[13px] text-muted">≈ $0.5–3 per 1,000 founders (a small VPS with port 25), vs. $30–100 with paid finder APIs</div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {PIPELINE.map(([t, d]) => (
            <div key={t} className="rounded-xl border border-line p-4">
              <div className="mb-1 text-[13px] font-semibold">{t}</div>
              <div className="text-[13px] leading-relaxed text-muted">{d}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[12px] text-muted">The repo stores only the pattern, status and evidence for each founder, never the raw address. The app rebuilds the address on screen from the pattern.</p>
      </Card>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter startups…" className={cx(inputCls, "pl-9")} />
        </div>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={cx(inputCls, "w-auto")} aria-label="Sort">
          <option value="curation">Sort: my score</option>
          <option value="founded">Sort: newest</option>
          <option value="name">Sort: name</option>
        </select>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-[13px]">
          <thead className="border-b border-line text-[12px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Startup</th>
              <th className="px-4 py-3 font-medium">Sectors</th>
              <th className="px-4 py-3 font-medium">Stage · City</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium">Founders · email status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="border-b border-line-2 align-top last:border-0">
                <td className="px-4 py-3">
                  <div className="font-semibold">{s.name}</div>
                  <a href={`https://${s.domain}`} target="_blank" rel="noreferrer" className="text-[12px] text-muted hover:underline">{s.domain}</a>
                  <div className="mt-1 max-w-[260px] text-[12px] text-ink-2">{s.oneLiner}</div>
                </td>
                <td className="px-4 py-3"><div className="flex max-w-[200px] flex-wrap gap-1">{s.sectors.map((x) => <Badge key={x}>{x}</Badge>)}</div></td>
                <td className="px-4 py-3 whitespace-nowrap">{s.stage}<div className="text-muted">{s.city} · {s.founded}</div></td>
                <td className="px-4 py-3"><span className="font-mono font-semibold">{curationScore(s)}</span></td>
                <td className="px-4 py-3">
                  <div className="space-y-1.5">
                    {s.founders.map((f) => {
                      const id = personId(s.id, f.name);
                      return (
                        <div key={f.name} className="flex items-center justify-between gap-3">
                          <Link href={`/people/${id}`} className="hover:underline">{f.name} <span className="text-muted">· {f.role}</span></Link>
                          <EmailBadge finding={FINDINGS_BY_ID[id]} compact />
                        </div>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
