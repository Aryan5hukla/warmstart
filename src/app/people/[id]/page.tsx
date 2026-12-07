"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Building2, ExternalLink, GraduationCap, Loader2, MapPin, PenLine, RefreshCw, Briefcase } from "lucide-react";
import { useStore } from "@/lib/store";
import { FINDINGS_BY_ID, PEOPLE, PEOPLE_BY_ID, STARTUPS, curationScore } from "@/lib/data";
import { rankPeople } from "@/lib/match";
import { addressFor, createDraft } from "@/lib/drafts";
import type { EmailFinding } from "@/lib/types";
import { Avatar, Badge, Button, Card, Empty, LinkButton, ScoreRing } from "@/components/ui";
import { EmailBadge } from "@/components/EmailBadge";
import { emptyProfile } from "@/lib/extract";

interface Live extends EmailFinding {
  email: string | null;
  probes: { email: string; pattern: string; code: number | null; verdict: string }[];
}

export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const person = PEOPLE_BY_ID[decodeURIComponent(id)];
  const { profile, matches, outreach, upsertOutreach, settings, ready } = useStore();
  const router = useRouter();
  const [live, setLive] = useState<Live | null>(null);
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState("");

  if (!person) return <Empty title="Founder not found" action={<LinkButton href="/people">Back to people</LinkButton>} />;
  if (!ready) return null;

  const s = person.startup;
  const match = matches.find((m) => m.person.id === person.id) ?? rankPeople(profile ?? emptyProfile(), [person], STARTUPS)[0];
  const stored = FINDINGS_BY_ID[person.id];
  const finding: EmailFinding | undefined = live ?? stored;
  const address = live?.email ?? addressFor(person, finding).email;
  const colleagues = PEOPLE.filter((p) => p.startup.id === s.id && p.id !== person.id);
  const maxW = Math.max(30, ...match.reasons.map((r) => r.weight));

  const verify = async () => {
    setChecking(true);
    setErr("");
    try {
      const r = await fetch("/api/find-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ personId: person.id }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setLive(data);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const draft = () => {
    if (!profile) return router.push("/background");
    if (!outreach[person.id]) {
      const d = createDraft(match, profile, settings.tone);
      if (address) d.to = address;
      upsertOutreach(d);
    }
    router.push(`/compose?id=${encodeURIComponent(person.id)}`);
  };

  return (
    <div className="fade-in">
      <Link href="/people" className="mb-5 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft size={14} /> All people
      </Link>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex flex-wrap items-start gap-5">
              <Avatar name={person.name} size={72} />
              <div className="min-w-0 flex-1">
                <h1 className="display text-4xl leading-tight">{person.name}</h1>
                <div className="mt-1 text-[15px] text-ink-2">{person.role} at <span className="font-semibold">{s.name}</span></div>
                <div className="mt-2 flex flex-wrap gap-3 text-[13px] text-muted">
                  <span className="inline-flex items-center gap-1"><MapPin size={13} /> {s.city}</span>
                  <a href={`https://${s.domain}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ink"><ExternalLink size={13} /> {s.domain}</a>
                  <a href={`https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${person.name} ${s.name}`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ink"><ExternalLink size={13} /> Find on LinkedIn</a>
                </div>
              </div>
              <div className="flex flex-col items-center gap-2">
                <ScoreRing score={match.score} size={64} />
                <span className="text-[11px] uppercase tracking-wider text-muted">match</span>
              </div>
            </div>
            <p className="mt-5 text-[15px] leading-relaxed text-ink-2">{person.bio}</p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-muted"><GraduationCap size={14} /> Education</div>
                {person.education.length ? person.education.map((e) => <div key={e} className="text-[14px]">{e}</div>) : <div className="text-[13px] text-muted">Not in our records</div>}
              </div>
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-muted"><Briefcase size={14} /> Experience</div>
                <div className="text-[14px]">{person.role}, {s.name} <span className="text-muted">({s.founded}–now)</span></div>
                {person.companies.map((c) => <div key={c} className="text-[14px] text-ink-2">{c}</div>)}
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="font-semibold">Why {person.name.split(" ")[0]} is relevant to you</div>
              {!profile && <LinkButton href="/background" size="sm">Add your CV to personalise</LinkButton>}
            </div>
            {match.reasons.length === 0 && <div className="text-[14px] text-muted">No shared signals yet. Add more to your profile.</div>}
            <div className="space-y-3">
              {match.reasons.map((r) => (
                <div key={r.text} className="grid grid-cols-[1fr_auto] items-center gap-3">
                  <div>
                    <div className="text-[14px] font-medium">{r.text}</div>
                    {(r.userFact || r.theirFact) && (
                      <div className="text-[12px] text-muted">{[r.userFact, r.theirFact].filter(Boolean).join("  ↔  ")}</div>
                    )}
                    <div className="mt-1.5 h-1.5 rounded-full bg-line-2">
                      <div className="h-1.5 rounded-full bg-ember" style={{ width: `${(r.weight / maxW) * 100}%` }} />
                    </div>
                  </div>
                  <span className="font-mono text-[12px] text-muted">+{r.weight}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <div className="mb-3 flex items-center gap-2 font-semibold"><Building2 size={16} /> {s.name}</div>
            <p className="text-[15px] text-ink-2">{s.oneLiner}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
              {[["Stage", s.stage], ["Founded", s.founded], ["Team", s.teamSize], ["City", s.city]].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-line-2 px-3 py-2"><div className="text-muted">{k}</div><div className="font-medium">{v}</div></div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">{s.stack.map((t) => <Badge key={t}>{t}</Badge>)}</div>
            <div className="mt-4 text-[13px]"><span className="text-muted">Hiring for:</span> {s.hiringFor.join(", ")}</div>
            <div className="mt-4 rounded-xl border border-line p-4">
              <div className="mb-1 text-[12px] font-medium uppercase tracking-wider text-muted">Why it&apos;s in my database · {curationScore(s)}/100</div>
              <p className="text-[14px]">{s.why}</p>
              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[12px] sm:grid-cols-4">
                {Object.entries(s.curation).map(([k, v]) => (
                  <div key={k}>
                    <div className="capitalize text-muted">{k}</div>
                    <div className="flex gap-0.5">{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= v ? "bg-ink" : "bg-line"}`} />)}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-muted">
              Sources: {s.sources.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="underline hover:text-ink">{u.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}</a>)}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5 lg:sticky lg:top-24">
            <div className="mb-3 flex items-center justify-between">
              <div className="font-semibold">Founder email</div>
              <EmailBadge finding={finding} />
            </div>
            <div className="rounded-xl bg-line-2 px-3 py-2.5 font-mono text-[13px]" data-testid="founder-email">{address ?? "—"}</div>
            {finding?.pattern && <div className="mt-2 text-[12px] text-muted">Pattern <span className="font-mono text-ink-2">{finding.pattern}@{finding.domain || s.domain}</span>{finding.mxProvider && <> · {finding.mxProvider}</>}{finding.catchAll !== null && <> · {finding.catchAll ? "catch-all" : "not catch-all"}</>}</div>}
            {finding && (
              <ul className="mt-3 space-y-1.5 text-[12px] text-ink-2">
                {finding.evidence.map((e, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted" />{e}</li>)}
              </ul>
            )}
            {live?.probes?.length ? (
              <div className="mt-3 overflow-hidden rounded-lg border border-line text-[11px]">
                {live.probes.map((pr) => (
                  <div key={pr.email} className="flex justify-between border-b border-line px-2 py-1 last:border-0">
                    <span className="font-mono">{pr.pattern}</span>
                    <span className={pr.verdict === "accepted" ? "text-moss" : pr.verdict === "rejected" ? "text-rose" : "text-muted"}>{pr.code ?? "—"} {pr.verdict}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {!finding && <p className="mt-3 text-[12px] text-muted">Not checked yet. The address above is the most common founder pattern.</p>}
            <Button size="sm" className="mt-4 w-full" onClick={verify} disabled={checking}>
              {checking ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} {checking ? "Checking MX + SMTP…" : "Re-verify live"}
            </Button>
            {err && <div className="mt-2 text-[12px] text-rose">{err}</div>}
            <p className="mt-2 text-[11px] leading-relaxed text-muted">Live check asks the mail server whether the mailbox exists and disconnects before sending anything.</p>

            <Button variant="ember" className="mt-5 w-full" onClick={draft} data-testid="draft-from-profile">
              <PenLine size={14} /> {outreach[person.id] ? "Open draft" : "Draft a personal email"}
            </Button>
          </Card>

          {colleagues.length > 0 && (
            <Card className="p-5">
              <div className="mb-3 text-[13px] font-semibold">Also at {s.name}</div>
              <div className="space-y-2">
                {colleagues.map((c) => (
                  <Link key={c.id} href={`/people/${c.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-line-2">
                    <Avatar name={c.name} size={32} />
                    <div className="min-w-0 flex-1"><div className="truncate text-[14px] font-medium">{c.name}</div><div className="truncate text-[12px] text-muted">{c.role}</div></div>
                    <EmailBadge finding={FINDINGS_BY_ID[c.id]} compact />
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
