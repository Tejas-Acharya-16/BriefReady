# BriefReady

Paste a vague client request. Get a draft brief where every line is the client's own words, quoted, or says "To be confirmed". Then paste the client's reply, and the brief updates the same way.

Built for CodeElitePune, Round 3 (The Final Build). Team: Late Smashers. AI-assisted build, disclosed in `DISCLOSURE.md`.

- Live link: **https://briefready-chi-opal.vercel.app** (nothing to sign in to; a sample is already pasted and analysed)
- Source: this repository (public)
- Test it on a real request you received: **https://briefready-chi-opal.vercel.app/test-it** (about 3 minutes, nothing is sent)

## 60 seconds, for a judge

1. Open **https://briefready-chi-opal.vercel.app**. A sample request is already analysed: read the Brief tab.
2. Press **1. Client reply**: a pasted answer fills the brief, and vague answers stay Unclear.
3. Press **2. Contradictions**: two dates and two budgets, both quotes side by side.
4. Press **3. Change check**: a later message is marked changed, new, covered or vague.
5. Open **Check the checks** and try to make the app accept a made-up line.
6. Numbers and how they were measured: **/assurance** and `TESTING.md`. Smart (AI) mode is off on the live site.

| First screen (phone) | Contradictions | Change check |
|---|---|---|
| <img src="docs/screens/phone-first.jpg" width="220" alt="Phone first screen with the three guide buttons"> | <img src="docs/screens/laptop-conflicts.jpg" width="300" alt="Two deadline dates and two budgets side by side"> | <img src="docs/screens/laptop-changes.jpg" width="260" alt="A later message marked changed and new"> |

Paste a WhatsApp chat export and the app asks which sender is the client, then uses only their words (`docs/screens/phone-whatsapp.jpg`). More screenshots, phone and laptop, in `docs/screens/` (Brief, Replies, Conflicts, Changes, Test it). All taken from the running app on this commit.

## What a judge can do in three minutes, alone

1. **Brief**. Read the draft brief. Lines are **Confirmed** (concrete, in the client's words), **Unclear** (said, but vague or hedged) or **Missing** (never said). Hover a line and the exact words light up in the request. Edit, add or remove any line. **Copy brief** or **Download .md**.
2. **Questions**. The most important questions first, vague wording quoted back. **Copy as a message to the client** gives text for an email. Nothing is ever sent from the app.
3. **Replies** (improvement 1, answer-back loop). Paste the client's answers, for example `1. 28 January 2027` and `2. 5 pages: Home, About, Services, Gallery, Contact`. Each answer is matched to its question and checked the same four ways as the request. A concrete answer confirms the line and shows the reply quote. A vague answer ("soon", "as discussed") keeps it Unclear and the question comes back sharper. If the match is wrong, change it in the dropdown.
4. **Conflicts** (improvement 2). Paste a request that contradicts itself, such as "We want 5 pages. Pages: Home, About, Services, Gallery, Contact, Blog, FAQ." Both quotes show side by side, the line stops being Confirmed, and one question is added. A reply that settles the point clears the flag.
5. **Changes** (improvement 3). Press **Freeze as agreed**, then paste a later message such as "Can we move the launch to 5 April 2027? Also add a gift card page. Make it more modern." Each ask is marked: already covered, changes a Confirmed line (old and new quote side by side), new, or too vague to judge. A message that only repeats the brief changes nothing.
6. **Check the checks** and **/assurance** show the safety checks and the measured numbers.

Everything is saved in your browser only (**Clear saved data** removes it). Refreshing keeps your edits, replies and the frozen brief.

## How it works

![The model proposes, code decides: inputs, proposer, four checks, and the refusal path back to the client](docs/screens/architecture.png)

```
request -> mask emails/phones -> PROPOSE -> VERIFY (four checks, in code) -> brief
reply   -> parse answers ------> PROPOSE -> VERIFY (same four checks)   -> brief (merged)
request + replies -> claims (dates, amounts, pages, people) -> conflict flags
agreed brief + new message -> claims + clauses -> change-request check
```

- Nine decisions are tracked: what is built, pages, features, content owner, look and feel, deadline, what "done" means, approver, budget and limits.
- A proposer (rules or model) can only *propose* a line with a quote. Plain code decides what survives (G1 the quote is word for word in the text, G2 wording is concrete, G3 numbers and dates were written by the client, G4 the quote is about this decision). A brief line always shows the client's quote, never the proposer's wording.
- A reply never silently replaces a Confirmed line. Contradictions are flagged, and every quote shown is cut from the client's own text.
- **Rules-only mode** runs entirely in the browser with no network call. **Smart mode** adds an AI model as a second proposer when a key is set on the server; its output goes through the same four checks. If it fails, the app falls back to rules-only and says so on screen. The live site currently runs rules-only (no key set), so it does not show a Smart switch.
- No database, no accounts, no analytics, no cookies. The server stores nothing and does not log request text. The browser keeps your work in `localStorage` only.

The parts of this idea already exist elsewhere; `docs/WHY_DIFFERENT.md` lists the closest tools, what is not new, and what we cannot claim.

More: `ARCHITECTURE.md`, `TESTING.md`, `ROADMAP.md`, `DISCLOSURE.md`.

## Run it from a clone

Checked by doing it (MEASURED, 16 Dec 2026, Windows 11, Node 24): a fresh `git clone` at commit `c7a7450`, `npm install` (21 s), then 173 unit tests passed, typecheck clean, build passed, 46 browser tests passed, eval matched, and `npm run dev` served the app.

```bash
git clone https://github.com/Tejas-Acharya-16/BriefReady.git
cd BriefReady
npm install
npm run dev          # http://localhost:3000, rules-only
```

```bash
npm test                         # unit + server tests (vitest)
npm run build && npm run e2e     # browser tests (needs Chrome at /usr/bin/google-chrome or CHROME_PATH)
npm run eval                     # measured numbers on the hand-made labelled sets and the Round 3 scripted sets
```

Needs Node 20 or newer. Optional Smart mode: copy `.env.example` to `.env.local` and fill `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` (any OpenAI-compatible chat endpoint). On Vercel, set the same three as Environment Variables. Never commit a key. `GET /api/health` says whether a model is configured (never the key).

## Layout

```
src/core/      pure TypeScript shared by browser and server
               decisions, text, lexicon, rules (propose), verify (G1-G4), compile,
               answers (parse + check replies), claims, conflicts, changes, thread (merge)
src/server/    model client (OpenAI-compatible), env config, rate limit
src/app/       Next.js pages and the two API routes
src/components/ the screen (Workbench, Brief, Replies, Conflicts, Changes panes)
src/eval/      labelled requests, Round 3 scripted sets, metrics code
tests/ e2e/ eval/   unit and server tests, browser tests, CLI eval and saved first runs
```

## What is measured, and what is not

See `/assurance`, `TESTING.md` and `DISCLOSURE.md`. In short: almost all test data is **SIMULATED** (AI-made, so no set is independent). On 45 real public job posts the app agrees with 66% of labels, but an AI drafted those labels and no person has checked them. The 43 labelled requests give 97% / 92% / 86% agreement on dev / held-out / fresh with 0 / 0 / 3 wrongly Confirmed lines. The Round 3 scripted sets run clean, but their first run found real bugs that were then fixed against the same cases (`eval/results/round3-first-run.txt`). A blind set written by a separate agent that did not see the engine found 16 wrongly Confirmed lines of 540 on its first run, 12 after fixes (`eval/results/blind-first-run.txt`, `blind-after-fix.txt`). Smart mode accuracy is not measured. No real client or outside user has tested it yet.

## Known limits

English and Roman-script Hinglish only; text in another script gets a note on screen saying it was not read. Requests and replies up to 6,000 characters. Conflict and change checks read dates, amounts, page counts, named approvers, platforms and plain counts, and skip anything softer (milestones, ranges, "up to"), so they can miss a contradiction but are built not to invent one. Browser storage is per browser; nothing syncs between devices.
