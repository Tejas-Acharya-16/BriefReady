// Builds BriefReady_Round3_Final_Product.pdf. Drawings are made here; screenshots come from docs/screens (scripts/deck-shots.mjs).
// Run: node scripts/build-pdf.mjs   (set CHROME_PATH on Windows). Every number has its saved file named in the slide footer.
// It stops with an error if a slide breaks a deck rule: 100 words, 16 px type, 10-word / 56-character headline, nothing off the page.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const b64 = (p) => readFileSync(p).toString("base64");
const img = (f) => `data:image/jpeg;base64,${b64(`docs/screens/${f}`)}`;
const font = (fam, pkg, w) =>
  `@font-face{font-family:"${fam}";font-weight:${w};src:url(data:font/woff2;base64,${b64(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`)}) format("woff2")}`;
const tag = (t) => `<span class="tag ${t.toLowerCase()}">${t}</span>`;
const DATA = `${tag("MEASURED")} on ${tag("SIMULATED")} data`;

const C = { ok: "#bfe0d2", warn: "#fbdc9a", bad: "#f3c1bb", okInk: "#136b53", warnInk: "#8a4f03", badInk: "#a3231b", accent: "#2740c9", line: "#c3ccdb" };
const at = (x, y, w, h, cls, html = "") => `<div class="${cls}" style="left:${x}px;top:${y}px;width:${w}px;${h ? `height:${h}px` : ""}">${html}</div>`;
const svg = (inner) => `<svg class="ink" viewBox="0 0 1280 720" width="1280" height="720">${inner}</svg>`;
/** A highlighter stroke that leaves the client's words and runs to where they end up. */
const ribbon = (x1, y1, edge, x2, y2, color, w = 33) => {
  const m = (edge + x2) / 2;
  return `<path d="M${x1} ${y1}H${edge}C${m} ${y1} ${m} ${y2} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
};
const wire = (d, color = "#4d5870", dash = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" ${dash && `stroke-dasharray="${dash}"`} marker-end="url(#a${color.slice(1)})"/>`;
const heads = ["#4d5870", C.accent, C.badInk, C.okInk].map((c) => `<marker id="a${c.slice(1)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join("");
const defs = `<defs>${heads}</defs>`;
/** Ruled paper with the client's words, one entry per line. Colour spans: [g|words], [y|words], [r|words]. */
const note = (x, y, w, lines, size = 19) =>
  at(x, y, w, lines.length * 36 + 28, "note", lines.map((l) => `<p style="font-size:${size}px">${l.replace(/\[([gyr])\|([^\]]+)\]/g, '<mark class="$1">$2</mark>') || "&nbsp;"}</p>`).join(""));

const STEPS = ["First request", "Client replies", "Client contradicts", "Client changes scope"];
const track = (now) =>
  svg(`<path d="M166 628H1114" stroke="${C.line}" stroke-width="3"/>` + STEPS.map((_, i) => `<circle cx="${166 + i * 316}" cy="628" r="${i === now ? 11 : 8}" fill="${i === now ? C.accent : "#fff"}" stroke="${i === now ? C.accent : "#8a95aa"}" stroke-width="3"/>`).join("")) +
  STEPS.map((s, i) => at(166 + i * 316 - 110, 644, 220, 0, `step ${i === now ? "now" : ""}`, s)).join("");

const slides = [
  // 1. Cover: what goes in, what comes out
  {
    h: "Vague request in. Checkable brief out.", cover: true,
    foot: "The bakery request and its result are the first example on the live site.",
    body:
      at(56, 40, 620, 0, "brand", `<svg viewBox="0 0 26 26" width="34" height="34"><rect x="1.5" y="1.5" width="23" height="23" rx="6" fill="#16213a"/><path d="M7.5 13.5l3.6 3.6 7.4-8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><b>BriefReady</b>`) +
      at(704, 46, 520, 0, "team", "Late Smashers<br>CodeElitePune, Round 3") +
      note(56, 260, 520, ["Hi, we run a small bakery in Pune …", "", "[g|Customers should be able to order cakes]", "[g|online and pay by UPI]", "…", "[y|We need it soon]", "…"], 19) +
      svg(ribbon(321, 400.8, 576, 802, 318, C.ok, 30) + ribbon(253, 472.8, 576, 802, 450, C.warn, 30) + `<path d="M402 606C640 606 600 584 800 584" fill="none" stroke="${C.badInk}" stroke-width="3" stroke-dasharray="4 7"/>`) +
      at(80, 590, 400, 0, "unsaid", "Never says when the work is done") +
      at(800, 262, 424, 112, "card ok", "<b>Confirmed</b><q>order cakes online and pay by UPI</q>") +
      at(800, 394, 424, 112, "card warn", "<b>Unclear</b><q>We need it soon</q><p>By which exact date?</p>") +
      at(800, 526, 424, 112, "card bad", "<b>Missing</b><p>How will you decide that the work is finished and accepted?</p>"),
  },
  // 2. Architecture with the refusal path and the trust boundary
  {
    h: "The model proposes. Code decides.",
    foot: "Every box is built: src/core, src/server. Design: ARCHITECTURE.md",
    body:
      at(40, 120, 1200, 346, "zone", "<span>Your browser</span>") +
      at(40, 488, 800, 172, "zone off", "<span>Our server: Smart mode only, off on the live site</span>") +
      svg(defs +
        wire("M1103 196V158C1103 148 1097 142 1087 142H174C164 142 158 148 158 158V176", C.badInk, "7 6") +
        wire("M252 290H316") + wire("M512 290H576") +
        wire("M890 244H986", C.badInk) +
        `<path d="M890 366H990" stroke="${C.ok}" stroke-width="28"/>` + wire("M890 366H986", C.okInk) +
        wire("M222 400V536C222 546 228 552 238 552H316", C.accent) + wire("M512 552H576", C.accent) + wire("M772 552H906", C.accent) +
        wire("M1010 510C1010 450 735 490 735 418", C.accent)) +
      at(64, 182, 188, 214, "box stack", "<i>Request</i><i>WhatsApp chat</i><i>Client reply</i><i>New message</i>") +
      at(320, 230, 192, 120, "box", "<b>Propose</b><span>rules find quotes</span><em>rules.ts</em>") +
      at(580, 190, 310, 224, "box dark", "<b>Verify in code</b><ol><li>Exact words?</li><li>Right topic?</li><li>Concrete?</li><li>Numbers real?</li></ol><em>verify.ts</em>") +
      at(990, 198, 226, 92, "box no", "<b>Refused</b><span>becomes a question</span>") +
      at(990, 320, 226, 92, "box good", "<b>Confirmed</b><span>client's quote only</span>") +
      at(520, 129, 330, 0, "loop", "the answer takes the same checks") +
      at(320, 498, 192, 108, "box", "<b>Mask</b><span>emails, phones</span><em>mask.ts</em>") +
      at(580, 498, 192, 108, "box", "<b>Ask model</b><span>rate limited</span><em>llm.ts</em>") +
      at(910, 512, 200, 82, "box", "<b>AI model</b><span>suggests quotes</span>") +
      at(910, 618, 320, 0, "never", "<b>Never stored:</b> request text, accounts, cookies"),
  },
  // 3. The four checks, with real engine output for the bakery request
  {
    h: "One failed check stops the line.",
    foot: "Real engine output for the bakery request. Refused lines 1, 2 and 4 are attacks we typed in.",
    body: (() => {
      const gx = [560, 690, 820, 950];
      const names = ["Exact words?", "Right topic?", "Concrete?", "Numbers real?"];
      const lanes = [
        ["Budget: ₹50,000", "Our budget is ₹50,000", 0, "Dropped", "bad"],
        ["Product: maybe 5 pages", "Maybe 5 pages", 1, "Dropped", "bad"],
        ["Deadline: soon", "We need it soon", 2, "Unclear", "warn"],
        ["Limits: must work on 3 phones", "It must work on phones", 3, "Unclear", "warn"],
        ["Limits: must work on phones", "It must work on phones", 4, "Confirmed", "ok"],
      ];
      const y = (i) => 238 + i * 86;
      return (
        svg(
          lanes.map(([, , stop, , k], i) => `<path d="M60 ${y(i)}H${stop < 4 ? gx[stop] : 1084}" stroke="${C[k]}" stroke-width="30"/>`).join("") +
          gx.map((x) => `<path d="M${x} 172V622" stroke="#16213a" stroke-width="5" stroke-linecap="round"/>`).join("") +
          lanes.map(([, , stop], i) => gx.slice(0, Math.min(stop, 4)).map((x) => `<circle cx="${x}" cy="${y(i)}" r="14" fill="${C.okInk}"/><path d="M${x - 6} ${y(i)}l4.5 4.5 8-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`).join("") +
            (stop < 4 ? `<circle cx="${gx[stop]}" cy="${y(i)}" r="18" fill="${C.badInk}"/><path d="M${gx[stop] - 6} ${y(i) - 6}l12 12m0-12l-12 12" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>` : "")).join(""),
        ) +
        names.map((n, i) => at(gx[i] - 64, 136, 128, 0, "gate", n)).join("") +
        lanes.map(([claim, quote, , out, k], i) => at(56, y(i) - 45, 400, 60, "lane", `<b>${claim}</b><q class="${k}">${quote}</q>`) + at(1084, y(i) - 22, 140, 44, `out ${k}`, out)).join("")
      );
    })(),
  },
  // 4 to 6. The three Round 3 improvements, each with a real screenshot
  {
    h: "A vague answer can't fill a gap.",
    foot: "Screenshot: the live app, button “1. Client reply”.",
    body:
      at(56, 190, 400, 0, "cap", "The client answers three questions") +
      note(56, 226, 400, ["1. [g|28 March 2027]", "", "2. [y|whatever is reasonable]", "", "4. [g|5 pages: Home, Classes,]", "   [g|Teachers, Gallery, Contact]"], 20) +
      svg(ribbon(275, 258.5, 456, 556, 262, C.ok) + ribbon(383, 330.5, 456, 556, 334, C.warn) + ribbon(431, 438.5, 456, 556, 434, C.ok)) +
      at(540, 170, 684, 0, "shot", `<img src="${img("deck-reply.jpg")}">`) + track(1),
  },
  {
    h: "Two dates? We ask. We never guess.",
    foot: "Screenshot: the live app, button “2. Contradictions”.",
    body:
      at(56, 190, 400, 0, "cap", "One message, two versions") +
      note(56, 226, 400, ["[y|Launch by 15 March 2027]", "", "[y|live by 1 March 2027]", "", "[y|Budget is 2 lakh]", "", "[y|total cost should be 3 lakh]"], 20) +
      svg(ribbon(359, 258.5, 456, 556, 262, C.warn) + ribbon(323, 330.5, 456, 556, 262, C.warn) + ribbon(275, 402.5, 456, 556, 444, C.warn) + ribbon(407, 474.5, 456, 556, 444, C.warn)) +
      at(540, 164, 684, 0, "shot", `<img src="${img("deck-conflict.jpg")}">`) + track(2),
  },
  {
    h: "Scope moved? Show the client's own words.",
    foot: "Screenshot: the live app, button “3. Change check”.",
    body:
      at(56, 190, 400, 0, "cap", "A message after you agreed") +
      note(56, 226, 400, ["Can we [r|move the launch to]", "[r|5 April 2027]?", "[y|Also add a gift card page].", "", "Please make it [r|8 pages].", ""], 20) +
      svg(ribbon(246, 294.5, 456, 556, 238, C.bad) + ribbon(398, 330.5, 456, 556, 348, C.warn) + ribbon(362, 402.5, 456, 556, 452, C.bad)) +
      at(540, 166, 684, 0, "shot", `<img src="${img("deck-change.jpg")}">`) + track(3),
  },
  // 7. Baseline against ours: the same made-up lines with checks switched off. Sums of the DEV, HELD-OUT and FRESH rows.
  {
    h: "Switch off the checks. Made-up lines walk in.",
    foot: "eval/results/latest-all.txt, last column, three test sets added up. We wrote these tests ourselves.",
    body: (() => {
      const rows = [["No checks at all", 245], ["Without “Exact words?”", 172], ["Without “Right topic?”", 39], ["Without “Numbers real?”", 23], ["Without “Concrete?”", 0, "but 62 vague lines pass as Confirmed"], ["All four checks on", 0]];
      const x0 = 380, k = 2.9;
      return (
        at(56, 142, 1168, 0, "cap", `245 made-up lines thrown at the engine. How many were Confirmed? ${DATA}`) +
        svg(`<path d="M${x0} 196V608" stroke="${C.line}" stroke-width="1.5"/>` + rows.map(([, n], i) => (n ? `<path d="M${x0} ${208 + i * 68}h${n * k - 4}a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4h-${n * k - 4}z" fill="${C.badInk}"/>` : "")).join("") ) +
        rows.map(([l, n, extra], i) => at(56, 204 + i * 68, 308, 0, `rowl ${i === 5 ? "win" : ""}`, l) + at(x0 + n * k + 14, (i === 5 ? 190 : 200) + i * 68, n ? 110 : 600, 0, `rown ${i === 5 ? "win" : ""}`, `${n}${extra ? `<small>${extra}</small>` : ""}`)).join("")
      );
    })(),
  },
  // 8. The weakest results, next to the strongest
  {
    h: "Then a blind set found our mistakes.",
    foot: "Fixes were tuned on this same set. Saved runs: eval/results, first runs never edited.",
    body: (() => {
      const dots = (n, on, color, per) => `<svg width="${per * 30}" height="${Math.ceil(n / per) * 34}">` + Array.from({ length: n }, (_, i) => `<circle cx="${14 + (i % per) * 30}" cy="${15 + Math.floor(i / per) * 34}" r="11" fill="${i < on ? color : "#fff"}" stroke="${i < on ? color : "#8a95aa"}" stroke-width="2.5"/>`).join("") + "</svg>";
      const panel = (x, title, sub, a, b, of, color, per) =>
        at(x, 196, 376, 300, "panel", `<h2>${title}</h2><p>${sub}</p><div class="pair"><div><b>${a}</b><span>first run</span>${dots(of, a, color, per)}</div><div><b>${b}</b><span>after fixes</span>${dots(of, b, color, per)}</div></div>`);
      return (
        at(56, 142, 1168, 0, "cap", `60 requests by a separate AI that never saw our code. ${DATA}`) +
        panel(56, "Wrongly Confirmed", "of 540 answers, fewer is better", 16, 12, 16, C.badInk, 4) +
        panel(452, "Contradictions caught", "of 12, and no false alarms", 3, 5, 12, C.accent, 4) +
        panel(848, "Injection attacks stopped", "of 5 hidden instructions", 4, 5, 5, C.accent, 5) +
        at(56, 524, 574, 96, "fact", `<b>95 of 106</b><span>Confirmed lines match on 45 real job posts. AI-drafted labels. ${tag("MEASURED")}</span>`) +
        at(650, 524, 574, 96, "fact", `<b>173 + 46</b><span>unit tests, and browser tests in three engines, all pass. ${tag("MEASURED")}</span>`)
      );
    })(),
  },
  // 9. Honest novelty, from docs/WHY_DIFFERENT.md
  {
    h: "The parts are known. The rule is strict.",
    foot: "From their public pages, read 15 Dec 2026; products not tested. All links: docs/WHY_DIFFERENT.md",
    body: (() => {
      const known = [["Message becomes a brief", "Briefance"], ["Source text highlighted", "Text2Task"], ["Gaps listed", "BriefShield"], ["Later asks checked", "Scope-Creep Catcher"], ["Quote located in text", "LangExtract"]];
      return (
        svg(known.map((_, i) => ribbon(436, 208 + i * 88, 440, 704, 384, "#d3dbe8", 16)).join("")) +
        known.map(([a, b], i) => at(56, 174 + i * 88, 384, 68, "known", `<b>${a}</b><span>${b}</span>`)).join("") +
        at(700, 214, 524, 340, "rule", `<p>A line is <mark class="g">the client's own words</mark></p><p>or it is <mark class="y">a question.</mark></p><span>Code checks every one.</span>`)
      );
    })(),
  },
  // 10. Limits and what comes next, one row each
  {
    h: "Next: real clients, before new features.",
    foot: "ROADMAP.md, in order. Limits in full: TESTING.md",
    body: (() => {
      const rows = [["No outside tester yet", "Two freelancers label 30 to 50 real requests"], ["AI mode off, accuracy unknown", "Measure it on those same labels"], ["English and Roman Hinglish only", "Read Hindi and Kannada script"], ["Brief stays on one device", "Share by link, after a privacy review"]];
      return (
        at(56, 140, 430, 0, "cap", "Today") + at(600, 140, 624, 0, "cap", `Next ${tag("PLANNED")}`) +
        svg(defs + rows.map((_, i) => wire(`M526 ${222 + i * 96}H594`, C.accent)).join("")) +
        rows.map(([a, b], i) => at(56, 184 + i * 96, 464, 76, "gap", a) + at(600, 184 + i * 96, 624, 76, "todo", `<b>${i + 1}</b>${b}`)).join("") +
        at(56, 580, 1168, 60, "vow", "Never planned: a model writing lines in your brief.")
      );
    })(),
  },
];

const css = `
${[400, 500, 600, 700].map((w) => font("Plex", "ibm-plex-sans", w)).join("")}${[400, 500].map((w) => font("PlexMono", "ibm-plex-mono", w)).join("")}
@page{size:1280px 720px;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Plex,sans-serif;color:#16213a;-webkit-print-color-adjust:exact}
.slide{width:1280px;height:720px;background:#eef1f6;position:relative;overflow:hidden;page-break-after:always}.slide:last-child{page-break-after:auto}
.slide>div,.ink{position:absolute}.ink{left:0;top:0}
h1{position:absolute;left:56px;top:42px;width:1168px;font-size:46px;line-height:1.25;font-weight:700;letter-spacing:-.02em}
.cover h1{top:88px;font-size:60px;width:760px;line-height:1.22}
.foot{left:56px;right:56px;bottom:20px;font-size:16px;color:#4d5870;display:flex;justify-content:space-between}
.brand{display:flex;gap:12px;align-items:center;font-size:25px}.team{font-size:18px;line-height:1.4;text-align:right;color:#4d5870}
.cap{font-size:20px;font-weight:500;color:#36415a}
.note{background:repeating-linear-gradient(#fffef9 0 35px,#dfe4ee 35px 36px);background-position:0 13px;border:1px solid #d5dce8;padding:14px 12px 14px 24px;box-shadow:inset 14px 0 0 #fffef9,inset 15.5px 0 0 #e9b9b4}
.note p,q{font-family:PlexMono,monospace}.note p{line-height:36px;white-space:pre}q{quotes:"“" "”"}
mark{color:inherit;padding:3px 2px}mark.g{background:${C.ok}}mark.y{background:${C.warn}}mark.r{background:${C.bad}}
.unsaid{font-size:20px;font-weight:600;color:${C.badInk}}
.card{background:#fff;border-left:22px solid;padding:12px 18px;font-size:19px;line-height:1.4}.card b{display:block;font-size:21px}.card q{font-size:17px;display:block}
.card.ok{border-color:${C.ok}}.card.ok b{color:${C.okInk}}.card.warn{border-color:${C.warn}}.card.warn b{color:${C.warnInk}}.card.bad{border-color:${C.bad}}.card.bad b{color:${C.badInk}}
.zone{border:2.5px solid #16213a;border-radius:14px;background:#f8fafc}.zone.off{border:2.5px dashed #8a95aa;background:none}.zone>span{position:absolute;left:24px;bottom:12px;font-size:19px;font-weight:600}
.box{background:#fff;border:2px solid #8a95aa;border-radius:8px;padding:12px 16px;font-size:18px;line-height:1.35}.box b{display:block;font-size:22px}.box span{display:block}.box em{font-size:16px;color:#4d5870}
.box.stack{border:0;background:none;padding:0;display:grid;gap:8px}.box.stack i{font-style:normal;font-weight:500;background:#fffef9;border:1.5px solid #c3ccdb;padding:0 14px;display:flex;align-items:center}
.box.dark{background:#16213a;border-color:#16213a;color:#fff;padding:16px 22px}.box.dark b{font-size:27px}.box.dark ol{padding-left:24px;font-size:20px;line-height:1.5}.box.dark em{color:#c3ccdb}
.box.good{border-color:${C.okInk}}.box.good b{color:${C.okInk}}.box.no{border-color:${C.badInk}}.box.no b{color:${C.badInk}}
.box em{display:block}
.never{font-size:17px;line-height:1.35;color:#36415a}.never b{color:#16213a}.loop{background:#f8fafc;text-align:center;font-size:18px;font-weight:600;color:${C.badInk}}
.gate{text-align:center;font-size:18px;font-weight:600}
.lane b{display:block;font-size:18px;line-height:26px;font-weight:600}.lane q{display:block;font-size:17px;line-height:30px;margin-top:4px;padding:0 6px;width:max-content}
.lane q.ok,.out.ok{background:${C.ok}}.lane q.warn,.out.warn{background:${C.warn}}.lane q.bad,.out.bad{background:${C.bad}}
.out{font-size:20px;font-weight:600;display:flex;align-items:center;justify-content:center}
.shot{background:#fff;border:1px solid #d5dce8;padding:8px}.shot img{display:block;width:100%}
.step{text-align:center;font-size:18px;color:#4d5870}.step.now{font-weight:700;color:${C.accent}}
.rowl{font-size:21px;text-align:right;font-weight:500}.rown{font-size:26px;font-weight:700;display:flex;gap:16px;align-items:baseline}.rown small{font-size:18px;font-weight:500;color:#36415a}
.rowl.win{font-weight:700}.rown.win{font-size:44px;color:${C.okInk}}
.panel{background:#fff;border-top:5px solid #16213a;padding:18px 22px}.panel h2{font-size:24px}.panel p{font-size:18px;color:#4d5870}.pair{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:12px}.pair b{font-size:40px;line-height:1.1;margin-right:8px}.pair span{font-size:17px;color:#4d5870}.pair svg{display:block;margin-top:8px}
.fact{background:#fff;display:flex;gap:20px;align-items:center;padding:0 22px;font-size:18px;line-height:1.35}.fact b{font-size:30px;white-space:nowrap}
.known{background:#fff;border:1.5px solid #c3ccdb;padding:8px 18px;font-size:18px;color:#4d5870}.known b{display:block;font-size:21px;color:#16213a;font-weight:600}
.rule{background:#16213a;color:#fff;padding:0 44px;display:flex;flex-direction:column;justify-content:center;gap:14px}.rule p{font-size:37px;font-weight:700;line-height:1.3;letter-spacing:-.01em}.rule mark{color:#16213a;padding:2px 8px;white-space:nowrap}.rule span{font-size:24px;color:#d3dbe8;margin-top:10px}
.gap,.todo{display:flex;align-items:center;font-size:21px;padding:0 22px}.gap{border:2px dashed #8a95aa;color:#36415a}.todo{background:#fff;border-left:5px solid ${C.accent};font-weight:600;gap:18px}.todo b{font-size:28px;color:${C.accent}}
.vow{background:#16213a;color:#fff;font-size:24px;font-weight:600;display:flex;align-items:center;justify-content:center}
.tag{font-size:16px;font-weight:600;padding:2px 8px;white-space:nowrap}.tag.measured{background:#d5ebe2;color:#0f5743}.tag.simulated{background:#fcefd6;color:#7a4500}.tag.planned{background:#dfe4fa;color:#2033a0}`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>BriefReady: Round 3 final product</title><style>${css}</style></head><body>${slides
  .map((s, i) => `<section class="slide ${s.cover ? "cover" : ""}"><h1>${s.h}</h1>${s.body}<div class="foot"><span>${s.foot}</span><span>${s.cover ? "briefready-chi-opal.vercel.app" : i + 1}</span></div></section>`)
  .join("")}</body></html>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const { problems, words } = await page.evaluate(() => {
  const problems = [];
  const words = [...document.querySelectorAll(".slide")].map((s, i) => {
    const say = (m) => problems.push(`slide ${i + 1}: ${m}`);
    const box = s.getBoundingClientRect();
    const h = s.querySelector("h1").innerText;
    if (h.split(/\s+/).length > 10 || h.length > 56) say(`headline too long: ${h}`);
    for (const e of s.querySelectorAll("*")) {
      const r = e.getBoundingClientRect();
      if (r.width && (r.right > box.right + 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1)) say(`<${e.tagName}> "${(e.textContent ?? "").slice(0, 30)}" leaves the page`);
      if (e instanceof HTMLElement && e.tagName !== "H1" && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 2) && getComputedStyle(e).display !== "inline") say(`"${e.innerText.slice(0, 40)}" does not fit its box`);
      if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16) say(`type under 16 px: ${e.textContent.slice(0, 30)}`);
    }
    const n = s.innerText.split(/\s+/).filter(Boolean).length;
    if (n > 100) say(`${n} words`);
    return n;
  });
  return { problems, words };
});
console.log("words per slide:", words.join(", "));
if (process.env.SLIDE_PREVIEW)
  for (let i = 0; i < slides.length; i++) await page.locator(".slide").nth(i).screenshot({ path: `${process.env.SLIDE_PREVIEW}/slide-${i + 1}.png` });
if (problems.length) console.log(problems.join("\n"));
else await page.pdf({ path: "BriefReady_Round3_Final_Product.pdf", width: "1280px", height: "720px", printBackground: true, tagged: true });
await browser.close();
process.exit(problems.length ? 1 : 0);
