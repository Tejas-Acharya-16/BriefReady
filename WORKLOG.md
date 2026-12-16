# WORKLOG (Round 3 final build)

## RULES POINTER
Rules: `CLAUDE.md` ("Round 3 final-build rules"). Branch `r3-final` in the fork (`origin` = ManmathKapse12345/BriefReady), `upstream` = Tejas-Acharya-16/BriefReady. Freeze Wed 16 Dec 2026 14:00 IST, deadline 23:59 IST. Check the time with `TZ=IST-5:30 date`.

## PHASES
| # | Phase | Status |
|---|---|---|
| 0 | Master setup: upstream, baseline gates, CLAUDE.md, WORKLOG, branch | done (Tue 15 Dec 01:50 IST) |
| 1 | First minute | done, pushed to r3-final (in PR #2) |
| 2 | Real-people test (needs PR by Tue 15 Dec 08:00 IST) | live since PR #2; waiting for tester results |
| 3 | WhatsApp paste and wrong-number warning | done, live since PR #3 |
| 4 | Reliability (blind set) | done, pushed to r3-final (in PR #2) |
| 5 | Prior art, WHY_DIFFERENT.md | done, live since PR #3 |
| 6 | Docs, PDF, freeze | done; Tejas tags `r3-final` on main |

## LOG (newest first)
### Wed 16 Dec 2026 20:27 IST, four gaps found by using the live site like a judge
- Approved by the builder after the freeze ("Fix all four"), because the organisers' rules count a half-working feature against us.
- Fixed: festival deadlines shown as Missing; no reason given for text in Hindi script; a greyed-out Smart switch on the live site; old clone numbers in the README. Details and before/after scores: TESTING.md, "Used like a judge".
- Gates: typecheck clean; 173 unit (10 new, 7 of them failed before the fix); build; 46 e2e in Chrome, Firefox and WebKit; eval and real-posts scoring identical; accessibility audit 0 failures on 8 screens.
- One e2e test changed on purpose: it expected the Smart switch to be shown disabled, and now expects no switch.
- PDF rebuilt: only the test counts on slide 8 changed (173 + 46).
- Open: the Round 2 form must be checked for improvement 3 (change check, or the reliability report the README named until 7 Dec 23:22 IST).

### Wed 16 Dec 2026 19:17 IST, PDF redrawn, one privacy line corrected
- 10 slides, a drawing or a real screenshot on each: 46 to 100 words, type 16 px or larger. scripts/build-pdf.mjs now fails if a slide breaks those limits or something leaves the page.
- New numbers on slide 7 are sums of the saved rows in eval/results/latest-all.txt (DEV + HELD-OUT + FRESH): 245 made-up lines, Confirmed 245 / 172 / 39 / 23 / 0 / 0.
- Slide 3 is real engine output, checked line by line. Close-ups taken from the live site by scripts/deck-shots.mjs.
- Found: the Paste card says emails and phones are hidden "before anything leaves your browser". In Smart mode the masking runs on our server, before the model. Not reachable on the live site (Smart is off).
- Fixed at 19:24 IST, the one code change after the freeze, approved by the builder: the card now says "hidden before any AI model sees them". SPEC.md and the note in mask.ts corrected, laptop screenshot retaken. Gates after it: typecheck clean, 163 unit, build, 45 e2e, eval identical.

### Wed 16 Dec 2026 16:50 IST, freeze
- Tejas merged PR #3 at 16:45 IST (aa5c403), after the planned 14:00 freeze; all code in it was finished before the freeze.
- Live site (MEASURED): 45 of 45 browser tests passed against it at 16:46 IST. Repo opens without signing in.
- Gates on aa5c403: typecheck clean; 163 unit tests; build; 45 e2e; eval and real-posts scoring identical to the saved files.
- Documentation only after that: the builder's name in DISCLOSURE.md, as Tejas gave it, and this file.
- Not done: no outside tester results; the 45 real posts are not labelled by a person.

### Wed 16 Dec 2026 00:05 IST, hand-label form for the 45 real posts
- eval/real/label.html: shows each post, nine choices, saves in the browser, exports labels_manmath.csv. Tried at 390 and 1280 px: export matches the template, reload keeps answers, no request leaves the page.
- Corrected README, TESTING, DISCLOSURE and eval/real/README: they said no real text was used, or that a person had labelled it. 45 real public posts are used; their labels are AI-drafted.
- Next: Manmath labels from f01 on. Commit the sheet first, then write the scorer and save the first run unedited, whatever the number.

### Tue 15 Dec 2026 16:01 IST, Firefox and WebKit (phase 4 item 7)
- First run, tests unchanged: Firefox 40/44, WebKit 38/44 (eval/results/browsers-first-run.txt). 4 on each were a Chrome-only clipboard permission in the tests.
- Real bug found: the effect that keeps the open tab in view also ran on first load, so on a phone a swiped tab row snapped back and the tap missed. One-line fix in Workbench.tsx; new test fails 5/5 without it (Chrome and WebKit) and passes with it.
- After: 45/45 on Chrome, Firefox and WebKit, three runs each. Firefox and WebKit tests wait for the page to settle and capture copied text; Chrome runs strict. Real copy buttons checked by hand-written probe on both: they work.
Gates: typecheck clean; 163 unit tests; build; 45 e2e; eval identical to baseline.
Not done: Safari on a Mac or iPhone, screen readers.

### Tue 15 Dec 2026 14:35 IST, phase 5
- Prior art: 16 searches, every tool in the table opened and read (public pages and abstracts only, no sign-ups). docs/WHY_DIFFERENT.md has the table, the NOT new / NEW / CANNOT CLAIM lists and the search log. Closest match: Briefance (paste email, brief, gaps, later-message check). Linked from README; two sentences on PDF slide 7.
- qracorp.com answers 403 to curl but opens in a browser; the other links answer 200 to curl.
- Accessibility audit now covers the WhatsApp panel and counts faded text. It found one real failure, the other sender's text at 2.80:1; fixed, 0 failures on 8 screens.
- Corrected DISCLOSURE, which still said WhatsApp import and prior art were dropped. PDF rebuilt: 9 slides, 163 / 44 tests, WhatsApp no longer listed as planned.
- Scope receipt (optional item 4) left out: see PROPOSED.
- Self-score: no new number. The documentation line gains a prior-art page with links and limits; whether that is worth points is for a judge to say.
Gates: typecheck clean; 163 unit tests; build; 44 e2e; eval identical to baseline; real-posts scoring identical. A first e2e run failed because an old server of mine still held port 3100 with the previous build; stopped it and re-ran clean.
Not done: none of the compared products was used, only read about. No outside tester results yet.
Tejas must: merge PR #3 (phases 3 and 5); send eval/real-people/TESTER_MESSAGE.txt to testers; replace [ADD NAME] in DISCLOSURE.md.

### Tue 15 Dec 2026 02:55 IST, phase 3
- Wrong-number warning: suggestMove flags a numbered answer that is plainly a date, amount or page count/list under another question; one click moves it. 30 unit tests (every pair, no warning on the 14 good answers).
- WhatsApp paste: src/core/whatsapp.ts + ChatImport.tsx. The raw chat is held in memory only until the person picks the client; nothing preselected for 2+ senders; phone-number senders become 'Contact N (number hidden)'; other side shown dimmed, never quoted; max 10 replies, extras counted. Unknown layouts fall back with a note. 12 unit tests incl. fuzz, 3 browser tests at 390 px.
- Hinglish: 20 requests by a separate agent (I had already read lexicon.ts, so I did not write them). First run committed untouched (707af63): 72%, 5 wrongly Confirmed. Vocabulary-only fixes: 77%, still 5. Old eval and real posts unchanged; blind set +1 cell, replies +1.
Gates: typecheck clean; 163 unit tests; build; 44 e2e; eval identical to baseline.
Not done: a11y audit not re-run on the chat panel (radios and buttons are 44 px by the phone rule); no real chat exports tested.

### Tue 15 Dec 2026 02:42 IST, PR #2 merged
- Tejas merged PR #2 at 02:37 IST (merge commit 1b98f47). r3-final rebased onto upstream/main, now level with it.
- Live check (MEASURED): /, /test-it and /assurance answer 200, an unknown page answers 404 with our own page; the guide strip, Print or save as PDF and og:title are in the live HTML; in the browser, the Contradictions guide button opens Conflicts (2) with both quotes.
- Next: phase 3 (WhatsApp paste, wrong-number warning, Hinglish) and phase 5 (prior art).

### Tue 15 Dec 2026 02:30 IST, phase 6 (items 1-5; item 6, the freeze, waits for Wed 16 Dec)
- README checked by doing it in a fresh folder: clone of r3-final, npm install 21 s, 119 unit, typecheck, build, 41 e2e, eval, npm run dev all fine (MEASURED). Added a 60-second judge path and real screenshots (docs/screens, phone and laptop). No WhatsApp import screenshot: phase 3 was not built.
- TESTING counts brought up to date (119 / 41); known imperfections now list the blind-set misses, Chrome-only and the laptop-only load check. Real-people section stays PLANNED: no tally exists.
- Found while auditing: the question rule from phase 4 also turned seed s09 'Can you fix my WordPress site?' Unclear on budget and limits (eval/real, not a gate). Narrowed to deadlines; real-posts, eval and blind outputs all identical to their saved files again. Lesson: eval/real/score.ts should be in the gates.
- DISCLOSURE: final-round section; the builder's name is left as [ADD NAME] for Tejas to word.
- PDF: BriefReady_Round3_Final_Product.pdf, 8 slides, built by scripts/build-pdf.mjs from real screenshots; most words on a slide 76; no clipping; every page opened and checked. No real-people slide: no tally.
Gates: typecheck clean; 119 unit tests; build; 41 e2e; eval identical to baseline.
Tejas must: merge PR #2; replace [ADD NAME] in DISCLOSURE.md; upload the PDF to Drive (Anyone with link, Viewer); pay the 399 fee; submit the form; at freeze, tag r3-final on main.

### Tue 15 Dec 2026 02:25 IST, phase 4
- Blind set: 60 requests, 30 replies, 20 conflict texts, 20 change messages, written by a separate agent told not to read the engine. First run committed untouched (c8c1427) before any fix.
- Fixed 5 real misses (b60 injection, b04 question, b14 'about', x11 go-live date, x08 amounts in words). One fix first broke the old eval (d16: 'Can you edit our wedding video?' became Unclear); narrowed it to deadline and budget, eval identical again.
- Fuzz: 500 random inputs, 50 ten-reply threads, 200 change messages; every quote a slice of its source; worst 37.4 ms. API: 8 odd bodies get a plain 400. Load: 50 parallel, 30 x 200 and 20 x 429, slowest 327 ms. Saved data: clear, two tabs, 11th reply.
- Self-score (my judgement): Technical quality 15 -> 17 (blind set with first run kept, fuzz, load); Honesty unchanged, the remaining misses are listed in TESTING.md.
Gates: typecheck clean; 119 unit tests; build; 41 e2e; eval identical to baseline.
Not done: Firefox/Safari matrix; the 12 remaining wrong confirms; change-check removals.

### Tue 15 Dec 2026 02:10 IST, phase 1
Hostile-judge pass before (screenshots at 390 and 1360): (1) Replies, Conflicts and Changes looked empty with the default sample, so a judge saw none of the three improvements working; (2) on a phone the first screen held no product, only the header, headline and a 4-step explainer; (3) default Next.js 404 page; (4) 50 tap targets under 44 px on the phone first screen; (5) the Smart button is greyed with the reason only in a hover tooltip.

Done:
- Guide strip under the headline: 3 buttons load made-up fixture data (`src/core/demos.ts`, from eval/round3) and open Replies, Conflicts or Changes. Explainer hidden on phones so the request box still starts on the first screen.
- Stranger test: 1 click per improvement at both widths (MEASURED).
- States: empty-request message, 6,000-character note, own 404 and error pages, all tested.
- Accessibility: arrow keys, Home and End on the tab row with roving focus; tap targets 44 px on phones; contrast AA and control names checked by `scripts/a11y-audit.ts` (0 failures).
- Page details: Open Graph and Twitter tags. Tab hints: one line under the tab row. Export: Markdown now includes contradictions; "Print or save as PDF" with a print stylesheet that shows only the brief.

Self-score (my judgement, not a judge's; evidence in brackets):
| Line | Before | After |
|---|---|---|
| Usability and real-world fit (20) | 11: improvements hidden, phone first screen empty [screenshots] | 15: 1 click each [stranger.spec], AA and 44 px [a11y-audit.txt]; no real users yet |
| Completeness (25) | 19: all features built, default 404, no print | 21: own 404 and error page, print, export with conflicts [states.spec] |

Gates: typecheck clean; 108 unit tests; build; 38 e2e; eval identical to baseline.
Not done: the Smart button reason on phones (item 5 above); screen-reader and Firefox/Safari testing.

### Tue 15 Dec 2026, phase 2
- Built `/test-it` (separate page, so the judge's main path is unchanged; quiet footer link on the main page). Rate each line Right/Wrong with a note, tick "it missed something" per Missing decision, rate questions Useful/Not useful, free note.
- "Copy my test result": block `BRIEFREADY TEST v1` ... `END` (`src/core/feedback.ts`). Ratings and notes only; request text and quotes only if the tester ticks the box, and masked even then.
- `scripts/tally-feedback.ts` + `src/eval/tally.ts` write `eval/results/real-people.txt` (MEASURED, n, "too few to generalise" under 10). EXAMPLE blocks skipped, malformed blocks rejected whole.
- `eval/real-people/`: README, EXAMPLE.txt (made up), TESTER_MESSAGE.txt (6 lines, live link).
- TESTING.md: "Real-people test" section says PLANNED: no results yet.
- Gates: typecheck clean; 107 unit tests (5 new); build; 24 e2e (1 new: phone-size tester path, asserts no request carries the text and no /api/analyze call); eval identical to baseline.
- Not done: first-screen strip link to /test-it (phase 1 builds the strip).

### Tue 15 Dec 2026 01:50 IST, phase 0
- Upstream `main` is fd3ce0a (merge of PR #1, which held the fork's commits 65bcd73..6793782). `r3-final` branches from it.
- Baseline gates, all green:
  - `npm run typecheck`: no errors
  - `npm test`: 102 passed (102); the pack expected 98, the 4 extra are the injection tests added on 14 Dec
  - `npm run build`: compiled
  - `npm run e2e` (CHROME_PATH set to Windows Chrome): 23 passed
  - `npm run eval`: identical to `eval/results/latest-all.txt`
- CLAUDE.md: the pack's rules are appended to the existing file, not replacing it. Two deliberate changes: no `Co-Authored-By: Claude` line (the builder's own rule), and `TZ=IST-5:30` (Git Bash ignores `TZ=Asia/Kolkata`).
- Also done before this pack, on 14 Dec, and merged in PR #1: the security pass (docs/SECURITY.md), the prompt-injection fix (20 of 20 Round 2 attacks stopped), and 45 real Freelancer posts scored against AI-drafted labels (eval/results/real-ai-draft-*.txt).

## PROPOSED, not done
- Scope receipt (phase 5, optional): copy the frozen lines with a SHA-256. Left out because a hash is easy to mistake for proof of date or a signature.

## KNOWN IMPERFECTIONS
- All test data is SIMULATED or AI-labelled. The real Freelancer labels were drafted by an AI and never reviewed by people.
- On real posts, agreement is 66% against those labels, mostly because the app calls budget ranges and unnamed content providers Unclear.
- Instruction detection is pattern-based; a new wording aimed at an AI could still get through.
- The Smart button on phones is greyed with no visible reason (tooltip only).
