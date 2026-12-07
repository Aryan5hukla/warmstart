"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "ghost" | "ember";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink-2 border border-ink",
  ember: "bg-ember text-white hover:brightness-95 border border-ember",
  secondary: "bg-card text-ink border border-line hover:border-ink/30",
  ghost: "text-ink-2 hover:bg-line-2 border border-transparent",
};

export function Button({ variant = "secondary", size = "md", className, ...props }: ComponentProps<"button"> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap",
        size === "sm" ? "h-8 px-3 text-[13px]" : size === "lg" ? "h-12 px-6 text-[15px]" : "h-10 px-4 text-sm",
        VARIANTS[variant],
        className,
      )}
    />
  );
}

export function LinkButton({ variant = "secondary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  return (
    <Link
      {...props}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-full font-medium transition whitespace-nowrap",
        size === "sm" ? "h-8 px-3 text-[13px]" : size === "lg" ? "h-12 px-6 text-[15px]" : "h-10 px-4 text-sm",
        VARIANTS[variant],
        className,
      )}
    />
  );
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cx("rounded-2xl border border-line bg-card", className)} />;
}

type Tone = "neutral" | "ember" | "moss" | "amber" | "sky" | "rose" | "ink";
const TONES: Record<Tone, string> = {
  neutral: "bg-line-2 text-ink-2 border-line",
  ember: "bg-ember-soft text-ember-ink border-ember/20",
  moss: "bg-moss-soft text-moss border-moss/20",
  amber: "bg-amber-soft text-amber border-amber/20",
  sky: "bg-sky-soft text-sky border-sky/20",
  rose: "bg-rose-soft text-rose border-rose/20",
  ink: "bg-ink text-paper border-ink",
};

export function Badge({ tone = "neutral", className, children, title }: { tone?: Tone; className?: string; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={cx("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-5", TONES[tone], className)}>
      {children}
    </span>
  );
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

const AVATAR_BG = ["#f4d9cc", "#d9e8dc", "#dde4f2", "#f1e4c8", "#ecdbe6", "#d8e9ec"];
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  let h = 0;
  for (const c of name) h = (h * 17 + c.charCodeAt(0)) >>> 0;
  return (
    <div
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full font-semibold text-ink-2"
      style={{ width: size, height: size, background: AVATAR_BG[h % AVATAR_BG.length], fontSize: size * 0.36 }}
    >
      {initials(name)}
    </div>
  );
}

export function ScoreRing({ score, size = 48 }: { score: number; size?: number }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 75 ? "var(--ember)" : score >= 55 ? "var(--amber)" : "var(--muted)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`Match score ${score}/100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth={4} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={4} fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold tabular-nums">{score}</span>
    </div>
  );
}

export function SectionTitle({ eyebrow, title, sub, right }: { eyebrow?: string; title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.14em] text-ember">{eyebrow}</div>}
        <h1 className="display text-4xl leading-[1.05] sm:text-5xl">{title}</h1>
        {sub && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Empty({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <Card className="grain flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <div className="display text-3xl">{title}</div>
      {sub && <p className="max-w-md text-sm text-muted">{sub}</p>}
      {action}
    </Card>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium text-ink-2">{label}</span>
        {hint && <span className="text-[12px] text-muted">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

export const inputCls = "w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-[14px] placeholder:text-muted/70 focus:border-ink/40 transition";
