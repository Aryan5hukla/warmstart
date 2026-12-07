export interface Founder {
  name: string;
  role: string;
  education: string[];
  companies: string[];
  bio: string;
}

export interface Startup {
  id: string;
  name: string;
  domain: string;
  altDomains?: string[];
  oneLiner: string;
  sectors: string[];
  stage: string;
  city: string;
  founded: number;
  teamSize: string;
  stack: string[];
  hiringFor: string[];
  curation: { engineering: number; growth: number; learning: number; access: number };
  why: string;
  sources: string[];
  founders: Founder[];
}

/** A founder flattened together with their company. */
export interface Person extends Founder {
  id: string; // `${startupId}--${slug(name)}`
  startup: Startup;
}

export interface Project {
  title: string;
  summary: string;
}

export interface Profile {
  name: string;
  email: string;
  phone: string;
  links: string[];
  headline: string;
  education: string[];
  companies: string[];
  skills: string[];
  interests: string[];
  projects: Project[];
  achievements: string[];
  /** Products / companies the user has built with (e.g. "Sarvam AI", "Postman"). */
  toolsUsed: string[];
  location: string;
  // Answers to the onboarding questions
  targetRoles: string[];
  preferredCities: string[];
  preferredStages: string[];
  lookingFor: string; // e.g. "Internship" | "Full-time"
  pitch: string; // one line about themselves
}

export type ReasonKind =
  | "school"
  | "company"
  | "product"
  | "project"
  | "stack"
  | "sector"
  | "role"
  | "city"
  | "stage"
  | "access"
  | "quality";

export interface Reason {
  kind: ReasonKind;
  weight: number;
  text: string; // short chip text shown in UI
  userFact?: string; // the fact from the user's profile
  theirFact?: string; // the fact from the founder/startup record
}

export interface Match {
  person: Person;
  score: number; // 0-100
  reasons: Reason[];
}

export type EmailStatus = "verified" | "likely" | "unverifiable" | "invalid" | "unchecked";

export interface EmailFinding {
  personId: string;
  domain: string;
  /** domain the pattern applies to (may be an alternate company domain) */
  emailDomain?: string;
  pattern: string | null; // e.g. "{first}", "{first}.{last}"
  status: EmailStatus;
  confidence: number; // 0-1
  mxProvider: string | null;
  catchAll: boolean | null;
  evidence: string[];
  checkedAt: string;
}

export type OutreachStatus = "draft" | "sent" | "replied" | "meeting" | "no_reply" | "not_interested";

export interface OutreachEvent {
  status: OutreachStatus;
  at: string;
  note?: string;
}

export interface Outreach {
  id: string; // personId
  personId: string;
  to: string;
  subject: string;
  body: string;
  status: OutreachStatus;
  createdAt: string;
  sentAt?: string;
  followUpAt?: string;
  notes: string;
  history: OutreachEvent[];
}
