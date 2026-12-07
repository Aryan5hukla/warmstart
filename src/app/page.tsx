"use client";

import { ArrowRight, FileText, Users, PenLine, KanbanSquare, ShieldCheck } from "lucide-react";
import { FINDINGS, PEOPLE, STARTUPS } from "@/lib/data";
import { useStore } from "@/lib/store";
import { Card, LinkButton } from "@/components/ui";

const STEPS = [
  { icon: FileText, title: "Add your background", body: "Upload your CV. We pull out your schools, companies, skills, projects and interests, and you fix anything we got wrong." },
  { icon: Users, title: "Find the right people", body: "A ranked list of founders at Indian startups, each with the specific reason they're relevant to you." },
  { icon: PenLine, title: "Review & send", body: "A short email built only from true common ground. Every sentence shows where it came from. Edit, then send a test to yourself." },
  { icon: KanbanSquare, title: "Track outreach", body: "See who you contacted, who replied, and who's due a follow-up." },
];

export default function Home() {
  const { profile, matches } = useStore();
  const verified = FINDINGS.filter((f) => f.status === "verified").length;
  const likely = FINDINGS.filter((f) => f.status === "likely").length;
  const top = matches.slice(0, 3);

  return (
    <div className="fade-in">
      <section className="grid items-center gap-10 py-6 lg:grid-cols-[1.15fr_1fr] lg:py-12">
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-[12px] text-ink-2">
            <span className="h-1.5 w-1.5 rounded-full bg-ember" /> {STARTUPS.length} Indian startups · {PEOPLE.length} founders · {verified} founder emails SMTP-verified
          </div>
          <h1 className="display text-[52px] leading-[0.98] sm:text-[76px]">
            Cold emails,
            <br />
            <span className="italic text-ember">made warm.</span>
          </h1>
          <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
            Founders ignore generic emails. They answer people who share something real with them: a college, a past company, a product they&apos;ve built on. Warmstart finds that common ground and writes the email around it, without ever making anything up.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton href={profile ? "/people" : "/background"} variant="primary" size="lg">
              {profile ? "See your matches" : "Start with your CV"} <ArrowRight size={16} />
            </LinkButton>
            <LinkButton href="/database" size="lg">Browse the database</LinkButton>
          </div>
          <div className="mt-6 flex items-center gap-2 text-[13px] text-muted">
            <ShieldCheck size={15} className="text-moss" /> No API keys, no tracking. Test mode sends only to your own inbox.
          </div>
        </div>

        <Card className="relative overflow-hidden p-6 shadow-[0_30px_60px_-30px_rgba(22,20,15,0.25)]">
          <div className="grain absolute inset-0 opacity-60" />
          <div className="relative">
            <div className="mb-4 flex items-center justify-between text-[12px] text-muted">
              <span>Example draft</span>
              <span className="rounded-full bg-moss-soft px-2 py-0.5 font-medium text-moss">0 unverified claims</span>
            </div>
            <div className="rounded-xl border border-line bg-paper/70 p-4 text-[14px] leading-relaxed">
              <div className="mb-3 border-b border-line pb-2 text-[13px]"><span className="text-muted">Subject:</span> Built with Sarvam AI, would love to build at it</div>
              <p>Hi Vivek,</p>
              <p className="mt-2">
                I&apos;m Aryan, a student who builds full-stack and AI products.{" "}
                <mark className="rounded bg-ember-soft px-0.5 text-ink">I built a customer-servicing agent on top of Sarvam AI&apos;s voice APIs</mark>, which is how I got curious about the team behind it.
              </p>
              <p className="mt-2 text-muted">…</p>
            </div>
            <div className="mt-4 space-y-2 text-[12px]">
              <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-ember" /> From your CV: project &quot;Autonomous GenAI Servicing Agent&quot;</div>
              <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-moss" /> Email: first@ pattern · SMTP-verified · Google Workspace</div>
            </div>
          </div>
        </Card>
      </section>

      {top.length > 0 && (
        <section className="mb-12">
          <div className="mb-3 text-[12px] font-medium uppercase tracking-[0.14em] text-muted">Your top matches right now</div>
          <div className="grid gap-3 sm:grid-cols-3">
            {top.map((m) => (
              <LinkButton key={m.person.id} href={`/people/${m.person.id}`} className="!h-auto !justify-start !rounded-2xl !px-4 !py-3 text-left">
                <span className="text-lg font-semibold tabular-nums text-ember">{m.score}</span>
                <span className="min-w-0">
                  <span className="block truncate">{m.person.name}</span>
                  <span className="block truncate text-[12px] font-normal text-muted">{m.reasons[0]?.text}</span>
                </span>
              </LinkButton>
            ))}
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-4">
        {STEPS.map((s, i) => (
          <Card key={s.title} className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <s.icon size={20} className="text-ember" />
              <span className="font-mono text-[12px] text-muted">0{i + 1}</span>
            </div>
            <div className="mb-1.5 font-semibold">{s.title}</div>
            <p className="text-[14px] leading-relaxed text-muted">{s.body}</p>
          </Card>
        ))}
      </section>

      <section className="mt-12 grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <div className="display text-4xl">{STARTUPS.length}</div>
          <div className="mt-1 text-[14px] text-muted">startups I&apos;d want to work at, hand-picked and scored on engineering, learning, founder access and growth</div>
        </Card>
        <Card className="p-5">
          <div className="display text-4xl">{verified}<span className="text-muted">/{FINDINGS.length || PEOPLE.length}</span></div>
          <div className="mt-1 text-[14px] text-muted">founder emails confirmed by a live SMTP mailbox check (no email sent), {likely} more marked likely</div>
        </Card>
        <Card className="p-5">
          <div className="display text-4xl">₹0</div>
          <div className="mt-1 text-[14px] text-muted">to run: rule-based extraction, explainable ranking, DNS and SMTP checks. No paid APIs, no keys.</div>
        </Card>
      </section>
    </div>
  );
}
