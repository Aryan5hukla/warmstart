# Warmstart

**Cold emails to Indian startup founders, made warm.**

Upload your CV. Warmstart pulls out the facts about you, ranks 100+ founders at 47 hand-picked Indian startups by the common ground you actually share with them, and writes a short email around that common ground. Every sentence links back to the fact it came from, and a truth check flags anything that isn't backed by your profile or the founder's record. Founder emails are found and checked with DNS and SMTP only. No paid APIs, no API keys.

Built for the Proofr founding full-stack internship assignment. Mapped (mpped.com) was the workflow reference only.

Methodology: [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md).

## The flow

| Step | What happens |
|---|---|
| **1. Background** | Upload a PDF/DOCX/TXT CV, or paste text. A rule-based extractor pulls out name, education (canonicalised, e.g. "Indian Institute of Technology, Kharagpur" becomes IIT Kharagpur), companies, skills, projects, achievements, interests, and products you've built with. You answer a few questions (roles, cities, stage, a one-line pitch) and can edit every fact. |
| **2. People** | Every founder gets an explainable score from named signals: same school, same past company, you've built with their product, a project of yours resembling what they build (TF-IDF cosine), stack overlap, sector interest, role fit, city, stage, founder accessibility, and my curation score for the company. Filter it, or keep "best person per company" on. |
| **Profile** | The founder's background, the full score breakdown (your fact next to their fact), company details, why the company is in the database, sources, and the email finding with its evidence. "Re-verify live" re-runs MX and SMTP on the spot. |
| **3. Review & send** | The grounded draft comes in concise, warm or bold tones. Edit it and the truth check re-runs as you type. "Send test to myself" goes through SMTP in **safe mode**, which redirects every email to your own inbox. "Open in Gmail" does the same without any server credentials. An optional "Polish" button uses a local open-source model (Ollama). |
| **4. Tracker** | A kanban of Awaiting reply, Replied, Meeting and Closed, with notes, per-contact history, follow-up reminders 4 days after sending, reply-rate stats and CSV export. |
| **Database** | All 47 startups with my scores, founders, sources, and email-verification status, plus an explanation of the email pipeline. |

## Run it

```bash
# from the repo root
npm install
npm run dev          # http://localhost:3000
```

Optional: `cp .env.example .env.local` and fill in SMTP to turn on "Send test to myself". A Gmail App Password works. `TEST_RECIPIENT` is where every email is redirected.

```bash
npm test             # 28 unit + integration tests (fake SMTP server, mock Ollama)
npm run typecheck
npm run find-emails  # re-run founder email discovery over the whole database (needs outbound port 25)
npm run find-emails -- sarvam   # only startups whose id matches
```

## Founder emails: how they're found and checked

`src/lib/server/emailFinder.ts` and `scripts/find-emails.ts`:

1. **MX lookup** (DNS). Does the domain receive mail, and who hosts it: Google Workspace, Microsoft 365 or Zoho?
2. **Public evidence.** Crawls the company's own site and `/.well-known/security.txt` (respecting robots.txt), plus public GitHub commits for technical founders. Only addresses on the company's own domain are kept, never personal ones.
3. **Candidates.** `first@`, `first.last@`, `flast@` and 7 more, ordered by a prior of how Indian founders tend to set up their mail. Trailing initials such as "Rishikesh SR" and "Nishchay AG" are not treated as surnames.
4. **SMTP RCPT handshake.** Connects to the MX on port 25 and sends `EHLO`, `MAIL FROM:<>`, then `RCPT TO` for each candidate, then `QUIT` **before `DATA`**. No email is ever sent.
5. **Catch-all detection.** A random address is probed in the same session. If the server accepts it, the domain accepts everything, so the finder falls back to evidence plus priors and says so.
6. **Reading the reply text, not just the code.** `5.1.1` means no such user. `5.7.1 … Spamhaus` means the server is blocking *our IP*, which says nothing about the mailbox. Microsoft 365 blocks residential IPs this way, so those founders are marked "likely" instead of being wrongly marked "invalid". Zoho returns a policy rejection for mailboxes that *exist* and `5.1.1` for ones that don't, and the finder uses that difference as a signal.
7. **Alternate domains.** If every pattern is rejected, the finder retries on known staff domains (e.g. `zoho.com` → `zohocorp.com`).

**Result on the real sample (all 103 founders):** see the Database page. Most of these companies use Google Workspace, which rejects unknown mailboxes, so a `250` there is a real verification.

**Privacy:** `src/data/email-findings.json` (committed) stores only the *pattern*, status, confidence and evidence. Raw addresses are never committed (`private/` is gitignored). The app rebuilds the address on screen from the pattern.

**Cost per 1,000 founders:** about $0.50–$3. That's a $5–6/month VPS with port 25 open and a clean IP, plus free DNS and GitHub. Paid finder APIs cost roughly $30–$100 for the same volume. The methodology doc has the details.

## Stack

- **Next.js 15 (App Router) + TypeScript + Tailwind v4.** One deployable unit: UI plus API routes.
- **unpdf / mammoth** for CV text extraction, server-side, and nothing is stored.
- **Rule-based extractor + explainable scorer + template composer.** Deterministic, instant, free, and it never invents facts.
- **Node `dns` + raw `net` sockets** for MX lookup and the SMTP handshake. **nodemailer** for test sends.
- **localStorage** for the profile and outreach log. Your data stays in your browser and the app needs no database to host.
- **Optional Ollama** (e.g. `llama3.2:3b`) to rephrase drafts. The prompt forbids new facts and the truth check re-verifies the output.
- **Vitest** for tests, including a fake SMTP server and a mock Ollama server.

```
src/
  app/                 pages: / background people people/[id] compose tracker database
  app/api/             parse-cv · find-email · send · status · polish
  lib/extract.ts       CV → Profile (rule-based)
  lib/match.ts         explainable ranking
  lib/compose.ts       grounded email composer + truth check
  lib/names.ts         name parsing + email patterns
  lib/server/          email finder/verifier, env config
  data/startups.json   the database (47 startups, 103 founders, sources)
  data/email-findings.json  verification results (patterns only)
scripts/find-emails.ts batch discovery + verification
tests/                 vitest suites
```

## Hosting note

The UI, ranking, drafting and tracker run on any Node host (Vercel is fine). The **live** SMTP check needs outbound port 25, which serverless platforms block. On those hosts the profile shows the stored batch result, and live re-verification falls back to pattern evidence. Run the batch locally or on a small VPS.

## Safety

- Real founders are never emailed. Safe mode is on by default: every send goes to `TEST_RECIPIENT`, with the intended address in the subject line and an `X-Warmstart-Intended-Recipient` header.
- The SMTP checks disconnect before `DATA`, are rate-limited (1.2 s between founders in the batch, 10 s per domain on the live endpoint), and run once per founder.
- The crawler respects robots.txt and only reads a company's own public pages.
- No API keys are in the repo. `.env.local` is gitignored.
