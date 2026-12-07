"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { cx } from "./ui";

const STEPS = [
  { href: "/background", label: "Background", n: 1 },
  { href: "/people", label: "People", n: 2 },
  { href: "/compose", label: "Review & send", n: 3 },
  { href: "/tracker", label: "Tracker", n: 4 },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="Warmstart home">
      <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-ink">
        <span className="h-2.5 w-2.5 rounded-full bg-ember" />
      </span>
      <span className="text-[17px] font-semibold tracking-tight">warmstart</span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { profile, outreach } = useStore();
  const drafts = Object.values(outreach).filter((o) => o.status === "draft").length;
  const done: Record<string, boolean> = {
    "/background": Boolean(profile),
    "/people": Object.keys(outreach).length > 0,
    "/compose": Object.values(outreach).some((o) => o.status !== "draft"),
    "/tracker": false,
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="ml-2 hidden flex-1 items-center justify-center gap-1 md:flex" aria-label="Workflow steps">
            {STEPS.map((s) => {
              const active = path.startsWith(s.href);
              return (
                <Link
                  key={s.href}
                  href={s.href}
                  className={cx(
                    "group flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium transition",
                    active ? "bg-ink text-paper" : "text-ink-2 hover:bg-line-2",
                  )}
                >
                  <span
                    className={cx(
                      "flex h-5 w-5 items-center justify-center rounded-full text-[11px]",
                      active ? "bg-ember text-white" : done[s.href] ? "bg-moss text-white" : "bg-line text-ink-2",
                    )}
                  >
                    {done[s.href] && !active ? "✓" : s.n}
                  </span>
                  {s.label}
                  {s.href === "/compose" && drafts > 0 && <span className={cx("rounded-full px-1.5 text-[11px]", active ? "bg-paper/20" : "bg-ember-soft text-ember-ink")}>{drafts}</span>}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Link href="/database" className={cx("rounded-full px-3 py-1.5 text-[13px] font-medium", path.startsWith("/database") ? "bg-line-2" : "text-ink-2 hover:bg-line-2")}>
              Database
            </Link>
          </div>
        </div>
        {/* mobile step nav */}
        <nav className="flex gap-1 overflow-x-auto border-t border-line px-4 py-2 md:hidden scrollbar-thin" aria-label="Workflow steps">
          {STEPS.map((s) => (
            <Link key={s.href} href={s.href} className={cx("shrink-0 rounded-full px-3 py-1 text-[12px] font-medium", path.startsWith(s.href) ? "bg-ink text-paper" : "bg-line-2 text-ink-2")}>
              {s.n}. {s.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
      <footer className="mx-auto max-w-7xl px-4 pb-10 text-[12px] text-muted sm:px-6">
        Built for the Proofr assignment. Your CV and outreach log stay in your browser. Test mode: emails only go to your own inbox.
      </footer>
    </div>
  );
}
