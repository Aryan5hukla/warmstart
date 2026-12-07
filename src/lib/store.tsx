"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { PEOPLE, STARTUPS } from "./data";
import { rankPeople } from "./match";
import type { Match, Outreach, OutreachStatus, Profile } from "./types";
import { emptyProfile } from "./extract";
import { addDays } from "./time";

/**
 * Client-side store persisted to localStorage. The user's CV facts and outreach
 * log never leave their browser (privacy + zero hosting cost); only the CV file
 * itself is sent once to /api/parse-cv for text extraction and is not stored.
 */

const KEY = "warmstart:v1";

export interface Settings {
  myEmail: string;
  tone: "concise" | "warm" | "bold";
}

interface State {
  profile: Profile | null;
  outreach: Record<string, Outreach>;
  shortlist: string[];
  settings: Settings;
}

const initial: State = { profile: null, outreach: {}, shortlist: [], settings: { myEmail: "", tone: "concise" } };

interface Ctx extends State {
  ready: boolean;
  matches: Match[];
  setProfile: (p: Profile | null) => void;
  upsertOutreach: (o: Outreach) => void;
  setStatus: (id: string, status: OutreachStatus, note?: string) => void;
  removeOutreach: (id: string) => void;
  toggleShortlist: (id: string) => void;
  setSettings: (s: Partial<Settings>) => void;
  resetAll: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);

export { addDays };

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<State>;
        setState({ ...initial, ...parsed, profile: parsed.profile ? { ...emptyProfile(), ...parsed.profile } : null, settings: { ...initial.settings, ...parsed.settings } });
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  }, [state, ready]);

  const matches = useMemo(() => (state.profile ? rankPeople(state.profile, PEOPLE, STARTUPS) : []), [state.profile]);

  const setProfile = useCallback((p: Profile | null) => setState((s) => ({ ...s, profile: p })), []);
  const upsertOutreach = useCallback((o: Outreach) => setState((s) => ({ ...s, outreach: { ...s.outreach, [o.id]: o } })), []);
  const setStatus = useCallback((id: string, status: OutreachStatus, note?: string) => {
    setState((s) => {
      const o = s.outreach[id];
      if (!o) return s;
      const now = new Date().toISOString();
      const next: Outreach = {
        ...o,
        status,
        sentAt: status === "sent" && !o.sentAt ? now : o.sentAt,
        followUpAt: status === "sent" ? addDays(now, 4) : status === "draft" ? undefined : o.followUpAt && ["replied", "meeting", "not_interested"].includes(status) ? undefined : o.followUpAt,
        history: [...o.history, { status, at: now, note }],
      };
      return { ...s, outreach: { ...s.outreach, [id]: next } };
    });
  }, []);
  const removeOutreach = useCallback((id: string) => setState((s) => {
    const { [id]: _drop, ...rest } = s.outreach;
    void _drop;
    return { ...s, outreach: rest };
  }), []);
  const toggleShortlist = useCallback((id: string) => setState((s) => ({ ...s, shortlist: s.shortlist.includes(id) ? s.shortlist.filter((x) => x !== id) : [...s.shortlist, id] })), []);
  const setSettings = useCallback((p: Partial<Settings>) => setState((s) => ({ ...s, settings: { ...s.settings, ...p } })), []);
  const resetAll = useCallback(() => setState(initial), []);

  const value: Ctx = { ...state, ready, matches, setProfile, upsertOutreach, setStatus, removeOutreach, toggleShortlist, setSettings, resetAll };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore outside provider");
  return c;
}
