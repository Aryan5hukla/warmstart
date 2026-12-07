"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BellRing, Download } from "lucide-react";
import { useStore } from "@/lib/store";
import { PEOPLE_BY_ID } from "@/lib/data";
import type { Outreach, OutreachStatus } from "@/lib/types";
import { Avatar, Badge, Button, Card, Empty, LinkButton, SectionTitle, cx } from "@/components/ui";

const COLUMNS: { key: string; label: string; statuses: OutreachStatus[]; tone: string }[] = [
  { key: "sent", label: "Awaiting reply", statuses: ["sent"], tone: "bg-sky" },
  { key: "replied", label: "Replied", statuses: ["replied"], tone: "bg-moss" },
  { key: "meeting", label: "Meeting booked", statuses: ["meeting"], tone: "bg-ember" },
  { key: "closed", label: "Closed", statuses: ["no_reply", "not_interested"], tone: "bg-muted" },
];

const STATUS_LABEL: Record<OutreachStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  replied: "Replied",
  meeting: "Meeting",
  no_reply: "No reply",
  not_interested: "Not interested",
};

function fmt(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function isDue(o: Outreach) {
  return o.status === "sent" && o.followUpAt && new Date(o.followUpAt) <= new Date();
}

function csv(rows: Outreach[]) {
  const head = ["Founder", "Company", "Email", "Status", "Sent", "Follow-up", "Subject", "Notes"];
  const esc = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((o) => {
    const p = PEOPLE_BY_ID[o.personId];
    return [p?.name ?? "", p?.startup.name ?? "", o.to, STATUS_LABEL[o.status], o.sentAt ?? "", o.followUpAt ?? "", o.subject, o.notes].map((x) => esc(String(x))).join(",");
  });
  return [head.join(","), ...lines].join("\n");
}

export default function TrackerPage() {
  const { outreach, setStatus, upsertOutreach, ready } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => Object.values(outreach), [outreach]);
  const contacted = all.filter((o) => o.status !== "draft");
  const drafts = all.length - contacted.length;
  const replied = contacted.filter((o) => ["replied", "meeting"].includes(o.status)).length;
  const meetings = contacted.filter((o) => o.status === "meeting").length;
  const due = contacted.filter(isDue);

  if (!ready) return null;
  if (!contacted.length)
    return (
      <div className="fade-in">
        <SectionTitle eyebrow="Step 4" title="Track outreach" />
        <Empty title="Nothing sent yet" sub={drafts ? `You have ${drafts} draft${drafts > 1 ? "s" : ""} waiting.` : "Draft and send a few emails first."} action={<LinkButton href={drafts ? "/compose" : "/people"} variant="primary">{drafts ? "Review drafts" : "Find people"} <ArrowRight size={14} /></LinkButton>} />
      </div>
    );

  const download = () => {
    const blob = new Blob([csv(all)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "warmstart-outreach.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="fade-in">
      <SectionTitle eyebrow="Step 4" title="Track outreach" sub="Who you contacted and what happened next. Move people along as replies come in; follow-ups surface automatically 4 days after sending." right={<Button onClick={download}><Download size={14} /> Export CSV</Button>} />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ["Contacted", contacted.length],
          ["Replied", replied],
          ["Reply rate", `${contacted.length ? Math.round((replied / contacted.length) * 100) : 0}%`],
          ["Meetings", meetings],
          ["Follow-ups due", due.length],
        ].map(([k, v]) => (
          <Card key={k} className="p-4">
            <div className="text-[12px] text-muted">{k}</div>
            <div className="display mt-1 text-3xl tabular-nums">{v}</div>
          </Card>
        ))}
      </div>

      {due.length > 0 && (
        <Card className="mb-6 flex flex-wrap items-center gap-3 border-amber/30 bg-amber-soft/50 p-4">
          <BellRing size={16} className="text-amber" />
          <span className="text-[14px]"><b>{due.length}</b> follow-up{due.length > 1 ? "s" : ""} due: {due.map((o) => PEOPLE_BY_ID[o.personId]?.name).join(", ")}. A short, polite bump roughly doubles reply rates.</span>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const cards = contacted.filter((o) => col.statuses.includes(o.status));
          return (
            <div key={col.key} className="rounded-2xl bg-line-2/60 p-2.5" data-testid={`col-${col.key}`}>
              <div className="flex items-center gap-2 px-1.5 pb-2.5 pt-1 text-[13px] font-semibold">
                <span className={cx("h-2 w-2 rounded-full", col.tone)} /> {col.label} <span className="font-normal text-muted">{cards.length}</span>
              </div>
              <div className="space-y-2">
                {cards.map((o) => {
                  const p = PEOPLE_BY_ID[o.personId];
                  if (!p) return null;
                  return (
                    <Card key={o.id} className="p-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.name} size={30} />
                        <div className="min-w-0 flex-1">
                          <Link href={`/people/${p.id}`} className="block truncate text-[13px] font-semibold hover:underline">{p.name}</Link>
                          <div className="truncate text-[11px] text-muted">{p.startup.name} · sent {fmt(o.sentAt)}</div>
                        </div>
                        {isDue(o) && <Badge tone="amber">follow up</Badge>}
                      </div>
                      <div className="mt-2 truncate text-[12px] text-ink-2">{o.subject}</div>
                      <select
                        value={o.status}
                        onChange={(e) => setStatus(o.id, e.target.value as OutreachStatus)}
                        className="mt-2 w-full rounded-lg border border-line bg-card px-2 py-1.5 text-[12px]"
                        aria-label={`Status for ${p.name}`}
                      >
                        {(["sent", "replied", "meeting", "no_reply", "not_interested"] as OutreachStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                      </select>
                      <textarea
                        value={o.notes}
                        onChange={(e) => upsertOutreach({ ...o, notes: e.target.value })}
                        placeholder="Notes (what they said, next step)…"
                        rows={2}
                        className="mt-2 w-full resize-none rounded-lg border border-line bg-card px-2 py-1.5 text-[12px]"
                      />
                      <button onClick={() => setOpen(open === o.id ? null : o.id)} className="mt-1 text-[11px] text-muted hover:text-ink">{open === o.id ? "Hide" : "Show"} history ({o.history.length})</button>
                      {open === o.id && (
                        <ol className="mt-2 space-y-1 border-l border-line pl-3 text-[11px]">
                          {o.history.map((h, i) => (
                            <li key={i}><b>{STATUS_LABEL[h.status]}</b> · {new Date(h.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}{h.note && <div className="text-muted">{h.note}</div>}</li>
                          ))}
                        </ol>
                      )}
                    </Card>
                  );
                })}
                {!cards.length && <div className="px-2 py-6 text-center text-[12px] text-muted">Empty</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
