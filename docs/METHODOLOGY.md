# Warmstart: Methodology

Aryan Shukla · Proofr Founding Full-Stack Internship assignment · 7 December 2026

Tool: [hosted link / GitHub link] · Repository: [GitHub link]

## Approach

**The problem as I understood it.** A cold email to a founder fails for two reasons. It goes to the wrong person, or it says nothing that person cares about. The Mapped reference (watched from its landing page and product video only) solves this as a four-screen workflow: add your background, find people, review and send, track. The brief changed two things that matter. The pool had to be my own database of Indian startups, and the hardest part, finding founder emails, had to actually work on a real sample.

**What I built.** Warmstart is a Next.js app with the full flow:

1. **Background.** Upload a CV (PDF/DOCX/TXT) or paste text. A rule-based extractor pulls out education, past companies, skills, projects, achievements, interests, and *products you've built with*. You answer five short questions (roles, internship vs full-time, cities, stage, a one-line pitch) and can edit every extracted fact.
2. **Find the right people.** All 103 founders are ranked by an explainable score. Every point comes from a named signal, with your fact and their fact attached ("Both from IIT Kharagpur", "You've built with Sarvam AI", "Your 'InvestLens' project is close to their work").
3. **Profile view.** The founder's background, the full score breakdown, company details, why the company is in my database, sources, and the email finding with its evidence. "Re-verify live" re-runs DNS and SMTP on the spot.
4. **Review and send.** A short email built *only* from that common ground, in concise, warm or bold tones. Every sentence shows its source, and a truth check re-runs as you type. Sending is a test to yourself: SMTP in safe mode, or a prefilled Gmail draft to your own address.
5. **Track outreach.** A kanban board (awaiting reply, replied, meeting, closed) with notes, history, automatic follow-up reminders after 4 days, reply rate, and CSV export.
6. **Database.** The 47 startups, my scoring, sources, and the verification status of every founder email.

**From minimal brief to product.** I wrote down the one property that would make this better than a template mail-merge: *every claim in the email must be true and specific*. That decided the architecture. Facts are extracted into a structured profile. Matching produces structured "reasons". The composer turns only those reasons into sentences. A checker then verifies the final text against both records. Every later decision (rules over an LLM, showing provenance, the truth check, "best person per company") follows from that property. I built end to end first, then iterated on my own CV, which surfaced real bugs (lines wrapped by PDF extraction splitting projects apart, the shared college repeated twice in one email). Each fix got a test.

## Data sourcing

**How many and what.** 47 Indian startups and 103 founders and CTOs, in `src/data/startups.json`. Each record has domain, one-liner, sectors, stage, city, founding year, team size, stack, roles hired for, founders (role, education, previous companies, short bio), my curation scores, a one-line reason it's in the list, and source URLs.

**Sources.** Company About and team pages, Y Combinator's public company directory (for the YC alumni among them: Razorpay, Meesho, Zepto, Leena AI, Giga, SigNoz, Emergent), public GitHub organisations for open-source companies (Hasura, Appsmith, ToolJet, Plane, SigNoz, Frappe, Juspay/Hyperswitch, Composio), and Wikipedia for the larger companies. I didn't scrape LinkedIn or any site against its terms. Where I wasn't confident about a founder's education or previous employer, I left the field empty rather than guess. A wrong "we both went to X" email is worse than no email.

**How I chose the ones I'd want to work at.** I'm a full-stack and AI engineer finishing my B.Tech in Delhi NCR, so I started from where my skills create leverage: AI and agent infrastructure (Sarvam, Composio, Emergent, Giga, Nurix, Simplismart, Smallest.ai, Gnani, Krutrim), developer tools and open source (Postman, Hasura, BrowserStack, LambdaTest, Appsmith, ToolJet, Plane, SigNoz, Frappe), product-led fintech (Razorpay, Zerodha, Groww, smallcase, Juspay, CRED, Jar), plus a few deep-tech and consumer companies with unusual engineering problems (Skyroot, Pixxel, Ather, Ultrahuman). I added NCR companies (LambdaTest, Physics Wallah, Leena AI, Spinny) because location matters for an intern. I scored each company 1–5 on four axes and weighted them for an early-career engineer:

| Axis | Weight | Question |
|---|---|---|
| Engineering culture | 30% | Do engineers own hard, real problems? (Open source, technical blog, in-house infra) |
| Learning | 30% | Will I grow fastest here? |
| Founder access | 25% | Will a thoughtful email actually reach a founder? (Smaller teams score higher) |
| Growth | 15% | Funding, traction, runway |

The score feeds ranking as a small baseline (up to 10 of roughly 70 points). Common ground always dominates, so a great match at a good company beats a weak match at a famous one.

**How I'd scale it.** Start from the DPIIT-recognised startup list and YC's directory for the company universe. Use the MCA company registry (directors' names) to get *founders*, which is public and official. Enrich from company sites, GitHub orgs, and Product Hunt makers. Then re-run the same email pipeline. A weekly job re-checks hiring pages and funding news to keep "hiring for" fresh.

## Email-finding method

**The pipeline** (`src/lib/server/emailFinder.ts`, batch runner `scripts/find-emails.ts`). It uses free tools only.

1. **MX lookup (DNS).** Does the domain take mail, and who hosts it? Of the 47 domains, 41 are on Google Workspace, 3 on Microsoft 365, 1 on Zoho, 1 on FortiMail, and 1 self-hosted.
2. **Public evidence.** Crawl the company's own homepage, About, Contact and Team pages and `/.well-known/security.txt` (robots.txt respected). For technical founders, also read public GitHub commit metadata. *Only addresses on the company's domain are kept*, never personal Gmail addresses.
3. **Candidate generation.** Ten patterns (first@, first.last@, firstlast@, flast@ …), ordered by a prior. Indian names need care: in "Rishikesh SR", "Nishchay AG" and "Thiyagarajan T" the trailing capitals are initials, not surnames.
4. **SMTP RCPT handshake.** Connect to the MX on port 25, send `EHLO`, `MAIL FROM:<>`, then `RCPT TO` for each candidate, then `QUIT` **before `DATA`**. The server says whether it would accept mail for that mailbox. **No email is ever sent.** There's one session per founder, 1.2 s between founders, and a 10 s per-domain limit on the live endpoint.
5. **Catch-all detection.** A random address is probed in the same session. If it's accepted, the server accepts everything, SMTP can't confirm a specific person, and the result falls back to evidence plus prior and is labelled "likely".
6. **Reading the reply text, not just the code.** This was the most important discovery. A `550` can mean opposite things:
   - `550 5.1.1 … does not exist`: the mailbox doesn't exist. This is a real negative.
   - `550 5.7.1 … Client host [our IP] blocked using Spamhaus`: Microsoft 365 refuses to talk to a residential IP at all. That says *nothing* about the mailbox. My first version marked those founders "invalid", which was wrong. They are now "likely: unverifiable from this network".
   - **Zoho side-channel:** for unknown mailboxes Zoho answers `5.1.1 User does not exist`, but for *real* protected mailboxes it answers `554 5.7.1 Mail rejected due to antispam policy`. When the random probe gets 5.1.1 and one candidate gets a policy reject, that candidate exists.
7. **Alternate domains.** If every pattern is rejected, retry on known staff domains (e.g. zoho.com → zohocorp.com).
8. **Confidence and privacy.** First-name-only matches at 500+ person companies are capped at 75% confidence, because a namesake could own `vivek@`. The repo stores only the *pattern*, status, confidence and evidence, never the address. The app rebuilds the address on screen from the pattern, and my own IP is scrubbed from stored SMTP texts.

**Results on the real sample: all 103 founders, run on 7 Dec 2026.**

| Result | Founders | Meaning |
|---|---|---|
| Verified | **52 (50%)** across 23 companies | Server rejects unknown mailboxes, and accepted this one |
| Likely | 48 | Catch-all domain (19 of 47 domains), Microsoft 365 IP block (8 founders), or Zoho policy signal |
| Not found | 3 | Every common pattern rejected by a non-catch-all server (founders known by an initial; they likely use a nickname) |

The most useful finding: **50 of the 52 verified addresses use `first@domain`**. At Indian startups that is overwhelmingly the founder convention. That turns the prior for catch-all domains from a guess into an evidence-based estimate.

**How I'd check that they work beyond SMTP.** (a) Run the verifier from a VPS with a clean static IP and proper reverse DNS, which removes the Microsoft 365 blocks. (b) For catch-all domains, use the public evidence trail (site, GitHub, press releases, conference speaker pages) and, when it matters, a catch-all scoring service. (c) Treat the first real send as the final verification: a hard bounce (5.1.1 in the DSN) feeds back into the pattern table for that domain, so every bounce improves every future lookup at that company.

**Cost per 1,000 founders.**

| Approach | Cost per 1,000 founders | Notes |
|---|---|---|
| **This pipeline** (VPS with port 25, ~$5–6/month) | **≈ $0.50–3** | DNS free, SMTP free, GitHub free. About 1,000 founders an hour on one IP at a polite rate. Cost is mostly the VPS amortised over volume |
| + paid catch-all resolution for the ~40% on catch-all domains | +$2–5 | Only needed where SMTP can't answer |
| Typical paid finder + verifier APIs | ≈ $30–100 | Ballpark from public per-credit pricing; varies by plan |

At scale, the real costs are IP reputation (rotate a small pool of warmed IPs and respect per-provider rate limits) and freshness (re-verify every 60–90 days, because founders change companies).

## Matching and personalisation

**Matching** (`src/lib/match.ts`) is an additive, explainable score squashed to 0–100. The signals and their maximum points:

| Signal | Points | Example |
|---|---|---|
| Same school | 30 (6 for the same IIT/NIT/IIIT system) | Both from IIT Kharagpur |
| Same past company | 28 | Both worked at Flipkart |
| You've built with their product | 22 inside a project, 11 if only listed as a tool | You integrated Sarvam AI's voice APIs into a project |
| A project resembling what they build | up to 16 (TF-IDF cosine between your projects and their description) | Your servicing agent ↔ Giga's support voice agents |
| Stack overlap | 4 per exact skill, 2 per related one, max 18 | React, Node.js, Go |
| Sector interest | 6 each, max 18 | AI agents, voice AI |
| Role, city (NCR counts as one cluster), stage | 8 / 8 (5 for nearby) / 5 | Hires full-stack engineers; Gurugram is near Noida |
| Founder accessibility | 4 | The CTO for engineering asks; the CEO at a small team |
| My curation score | up to 10 | Baseline company quality |

"Best person per company" (on by default) shows one founder per startup, so the list is 47 decisions instead of 103.

**Keeping every email true** (`src/lib/compose.ts`):

- The composer never free-writes. Each sentence is generated from one structured fact: a match reason or a profile field. Specific hooks (school, company, product, project) always beat generic ones (sector, city), whatever their weight.
- The UI shows the source of every sentence ("Match: Both from IIT Kharagpur", "Profile: project 'InvestLens'").
- **The truth check** re-scans the edited email for any school or company that appears in neither your profile nor the founder's record, for fake familiarity ("as we discussed"), and for length over 150 words. It caught "I interned at Google" and "as we discussed" in my browser test.
- Emails are short (about 90–120 words): greeting, who you are, one specific hook, one line of proof, one clear ask (a 15-minute chat about a specific role), and a signature with your links.
- An optional rewrite with a **local open-source model** (Ollama, e.g. Llama 3.2 3B) gets a prompt that forbids new facts, and its output goes through the same truth check.

## Tools and AI used

- **Claude Code (agentic coding)** to scaffold, write and iterate the codebase, tests and docs. I directed the architecture, reviewed the output, and tested every flow in a real browser.
- **No hosted LLM at runtime, and no API keys.** Extraction, ranking and drafting are deterministic code. That was a deliberate choice for cost, speed and truthfulness, not a limitation of the time I had.
- **Optional local open-source model:** Ollama (Llama 3.2 3B or any local model) for the "Polish" button.
- **Free tools:** Node's `dns` and raw `net` sockets (MX lookup and SMTP handshake), `unpdf` and `mammoth` (CV text), `nodemailer` (test sends), the GitHub public API, and Vitest.
- The Mapped landing page and video as the workflow reference only. No sign-up, nothing copied.

## Tech stack and architecture

```
Browser (Next.js client)                       Server (Next.js API routes, Node)
┌──────────────────────────────┐               ┌───────────────────────────────────┐
│ Background → People → Profile│  CV file ───▶ │ /api/parse-cv   unpdf/mammoth →   │
│ → Review & send → Tracker    │               │                 rule extractor    │
│                              │               │ /api/find-email DNS MX + site +   │
│ match.ts   (ranking)         │  ◀─ profile ─ │                 SMTP RCPT probe   │
│ compose.ts (grounded drafts  │               │ /api/send       nodemailer, SAFE  │
│            + truth check)    │               │                 MODE → your inbox │
│ localStorage (profile, log)  │               │ /api/polish     local Ollama (opt)│
└──────────────────────────────┘               │ /api/status     what's configured │
        ▲ startups.json + email-findings.json  └───────────────────────────────────┘
        └──── built by scripts/find-emails.ts (batch, port 25)
```

- **Next.js 15 + TypeScript + Tailwind v4.** The UI and the API ship as one deployable unit, with types shared end to end. Static pages for everything except the five API routes.
- **Ranking and drafting run in the browser.** They're instant, cost nothing on the server, and the user's CV facts stay on their device. The CV file itself is only parsed in memory and never stored.
- **localStorage instead of a database** for the profile and outreach log. It's a single-user tool for now, so no server state means no hosting cost and no personal data held by me. A real product would move this to Postgres with auth.
- **Email discovery is a batch job plus a live endpoint**, because live SMTP needs outbound port 25, which serverless hosts block.
- **Tests:** 28 Vitest unit and integration tests, including a fake SMTP server (proves the probe never sends DATA and that safe mode redirects to the test inbox) and a mock Ollama server.

## Costs

- **To run the tool today: ₹0.** The UI, ranking and drafting work on a free hosting tier. There are no model or API costs. Test sends go through your own Gmail.
- **Email discovery today: ₹0.** Run from a laptop: 103 founders took about 6 minutes.
- **At scale (10,000 users, 10,000 founders):**
  - Hosting: free tier to about $20/month (the heavy logic runs client-side).
  - Discovery and re-verification: one or two VPS IPs, about $10–20/month, so roughly $1–2 per 1,000 founders per refresh.
  - Optional catch-all resolution: about $2–5 per 1,000.
  - Optional LLM polish: $0 on-device; about $0.10–0.30 per 1,000 emails with a small hosted open model.
  - **Sending is the user's own Gmail/Outlook (OAuth), so there is no sending infrastructure to pay for**, and the user's deliverability isn't pooled with anyone else's.

## Limitations and trade-offs

- **The database is hand-curated, not crawled.** I chose 47 companies I'd genuinely want to work at, with accurate founder data, over 1,000 thin rows. Some founder fields are blank on purpose where I couldn't confirm them. Scaling plan above.
- **Rules over an LLM for extraction.** They're instant, free and never hallucinate, but they miss unusual CV layouts (scanned PDFs need pasted text). The editable profile covers that gap.
- **Template-based composer.** The emails are true and specific but less varied than an LLM's. Variation comes from tone, multiple phrasings and different hooks. The optional local-LLM polish adds fluency without the risk.
- **48 founders are "likely", not "verified".** 19 domains are catch-all, and Microsoft 365 blocks residential IPs (fixable from a clean VPS IP). I chose to label these honestly instead of inflating the verified count.
- **Live verification doesn't work on serverless hosts** (port 25 is blocked). There the app shows the stored batch result.
- **Single user, data in the browser.** No accounts, no sync, and no reply detection. Replies are logged by hand in the tracker.
- **Safe mode can't be disabled from the UI.** That's deliberate: the assignment forbids emailing real founders.
- **What I cut:** Gmail OAuth sending, automatic reply detection, follow-up sequences, and a crawler for the database.

## Beyond the product

**What I'd add to the reference workflow.**

- **Proof-of-work attachments.** For each founder, suggest the one project or repo of yours most relevant to their product, and generate a 3-line "what I'd build for you in week one" note from their public roadmap and changelog. Founders reply to evidence, not adjectives.
- **Warm paths before cold ones.** Detect second-degree routes (same college batch, same ex-employer, a shared open-source repo) and suggest asking for an intro first, falling back to cold.
- **Timing signals.** Rank up founders whose company just raised, posted a job, or shipped a launch. Those are the weeks they read cold email.
- **Reply detection and sequences** via Gmail OAuth (read-only, label-scoped), with one polite follow-up on day 4 and stop on reply. The tracker already models this.
- **A "would a founder reply to this?" score** trained on real outcomes (reply or no reply) from users who opt in. That's the data moat.

**How I'd engineer it to scale.**

- Postgres (Supabase) for users, outreach and an enriched company and founder graph. A queue (e.g. BullMQ) for discovery and verification jobs. A small pool of warmed VPS IPs dedicated to SMTP checks, with per-provider rate limits and backoff.
- A domain pattern table: once one founder at a domain is verified, every colleague at that domain becomes a one-probe lookup, and bounces from real sends update it.
- Keep ranking and drafting deterministic and client-side (cheap, private, explainable). Use an LLM only where it adds value (rephrasing, summarising a founder's recent posts), always behind the truth check.
- Compliance by design: send from the user's own mailbox, add an opt-out line, keep a suppression list, and never sell or expose emails. Founders should be glad the tool exists.

**How I'd shape its direction as founder or product owner.** The cold email is just the surface. The product is *matching people to the right opportunity with proof*. For Proofr's community, the same engine runs in both directions. Candidates find the founders they're best placed to help, and companies get a ranked, explainable shortlist of community members with verified common ground and proof of work. I'd measure success by replies and meetings per email sent, not by emails sent. I'd launch inside one community (engineering students in NCR), tune the matching on real reply data, then open the company side as the B2B product.
