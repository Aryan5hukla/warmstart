"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { cx } from "./ui";

export function ChipEditor({
  values,
  onChange,
  placeholder = "Add…",
  suggestions = [],
  tone = "neutral",
}: {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  tone?: "neutral" | "ember";
}) {
  const [draft, setDraft] = useState("");
  const add = (v: string) => {
    const t = v.trim();
    if (!t || values.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    onChange([...values, t]);
    setDraft("");
  };
  const remaining = suggestions.filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()));
  return (
    <div>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-line bg-card px-2 py-1.5 focus-within:border-ink/40">
        {values.map((v) => (
          <span key={v} className={cx("inline-flex items-center gap-1 rounded-full py-0.5 pl-2.5 pr-1 text-[13px]", tone === "ember" ? "bg-ember-soft text-ember-ink" : "bg-line-2 text-ink-2")}>
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))} className="rounded-full p-0.5 hover:bg-black/5">
              <X size={12} />
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => draft && add(draft)}
          placeholder={values.length ? "" : placeholder}
          className="min-w-[120px] flex-1 bg-transparent px-1.5 py-1 text-[14px]"
        />
      </div>
      {remaining.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {remaining.slice(0, 10).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-dashed border-line px-2.5 py-0.5 text-[12px] text-muted hover:border-ink/30 hover:text-ink">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
