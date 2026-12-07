"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Copy, ExternalLink, Loader2, RotateCcw, Send, ShieldCheck, Trash2, Wand2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { PEOPLE_BY_ID, STARTUPS } from "@/lib/data";
import { composeEmail, truthCheck, type Tone } from "@/lib/compose";
import { rankPeople } from "@/lib/match";
import { addressFor } from "@/lib/drafts";
import type { Outreach } from "@/lib/types";
import { Avatar, Badge, Button, Card, Empty, LinkButton, SectionTitle, cx, inputCls } from "@/components/ui";
import { EmailBadge } from "@/components/EmailBadge";

interface Status {
  smtp: boolean;
  safeMode: boolean;
  testRecipient: string | null;
  ollama: boolean;
  ollamaModel: string | null;
}

function ComposeInner() {
  const { profile, matches, outreach, upsertOutreach, setStatus, removeOutreach, settings, setSettings, ready } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const [status, setSt] = useState<Status | null>(null);
  const [sending, setSending] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then(setSt).catch(() => setSt(null));
  }, []);

  const items = useMemo(() => Object.values(outreach).sort((a, b) => (a.status === "draft" ? 0 : 1) - (b.status === "draft" ? 0 : 1) || b.createdAt.localeCompare(a.createdAt)), [outreach]);
  const activeId = params.get("id") && outreach[params.get("id")!] ? params.get("id")! : items.find((i) => i.status === "draft")?.id ?? items[0]?.id;
  const o: Outreach | undefined = activeId ? outreach[activeId] : undefined;
  const person = o ? PEOPLE_BY_ID[o.personId] : undefined;
  const match = useMemo(() => {
    if (!person || !profile) return undefined;
    return matches.find((m) => m.person.id === person.id) ?? rankPeople(profile, [person], STARTUPS)[0];
  }, [person, profile, matches]);
  const grounded = useMemo(() => (match && profile ? composeEmail(match, profile, settings.tone) : null), [match, profile, settings.tone]);
  const issues = useMemo(() => (o && match && profile ? truthCheck(`${o.subject}\n${o.body}`, match, profile) : []), [o, match, profile]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!ready) return null;
  if (!profile) return <Empty title="Add your background first" action={<LinkButton href="/background" variant="primary">Add your CV</LinkButton>} />;
  if (!items.length || !o || !person || !match)
    return <Empty title="No drafts yet" sub="Pick founders on the People page and hit Draft. Each email is written from what you actually have in common." action={<LinkButton href="/people" variant="primary">Find people <ArrowRight size={14} /></LinkButton>} />;

  const edit = (patch: Partial<Outreach>) => upsertOutreach({ ...o, ...patch });
  const regenerate = (tone: Tone) => {
    setSettings({ tone });
    const d = composeEmail(match, profile, tone);
    edit({ subject: d.subject, body: d.body });
  };
  const words = o.body.split(/\s+/).filter(Boolean).length;
  const myEmail = settings.myEmail || profile.email;
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(myEmail)}&su=${encodeURIComponent(`[TEST → ${o.to}] ${o.subject}`)}&body=${encodeURIComponent(o.body)}`;

  const sendTest = async () => {
    setSending(true);
    try {
      const r = await fetch("/api/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: o.to, subject: o.subject, body: o.body }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setStatus(o.id, "sent", `Test send delivered to ${data.deliveredTo}${data.safeMode ? " (safe mode)" : ""}`);
      setToast({ kind: "ok", text: `Sent to ${data.deliveredTo}. Logged in your tracker with a follow-up in 4 days.` });
    } catch (e) {
      setToast({ kind: "err", text: (e as Error).message });
    } finally {
      setSending(false);
    }
  };

  const polish = async () => {
    setPolishing(true);
    try {
      const facts = match.reasons.flatMap((r) => [r.userFact, r.theirFact]).filter(Boolean);
      const r = await fetch("/api/polish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: o.body, facts }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      edit({ body: data.body });
      setToast({ kind: "ok", text: `Polished with ${data.model}. Check the truth panel before sending.` });
    } catch (e) {
      setToast({ kind: "err", text: (e as Error).message });
    } finally {
      setPolishing(false);
    }
  };

  const nextDraft = items.find((i) => i.status === "draft" && i.id !== o.id);

  return (
    <div className="fade-in">
      <SectionTitle eyebrow="Step 3" title="Review & send" sub="Short, specific and true. Each sentence comes from a fact you can see on the right. Edit freely; the truth check re-runs as you type." />

      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_320px]">
        {/* queue */}
        <Card className="h-fit p-2">
          <div className="px-2 pb-2 pt-1 text-[12px] font-medium uppercase tracking-wider text-muted">Queue · {items.filter((i) => i.status === "draft").length} drafts</div>
          <div className="max-h-[60vh] space-y-1 overflow-y-auto scrollbar-thin">
            {items.map((it) => {
              const p = PEOPLE_BY_ID[it.personId];
              if (!p) return null;
              return (
                <button key={it.id} onClick={() => router.replace(`/compose?id=${encodeURIComponent(it.id)}`)} className={cx("flex w-full items-center gap-2.5 rounded-xl p-2 text-left", it.id === o.id ? "bg-line-2" : "hover:bg-line-2/60")}>
                  <Avatar name={p.name} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium">{p.name}</div>
                    <div className="truncate text-[11px] text-muted">{p.startup.name}</div>
                  </div>
                  {it.status === "draft" ? <span className="h-2 w-2 rounded-full bg-ember" title="Draft" /> : <Check size={14} className="text-moss" />}
                </button>
              );
            })}
          </div>
        </Card>

        {/* editor */}
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Avatar name={person.name} size={40} />
            <div className="min-w-0 flex-1">
              <Link href={`/people/${person.id}`} className="font-semibold hover:underline">{person.name}</Link>
              <div className="text-[13px] text-muted">{person.role} · {person.startup.name}</div>
            </div>
            <div className="flex rounded-full border border-line p-0.5 text-[12px]" role="radiogroup" aria-label="Tone">
              {(["concise", "warm", "bold"] as Tone[]).map((t) => (
                <button key={t} role="radio" aria-checked={settings.tone === t} onClick={() => regenerate(t)} className={cx("rounded-full px-3 py-1 capitalize", settings.tone === t ? "bg-ink text-paper" : "text-ink-2")}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-xl border border-line px-3.5 py-2 text-[14px]">
              <span className="w-14 text-muted">To</span>
              <span className="flex-1 truncate font-mono text-[13px]" data-testid="to-address">{o.to || addressFor(person).email}</span>
              <EmailBadge finding={addressFor(person).finding} compact />
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-line px-3.5 py-1 text-[14px] focus-within:border-ink/40">
              <span className="w-14 text-muted">Subject</span>
              <input value={o.subject} onChange={(e) => edit({ subject: e.target.value })} className="flex-1 bg-transparent py-1.5" aria-label="Subject" data-testid="subject" />
            </div>
            <textarea value={o.body} onChange={(e) => edit({ body: e.target.value })} rows={16} className={cx(inputCls, "resize-y text-[14.5px] leading-relaxed")} aria-label="Email body" data-testid="body" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
              <span className={words > 150 ? "text-amber" : ""}>{words} words {words <= 150 ? "· good length" : "· trim it"}</span>
              <button onClick={() => regenerate(settings.tone)} className="inline-flex items-center gap-1 hover:text-ink"><RotateCcw size={12} /> Reset to grounded draft</button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
            <Button variant="ember" onClick={sendTest} disabled={sending || !status?.smtp || o.status !== "draft"} title={!status?.smtp ? "Configure SMTP in .env.local to enable" : undefined} data-testid="send-test">
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Send test to myself
            </Button>
            <a href={gmailHref} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm font-medium hover:border-ink/30" onClick={() => !myEmail && setToast({ kind: "err", text: "Add your email on the Background page first." })}>
              <ExternalLink size={14} /> Open in Gmail
            </a>
            <Button onClick={() => { navigator.clipboard.writeText(`Subject: ${o.subject}\n\n${o.body}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
            </Button>
            {status?.ollama && (
              <Button onClick={polish} disabled={polishing}>
                {polishing ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />} Polish ({status.ollamaModel})
              </Button>
            )}
            <div className="ml-auto flex gap-2">
              {o.status === "draft" ? (
                <Button variant="ghost" onClick={() => { setStatus(o.id, "sent", "Marked as sent manually"); setToast({ kind: "ok", text: "Marked as sent. Follow-up reminder set for 4 days." }); }} data-testid="mark-sent">
                  <CheckCircle2 size={14} /> Mark as sent
                </Button>
              ) : (
                <Badge tone="moss"><Check size={12} /> {o.status.replace("_", " ")}</Badge>
              )}
              <Button variant="ghost" aria-label="Delete draft" onClick={() => { if (confirm("Delete this draft?")) { removeOutreach(o.id); router.replace("/compose"); } }}>
                <Trash2 size={14} />
              </Button>
            </div>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-moss-soft/60 px-3 py-2 text-[12px] text-moss">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" />
            <span>
              Test mode: {status?.smtp ? <>SMTP sends go only to <b>{status.testRecipient}</b>, never to the founder.</> : <>SMTP not configured. &quot;Open in Gmail&quot; drafts to <b>{myEmail || "your own address"}</b> with the founder&apos;s address in the subject.</>}
            </span>
          </div>
          {toast && <div className={cx("mt-3 rounded-xl px-3 py-2 text-[13px]", toast.kind === "ok" ? "bg-moss-soft text-moss" : "bg-rose-soft text-rose")} role="status">{toast.text}</div>}
          {o.status !== "draft" && nextDraft && (
            <Button variant="primary" className="mt-3" onClick={() => router.replace(`/compose?id=${encodeURIComponent(nextDraft.id)}`)}>Next draft <ArrowRight size={14} /></Button>
          )}
        </Card>

        {/* provenance + truth */}
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-2 xl:col-span-1 xl:block xl:space-y-5">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="font-semibold">Truth check</div>
              {issues.length === 0 ? <Badge tone="moss">All claims grounded</Badge> : <Badge tone="amber">{issues.length} to review</Badge>}
            </div>
            {issues.length === 0 ? (
              <p className="text-[13px] text-muted">Every school and company named in this email appears in your profile or {person.name.split(" ")[0]}&apos;s record.</p>
            ) : (
              <ul className="space-y-2" data-testid="truth-issues">
                {issues.map((i) => (
                  <li key={i.claim} className="flex gap-2 text-[13px]"><AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber" /><span><b>{i.claim}</b>: {i.message}</span></li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <div className="mb-3 font-semibold">Where each line comes from</div>
            <ol className="space-y-3">
              {grounded?.sentences.slice(1, -1).map((s, i) => (
                <li key={i} className="text-[13px]">
                  <div className="text-ink-2">&ldquo;{s.text.length > 110 ? s.text.slice(0, 110) + "…" : s.text}&rdquo;</div>
                  <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-ember">{s.source}</div>
                </li>
              ))}
            </ol>
          </Card>
          <Card className="p-5">
            <div className="mb-2 font-semibold">Common ground</div>
            <div className="flex flex-wrap gap-1.5">{match.reasons.map((r) => <Badge key={r.text} tone={["school", "company", "product"].includes(r.kind) ? "ember" : "neutral"}>{r.text}</Badge>)}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function ComposePage() {
  return (
    <Suspense fallback={null}>
      <ComposeInner />
    </Suspense>
  );
}
