"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileUp, Loader2, Plus, Sparkles, Trash2, Type } from "lucide-react";
import { useStore } from "@/lib/store";
import { emptyProfile } from "@/lib/extract";
import type { Profile } from "@/lib/types";
import { SAMPLE_CV } from "@/data/sample-cv";
import { STARTUPS } from "@/lib/data";
import { Button, Card, Field, SectionTitle, cx, inputCls } from "@/components/ui";
import { ChipEditor } from "@/components/ChipEditor";

const ROLE_SUGGESTIONS = ["Full-stack engineer", "Software engineer", "AI engineer", "Frontend engineer", "Backend engineer", "Developer relations", "ML engineer", "Product analyst"];
const CITY_SUGGESTIONS = ["Bengaluru", "Delhi", "Gurugram", "Noida", "Mumbai", "Hyderabad", "Chennai", "Pune", "Remote"];
const SECTOR_SUGGESTIONS = [...new Set(STARTUPS.flatMap((s) => s.sectors))].sort();

async function parse(body: FormData | { text: string }) {
  const r = await fetch("/api/parse-cv", body instanceof FormData ? { method: "POST", body } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Couldn't read that CV.");
  return data.profile as Profile;
}

export default function BackgroundPage() {
  const { profile, setProfile, settings, setSettings, ready } = useStore();
  const router = useRouter();
  const [mode, setMode] = useState<"upload" | "paste">("upload");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const run = async (fn: () => Promise<Profile>) => {
    setBusy(true);
    setError("");
    try {
      const p = await fn();
      // keep previous answers to the questions if the user re-uploads
      const prev = profile;
      setProfile({
        ...p,
        targetRoles: prev?.targetRoles.length ? prev.targetRoles : ["Full-stack engineer"],
        preferredCities: prev?.preferredCities.length ? prev.preferredCities : p.location ? [p.location] : [],
        preferredStages: prev?.preferredStages ?? [],
        lookingFor: prev?.lookingFor ?? "Internship",
      });
      if (!settings.myEmail && p.email) setSettings({ myEmail: p.email });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onFile = (f?: File | null) => {
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    run(() => parse(fd));
  };

  const p = profile;
  const update = (patch: Partial<Profile>) => p && setProfile({ ...p, ...patch });

  if (!ready) return null;

  return (
    <div className="fade-in">
      <SectionTitle
        eyebrow="Step 1"
        title={<>Add your background</>}
        sub="Upload your CV and answer a few questions. Extraction is rule-based and runs in milliseconds; every fact below is editable, and only what you keep here is used to match and write emails."
      />

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* Left: input */}
        <div className="space-y-4">
          <Card className="p-2">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-line-2 p-1 text-[13px] font-medium">
              <button onClick={() => setMode("upload")} className={cx("flex items-center justify-center gap-1.5 rounded-lg py-2", mode === "upload" ? "bg-card shadow-sm" : "text-muted")}>
                <FileUp size={14} /> Upload CV
              </button>
              <button onClick={() => setMode("paste")} className={cx("flex items-center justify-center gap-1.5 rounded-lg py-2", mode === "paste" ? "bg-card shadow-sm" : "text-muted")}>
                <Type size={14} /> Paste text / LinkedIn
              </button>
            </div>
            <div className="p-3">
              {mode === "upload" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    onFile(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}
                  className={cx("grain flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition", drag ? "border-ember bg-ember-soft/40" : "border-line hover:border-ink/30")}
                >
                  {busy ? <Loader2 className="animate-spin text-ember" /> : <FileUp className="text-ember" />}
                  <div className="mt-3 font-medium">{busy ? "Reading your CV…" : "Drop your CV here"}</div>
                  <div className="mt-1 text-[12px] text-muted">PDF, DOCX or TXT · up to 5 MB · not stored</div>
                  <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" data-testid="cv-input" onChange={(e) => onFile(e.target.files?.[0])} />
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} placeholder="Paste your CV or LinkedIn 'About' + experience here…" className={cx(inputCls, "font-mono text-[12px]")} />
                  <Button variant="primary" className="w-full" disabled={busy || text.trim().length < 40} onClick={() => run(() => parse({ text }))}>
                    {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Extract facts
                  </Button>
                </div>
              )}
              {error && <div className="mt-3 rounded-lg bg-rose-soft px-3 py-2 text-[13px] text-rose">{error}</div>}
            </div>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => run(() => parse({ text: SAMPLE_CV }))} disabled={busy}>
              <Sparkles size={14} /> Try a sample CV
            </Button>
            {!p && (
              <Button size="sm" variant="ghost" onClick={() => setProfile({ ...emptyProfile(), targetRoles: ["Full-stack engineer"] })}>
                <Plus size={14} /> Fill in manually
              </Button>
            )}
            {p && (
              <Button size="sm" variant="ghost" onClick={() => confirm("Clear your profile? Your outreach log is kept.") && setProfile(null)}>
                <Trash2 size={14} /> Clear profile
              </Button>
            )}
          </div>

          {p && (
            <Card className="p-5">
              <div className="mb-3 font-semibold">A few answers</div>
              <div className="space-y-4">
                <Field label="Roles you want">
                  <ChipEditor values={p.targetRoles} onChange={(v) => update({ targetRoles: v })} suggestions={ROLE_SUGGESTIONS} tone="ember" placeholder="e.g. Full-stack engineer" />
                </Field>
                <Field label="Looking for">
                  <div className="flex gap-2">
                    {["Internship", "Full-time"].map((x) => (
                      <button key={x} onClick={() => update({ lookingFor: x })} className={cx("rounded-full border px-3 py-1.5 text-[13px]", p.lookingFor === x ? "border-ink bg-ink text-paper" : "border-line bg-card")}>
                        {x}
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Where would you work?">
                  <ChipEditor values={p.preferredCities} onChange={(v) => update({ preferredCities: v })} suggestions={CITY_SUGGESTIONS} />
                </Field>
                <Field label="Company stage">
                  <div className="flex flex-wrap gap-2">
                    {[["Early", "Seed–Series A"], ["Growth", "Series B–D"], ["Late", "Late / listed / bootstrapped"]].map(([k, label]) => {
                      const on = p.preferredStages.includes(k);
                      return (
                        <button key={k} onClick={() => update({ preferredStages: on ? p.preferredStages.filter((x) => x !== k) : [...p.preferredStages, k] })} className={cx("rounded-full border px-3 py-1.5 text-[13px]", on ? "border-ink bg-ink text-paper" : "border-line bg-card")}>
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </Field>
                <Field label="One line about you" hint="opens every email">
                  <input value={p.pitch} onChange={(e) => update({ pitch: e.target.value })} className={inputCls} placeholder="a final-year CS student who builds AI products" />
                </Field>
                <Field label="Your email" hint="for test sends">
                  <input value={settings.myEmail} onChange={(e) => setSettings({ myEmail: e.target.value })} className={inputCls} placeholder="you@gmail.com" type="email" />
                </Field>
              </div>
            </Card>
          )}
        </div>

        {/* Right: extracted facts */}
        <div>
          {!p ? (
            <Card className="grain flex h-full min-h-[420px] flex-col items-center justify-center p-10 text-center">
              <div className="display text-3xl">Your facts will appear here</div>
              <p className="mt-2 max-w-md text-[14px] text-muted">Education, past companies, skills, projects, achievements, and products you&apos;ve built with. These are the only things Warmstart will ever say about you.</p>
            </Card>
          ) : (
            <Card className="fade-in p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <input value={p.name} onChange={(e) => update({ name: e.target.value })} className="display w-full bg-transparent text-3xl" placeholder="Your name" aria-label="Name" />
                  <div className="mt-1 flex flex-wrap gap-x-3 text-[13px] text-muted">
                    {p.email && <span>{p.email}</span>}
                    {p.location && <span>{p.location}</span>}
                    {p.links.slice(0, 2).map((l) => <span key={l}>{l}</span>)}
                  </div>
                </div>
                <Button variant="ember" onClick={() => router.push("/people")} data-testid="see-matches">
                  See my matches <ArrowRight size={14} />
                </Button>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Education" hint={`${p.education.length} found`}>
                  <ChipEditor values={p.education} onChange={(v) => update({ education: v })} placeholder="Add a school" />
                </Field>
                <Field label="Past companies" hint={`${p.companies.length} found`}>
                  <ChipEditor values={p.companies} onChange={(v) => update({ companies: v })} placeholder="Add a company" />
                </Field>
                <Field label="Skills" hint={`${p.skills.length} found`}>
                  <ChipEditor values={p.skills} onChange={(v) => update({ skills: v })} placeholder="Add a skill" />
                </Field>
                <Field label="Interests" hint="used to match sectors">
                  <ChipEditor values={p.interests} onChange={(v) => update({ interests: v })} suggestions={SECTOR_SUGGESTIONS.filter((s) => !p.interests.includes(s)).slice(0, 8)} placeholder="Add an interest" />
                </Field>
                <Field label="Products you've built with" hint="strong common ground">
                  <ChipEditor values={p.toolsUsed} onChange={(v) => update({ toolsUsed: v })} tone="ember" placeholder="e.g. Razorpay, Postman" />
                </Field>
                <Field label="Location">
                  <input value={p.location} onChange={(e) => update({ location: e.target.value })} className={inputCls} />
                </Field>
              </div>

              <div className="mt-6">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink-2">Projects</span>
                  <Button size="sm" variant="ghost" onClick={() => update({ projects: [...p.projects, { title: "New project", summary: "" }] })}>
                    <Plus size={13} /> Add
                  </Button>
                </div>
                <div className="space-y-2">
                  {p.projects.map((pr, i) => (
                    <div key={i} className="rounded-xl border border-line p-3">
                      <div className="flex items-center gap-2">
                        <input value={pr.title} onChange={(e) => update({ projects: p.projects.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} className="flex-1 bg-transparent font-medium" aria-label="Project title" />
                        <button aria-label="Remove project" onClick={() => update({ projects: p.projects.filter((_, j) => j !== i) })} className="text-muted hover:text-rose">
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <textarea value={pr.summary} onChange={(e) => update({ projects: p.projects.map((x, j) => (j === i ? { ...x, summary: e.target.value } : x)) })} rows={2} className="mt-1 w-full resize-y bg-transparent text-[13px] text-muted" aria-label="Project summary" />
                    </div>
                  ))}
                  {!p.projects.length && <div className="text-[13px] text-muted">No projects found. Add one; projects make the best hooks.</div>}
                </div>
              </div>

              <div className="mt-6">
                <div className="mb-2 text-[13px] font-medium text-ink-2">Achievements</div>
                <ChipEditor values={p.achievements} onChange={(v) => update({ achievements: v })} placeholder="e.g. Winner, XYZ Hackathon" />
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
