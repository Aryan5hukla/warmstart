"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, PenLine, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { FINDINGS_BY_ID, STARTUPS } from "@/lib/data";
import { createDraft } from "@/lib/drafts";
import type { Match, ReasonKind } from "@/lib/types";
import { Avatar, Badge, Button, Card, Empty, LinkButton, ScoreRing, SectionTitle, cx, inputCls } from "@/components/ui";
import { EmailBadge } from "@/components/EmailBadge";

const KIND_TONE: Partial<Record<ReasonKind, "ember" | "moss" | "sky" | "amber" | "neutral">> = {
  school: "ember",
  company: "ember",
  product: "ember",
  project: "sky",
  stack: "moss",
  sector: "amber",
};

const SECTORS = [...new Set(STARTUPS.flatMap((s) => s.sectors))].sort();
const CITIES = [...new Set(STARTUPS.map((s) => s.city))].sort();

export default function PeoplePage() {
  const { profile, matches, outreach, upsertOutreach, settings, ready } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const [city, setCity] = useState("");
  const [onePerCompany, setOnePerCompany] = useState(true);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [limit, setLimit] = useState(25);

  const list = useMemo(() => {
    let l: Match[] = matches;
    if (q) {
      const t = q.toLowerCase();
      l = l.filter((m) => `${m.person.name} ${m.person.startup.name} ${m.person.role} ${m.person.startup.sectors.join(" ")} ${m.person.startup.oneLiner}`.toLowerCase().includes(t));
    }
    if (sector) l = l.filter((m) => m.person.startup.sectors.includes(sector));
    if (city) l = l.filter((m) => m.person.startup.city === city);
    if (verifiedOnly) l = l.filter((m) => FINDINGS_BY_ID[m.person.id]?.status === "verified");
    if (onePerCompany) {
      const seen = new Set<string>();
      l = l.filter((m) => (seen.has(m.person.startup.id) ? false : (seen.add(m.person.startup.id), true)));
    }
    return l;
  }, [matches, q, sector, city, onePerCompany, verifiedOnly]);

  if (!ready) return null;
  if (!profile)
    return (
      <Empty title="Add your background first" sub="Matches are ranked on what you and each founder have in common, so we need your CV." action={<LinkButton href="/background" variant="primary">Add your CV <ArrowRight size={14} /></LinkButton>} />
    );

  const draftFor = (ids: string[]) => {
    for (const id of ids) {
      const m = matches.find((x) => x.person.id === id);
      if (m && !outreach[id]) upsertOutreach(createDraft(m, profile, settings.tone));
    }
    router.push(`/compose?id=${encodeURIComponent(ids[0])}`);
  };

  return (
    <div className="fade-in">
      <SectionTitle
        eyebrow="Step 2"
        title="Find the right people"
        sub={<>Ranked by real common ground with you, then by how good each startup is for an early-career engineer. Showing {list.length} of {matches.length} founders.</>}
        right={
          selected.length > 0 && (
            <Button variant="ember" onClick={() => draftFor(selected)} data-testid="draft-selected">
              <PenLine size={14} /> Draft {selected.length} email{selected.length > 1 ? "s" : ""}
            </Button>
          )
        }
      />

      <Card className="mb-5 flex flex-wrap items-center gap-2 p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search founders, companies, sectors…" className={cx(inputCls, "pl-9")} />
        </div>
        <select value={sector} onChange={(e) => setSector(e.target.value)} className={cx(inputCls, "w-auto")} aria-label="Sector">
          <option value="">All sectors</option>
          {SECTORS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={city} onChange={(e) => setCity(e.target.value)} className={cx(inputCls, "w-auto")} aria-label="City">
          <option value="">All cities</option>
          {CITIES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-2 text-[13px]">
          <input type="checkbox" checked={onePerCompany} onChange={(e) => setOnePerCompany(e.target.checked)} className="accent-[var(--ember)]" /> Best person per company
        </label>
        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-2 text-[13px]">
          <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} className="accent-[var(--ember)]" /> Verified email only
        </label>
      </Card>

      <div className="space-y-2.5" data-testid="people-list">
        {list.slice(0, limit).map((m, i) => {
          const p = m.person;
          const s = p.startup;
          const f = FINDINGS_BY_ID[p.id];
          const sel = selected.includes(p.id);
          const o = outreach[p.id];
          return (
            <Card key={p.id} className={cx("group flex flex-col gap-4 p-4 transition sm:flex-row sm:items-center", sel && "border-ember ring-1 ring-ember/30")}>
              <div className="flex items-center gap-3 sm:w-[300px] sm:shrink-0">
                <button
                  aria-label={sel ? `Deselect ${p.name}` : `Select ${p.name}`}
                  onClick={() => setSelected(sel ? selected.filter((x) => x !== p.id) : [...selected, p.id])}
                  className={cx("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border", sel ? "border-ember bg-ember text-white" : "border-line bg-card")}
                >
                  {sel && <Check size={12} />}
                </button>
                <span className="w-5 font-mono text-[12px] text-muted">{i + 1}</span>
                <Avatar name={p.name} />
                <div className="min-w-0">
                  <Link href={`/people/${p.id}`} className="block truncate font-semibold hover:underline">{p.name}</Link>
                  <div className="truncate text-[13px] text-muted">{p.role} · <span className="text-ink-2">{s.name}</span></div>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1.5 truncate text-[13px] text-ink-2">{s.oneLiner}</div>
                <div className="flex flex-wrap gap-1.5">
                  {m.reasons.slice(0, 4).map((r) => (
                    <Badge key={r.text} tone={KIND_TONE[r.kind] ?? "neutral"} title={[r.userFact, r.theirFact].filter(Boolean).join(" ↔ ")}>{r.text}</Badge>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 sm:shrink-0">
                <div className="hidden flex-col items-end gap-1 text-[12px] text-muted lg:flex">
                  <span>{s.city} · {s.stage}</span>
                  <EmailBadge finding={f} compact />
                </div>
                <ScoreRing score={m.score} />
                {o ? (
                  <LinkButton href={`/compose?id=${encodeURIComponent(p.id)}`} size="sm">{o.status === "draft" ? "Edit draft" : o.status.replace("_", " ")}</LinkButton>
                ) : (
                  <Button size="sm" variant="primary" onClick={() => draftFor([p.id])}>
                    <PenLine size={13} /> Draft
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {list.length > limit && (
        <div className="mt-6 flex justify-center">
          <Button onClick={() => setLimit(limit + 25)}>Show more ({list.length - limit} left)</Button>
        </div>
      )}
      {!list.length && <Empty title="No one matches those filters" sub="Try clearing a filter." />}
    </div>
  );
}
