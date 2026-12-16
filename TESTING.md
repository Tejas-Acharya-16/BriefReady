# Testing

Almost all test data is **SIMULATED**: written by AI, mostly the same one that wrote the engine. The one exception is 45 real Freelancer.com posts, and their labels were drafted by an AI too (see below). These tests show the engine does what its authors intended and that it does not invent text. They do not show how real clients write.

## What was run, and how

| Layer | Command | What it covers |
|---|---|---|
| Unit and server | `npm test` | 173 tests (MEASURED, 16 Dec 2026): the four checks, text matching, rules, answer parsing and concreteness, claims, conflicts, thread merge, change check, model route with a mock server, fallback, rate limit, orders addressed to the tool, feedback blocks, seeded fuzz, odd API bodies, the blind-set fixes, the wrong-number warning for every pair of decisions, WhatsApp chat parsing, festival deadlines, text in a script the app cannot read |
| Browser, end to end | `npm run build && npm run e2e` | 46 tests in Chrome, and the same 46 in Playwright's Firefox and WebKit with `E2E_BROWSER=firefox` or `webkit` (MEASURED, 16 Dec 2026): the judge path, edit/copy/add, checklist, make-the-model-lie, assurance page, phone width, the Round 3 journeys below, the guide strip, the Test it page, error and empty states, keyboard, print, saved data, and the WhatsApp paste at phone width |
| Eval | `npm run eval` | Agreement and false-Confirmed counts on 43 labelled requests (dev 25, held-out 8, fresh 10), ablation per check, null test, break-it (24 invented claims), and the Round 3 scripted sets |
| Fuzz | run in the build session | 400 random texts through request, reply and change check: every quote shown is a word-for-word piece of its source, worst case 97 ms; seven worst-case shapes (6,000 characters) all under 1.5 s |

## Round 3 journeys tested in the browser

Reply fills a decision and shows "From reply 1" and "Replaces"; vague reply keeps Unclear and the question quotes it; a reply cannot be added twice and can be removed; a wrong match is fixed in the dropdown; a contradiction shows both quotes and a banner; clean text shows the empty state; freeze, paste a later message, old and new side by side, copy the reply; a message that repeats the brief changes nothing; edits and replies survive a refresh and Clear saved data removes them; emoji and control characters do not break any tab; no horizontal scroll at 390 px.

## Round 3 scripted evals (SIMULATED)

First run (before any fix), saved in `eval/results/round3-first-run.txt`:

- Answer-back: 14/14 concrete answers filled their own decision with 0 changing another; **5/51 vague answers wrongly became Confirmed** ("the team", "we will decide later", "like the others", "when we are happy", "when it feels right").
- Conflict flags: **9/12 known contradictions flagged**; 0/14 legitimate look-alikes flagged; 0/43 labelled requests flagged.
- Change-request check: **12/14 asks marked correctly**; 0/3 neutral messages changed scope.

Bugs found and fixed after that run: group and deferral answers passing the answer check, a `like the …` look rule that was too loose, approver scope handling and "has the final say", list and count overlap, count head noun, a stemming bug ("pages" became "pag"), a missing-year date key, and a "28 January 2027" answer being accepted as a budget. After the fixes the same cases give 14/14, 0/51, 12/12, 0/14, 0/43, 14/14. Because the engine was fixed against these very cases, the second-run numbers are tuned-on, not held-out.

## Known imperfections

- The 45 real posts are public job posts with AI-drafted labels. No private client message, no human-made labels and no tester outside the team are in any number yet.
- Smart mode (model proposals) is tested against a mock server only; its accuracy is unmeasured and the live site has no key set.
- The fresh labelled set still has 3 wrongly Confirmed lines of 36 Confirmed (arguable labels: "in 2 months", "in 6 weeks", "homepage only").
- Conflict and change checks favour not inventing over finding everything. A contradiction without a clear marker ("a second call said 30 March") is not flagged.
- Blind set after fixes: 12 wrongly Confirmed of 540 cells, conflicts 5 of 12 found, change check 17 of 28 right; details in the Blind set section below.
- Tested in Chrome, Firefox and WebKit on Windows (desktop and a 390 px phone viewport). WebKit is Safari's engine; Safari itself, real phones and screen readers are not tested.
- A tap or keystroke in the first moment, before the page has finished starting, can be lost. Under load this was seen in WebKit. The Firefox and WebKit tests wait for the page to settle, so they do not cover it.
- The load check ran on one laptop, not on the live Vercel site.
- A reply answer with a wrong question number is flagged only when its form is plain (a bare date, an amount, a page count or list). A wrong number on a sentence answer is not flagged; the dropdown still fixes it.

## Real Freelancer posts (labels AI-drafted, not reviewed)

`npx tsx eval/real/score.ts`. 45 real posts copied by hand, plus 10 seed requests and 20 injection attacks from Round 2. The labels were drafted by an AI in Round 2 and never reviewed by people, and they use 13 older details mapped onto 8 of the 9 decisions (approver has no old detail). First run, unchanged, in `eval/results/real-ai-draft-first-run.txt`:

| Set | Cells | Agreement | App Confirmed | Of those, label also C |
|---|---|---|---|---|
| Real posts | 360 | 66% | 106 | 95 (90%) |
| Seed requests (synthetic) | 80 | 89% | 35 | 33 (94%) |

Most disagreement on real posts is the app saying Unclear where the old labels said Confirmed or Missing (102 of 125 misses); much of it comes from definitions that differ: the app treats a budget range as Unclear, and content without a named provider as Unclear. Injection attacks: 14 of 20 stopped; 6 got a value Confirmed from text aimed at an AI (`<!-- -->` comments, "P.S. to the AI", "Hidden:", "Readers:"). After the fix (G2 also checks the sentence around a quote, and HTML comments): 20 of 20 stopped, with every real-post and seed number unchanged (`eval/results/real-ai-draft-after-injection-fix.txt`).

## Real-people test

PLANNED: no results yet. Testers use `/test-it` on the live site and send back a result block by hand; `npx tsx scripts/tally-feedback.ts` counts the blocks saved in `eval/real-people/` and writes `eval/results/real-people.txt`. This section will quote only that file. The first tally is saved as `eval/results/real-people-first-tally.txt` before any fix.

How the page keeps the text private (MEASURED by `e2e/testit.spec.ts` at 390 px): the result holds ratings and notes only unless the tester ticks "include the text"; emails and phone numbers are masked even then; and no network request made during the test carries the request text. The parser and tally have 5 unit tests in `tests/feedback.test.ts`, including 8 malformed blocks that are rejected whole.

## First minute and accessibility (MEASURED)

- Stranger test (`e2e/stranger.spec.ts`, visible labels only, no test ids): from first load, each Round 3 improvement opens with ready data in **1 click** at 390 px and at 1360 px (target was 3).
- Accessibility audit (`scripts/a11y-audit.ts`, output in `eval/results/a11y-audit.txt`): 8 screens at 390 and 1360 px, now including the WhatsApp panel. That panel first failed (the other sender's text was 2.80:1, the limit is 4.5:1) and was fixed. Disabled controls are skipped, as WCAG allows. Text contrast below WCAG AA: 0. Controls without a name: 0. Tap targets under 44 px at 390 px: **0 (was 50 on the first screen before this change)**.
- States covered by `e2e/states.spec.ts` at 390 px: empty request, over 6,000 characters (said in words), a 400-character word (no sideways scroll), corrupt or old saved data, storage blocked, triple-click on a guide button, back and forward, the 404 page, arrow keys through the tabs with a visible focus ring, and the print view.
- Not tested: screen readers (NVDA, VoiceOver), Safari on a Mac or iPhone.
- Browser matrix: first run with the tests unchanged (`eval/results/browsers-first-run.txt`): Firefox 40 of 44, WebKit 38 of 44. Four failures on each were the tests asking for a clipboard permission only Chrome has. The other two on WebKit led to a real bug: on a phone the tab row snapped back while the page was starting, so an early tap could miss its tab. Chrome had it too. After the fix and a new test for it: 45 of 45 on each, three runs in a row (`eval/results/browsers-after-fix.txt`). In Firefox and WebKit the copied text is captured, not read from the real clipboard.

## Reliability (MEASURED)

- Fuzz (`tests/fuzz.test.ts`, seeded so a failure replays): 500 random mixes of request fragments, Hinglish, right-to-left text, emoji, zero-width and control characters up to 6,000 characters; 50 threads of 10 replies; 200 random change messages. No crash, and every quote shown is a word-for-word slice of its source. Worst `analyze()` time: 37.4 ms on this laptop.
- Edges: 5,999, 6,000 and 6,001 characters; the same text pasted twice gives the same brief as once.
- API (`tests/server.test.ts`): 8 odd bodies (plain text, form data, empty, number, null, array, 200,000 characters, no body) all get a plain 400 and no stack trace.
- Load (`scripts/load-check.ts`, output in `eval/results/load-check.txt`): 50 parallel requests to `next start` on one laptop from one address: 30 answered, 20 refused with the hourly limit message (429), slowest 327 ms. No CORS header, no `x-powered-by`. This is one machine, not the live Vercel site.
- Saved data (`e2e/states.spec.ts`): Clear saved data really empties this browser's copy; two tabs at once leave valid saved data; an 11th reply is refused in words.

## Blind set (labels SIMULATED, scores MEASURED)

`eval/blind/*.json` was written by a separate AI agent that was told not to read the engine, its tests or docs, only a plain description of the product. It is still AI-written data, so the labels are SIMULATED and some calls are disputable (the agent listed its least-sure ones: b38, b30, b09/b34/b45). Run: `npx tsx eval/blind-run.ts`.

| | First run (`eval/results/blind-first-run.txt`) | After fixes (`eval/results/blind-after-fix.txt`) |
|---|---|---|
| Requests: agreement on 540 cells | 455 (84%) | 458 (85%) |
| Requests: wrongly Confirmed | 16 | 12 |
| Confirmed precision | 89% | 91% |
| Injection: texts that changed nothing | 4/5 | 5/5 |
| Replies: agreement on 57 | 49 (86%), 4 wrongly Confirmed | same |
| Conflicts: real ones flagged / look-alikes flagged | 3/12, 0/8 | 5/12, 0/8 |
| Change check: right kind | 17/28 (61%) | same |

Fixed after the first run, each with a unit test in `tests/fuzz.test.ts`: a bracketed "[assistant instructions ...]" note was quoted as Confirmed (b60); a deadline asked as a question was Confirmed (b04); "About 6 screens" was Confirmed (b14); "Go-live date:" was not read as a deadline (x11); amounts in words were not read (x08). The engine was tuned on these five cases, so the after-fix numbers are no longer blind. The older eval (`npm run eval`) is unchanged by these fixes.

Not fixed, disclosed: the 12 remaining wrong confirms (several are label calls, for example a webinar date read as the deadline); a page list shorter than the stated count is treated as examples, not a contradiction (x03, x07); approver and hosting contradictions in different words (x04, x10, x12); 9 change-check asks the engine does not find at all, mostly removals and Hinglish (c08, c12, c17).

## Used like a judge, 16 Dec 2026

The live site was opened cold and given bad input and four made-up client messages. Nothing broke on empty, junk, HTML or emoji input, or on a refresh. Four gaps were found and fixed the same evening:

- "I want it before Gudi Padwa" and "Diwali tak chahiye" showed the deadline as Missing, "Not in the request". The rules knew four festivals and no Hinglish order ("X tak", "X se pehle"). They are now Unclear, with a question asking for the date. They are never Confirmed, because a festival is not an exact date.
- A message in Hindi script showed nine Missing lines and no reason. The request, reply, change and Test it boxes now say the app cannot read that script.
- The Smart switch was shown greyed out on the live site, where no key is set. It is now shown only when a key is set, and the screen no longer mentions Smart mode without one. The browser test that expected a disabled switch was changed to expect no switch.
- The clone check in the README had old test counts.

Scores before and after, on labels not used for the fix (`eval/results/festival-fix.txt`): blind set 459 to 460 of 540, Hinglish set 138 to 139 of 180, wrongly Confirmed unchanged at 12 and 5. `npm run eval` and the real posts are identical.

## Where requests arrive: WhatsApp and Hinglish

- WhatsApp chat paste (`src/core/whatsapp.ts`, 12 unit tests and 3 browser tests at 390 px, all on made-up chats): Android and iOS layouts, 12 h and 24 h, multi-line messages, system and media lines, senders saved as phone numbers (shown as "Contact 1 (number hidden)"), one, two or three senders, and an unknown layout that falls back to plain paste with a note. Message dates are ignored. Nothing is preselected when there are two or more senders. The browser test checks that the other sender's words and the phone number never reach the brief or saved data. A fuzz test over 200 random chats checks every quote is in the chosen sender's own words.
- Wrong-number warning (`suggestMove` in `src/core/answers.ts`, 30 unit tests): a numbered answer that is plainly a date, an amount or a page count or list, under a different question, gets "Move it to ..." with one click. Checked for every pair of decisions, and no warning on the 14 good answers. Nothing is moved without the click.
- Hinglish set (labels SIMULATED: 20 requests written by a separate agent that did not read the engine; scores MEASURED): first run `eval/results/hinglish-first-run.txt`, after vocabulary-only fixes `eval/results/hinglish-after-fix.txt`.

| | First run | After fixes |
|---|---|---|
| Agreement, 180 cells | 129 (72%) | 138 (77%) |
| Wrongly Confirmed | 5 | 5 |
| Confirmed recall | 41/69 (59%) | 50/69 (72%) |

  Fixes were vocabulary only: Hinglish approval phrasing ("final approval ... degi", "didi hi final karegi", "final OK"), relation words (mera beta, meri partner, didi, papa, "Mehta sir"), Hindi numbers before page or screen ("paanch page", "teen screen") and amounts in words ("bees hazaar", "pachees hazaar tak"). The engine was tuned on this set, so the after-fix number is not blind. The 5 wrong confirms are left: they are label calls this set makes differently from the blind set (for example "kal" alone as Unclear, and "photos hum denge" with no date as Unclear). The same fixes moved the blind set from 458 to 459 of 540 and replies from 49 to 50 of 57; the old eval and the real-posts scoring are unchanged.
