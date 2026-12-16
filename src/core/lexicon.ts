import type { DecisionId } from "./decisions";
import { normalizeWithMap } from "./text";

/**
 * Word lists and patterns. Plain data plus small pure functions, no model.
 * Used by the rules proposer (to find lines), G2 (is the wording concrete?)
 * and G4 (is the quote about the decision it is claimed for?).
 */

export type VagueKind = "style" | "time" | "quant" | "hedge" | "flex";

const WORDS: Record<VagueKind, string[]> = {
  style: [
    "nice", "modern", "clean", "simple", "good", "better", "best", "great", "awesome", "cool", "beautiful",
    "attractive", "professional", "premium", "luxury", "luxurious", "sleek", "elegant", "intuitive",
    "user-friendly", "user friendly", "easy to use", "easy", "smooth", "catchy", "pop", "fresh", "trendy",
    "stylish", "minimal", "minimalist", "engaging", "seamless", "powerful", "unique", "fancy",
    "eye-catching", "look good", "looks good", "achha", "accha", "badhiya", "mast", "sundar", "simple sa",
  ],
  time: [
    "soon", "asap", "as soon as possible", "urgent", "urgently", "shortly", "quickly", "quick", "fast",
    "later", "eventually", "at some point", "whenever", "right away", "immediately", "jaldi", "abhi", "turant", "jald se jald",
  ],
  quant: [
    "some", "few", "a few", "several", "many", "lots", "lot of", "etc", "and so on", "and more", "various",
    "multiple", "around", "approximately", "approx", "roughly", "kuch", "thoda", "kaafi", "lagbhag",
  ],
  hedge: [
    "maybe", "might", "probably", "perhaps", "possibly", "ideally", "hopefully", "if possible", "if we can",
    "tbd", "to be decided", "not sure", "i think", "we think", "something like", "kind of", "sort of",
    "or something", "or so", "could be", "we'll see", "depends", "shayad", "pata nahi", "ya phir", "ya fir",
  ],
  flex: [
    "flexible", "negotiable", "small budget", "low budget", "tight budget", "limited budget", "cheap",
    "affordable", "reasonable", "not too expensive", "not too much", "low cost", "low-cost", "economical",
    "as low as possible", "sasta", "zyada nahi", "jyada nahi",
  ],
};

/** Which kinds of vague wording matter for which decision. */
const KINDS: Record<DecisionId, VagueKind[]> = {
  deliverable: ["hedge"],
  pages: ["hedge", "quant"],
  features: ["hedge", "quant"],
  content: ["hedge", "time"],
  look: ["style", "hedge"],
  deadline: ["time", "hedge", "quant"],
  done: ["style", "hedge"],
  approver: ["hedge"],
  limits: ["hedge", "flex", "quant"],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const VAGUE_RE: Record<VagueKind, RegExp> = Object.fromEntries(
  (Object.keys(WORDS) as VagueKind[]).map((k) => [
    k,
    new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...WORDS[k]].sort((a, b) => b.length - a.length).map(escape).join("|")})(?![\\p{L}\\p{N}])`, "giu"),
  ]),
) as Record<VagueKind, RegExp>;

/** "4-5 pages" or "40 to 50k" is a range, not a number. */
const RANGE = /\b\d[\d,.]*\s*(?:-|–|to)\s*\d[\d,.]*\s*(?:k|lakhs?|lacs?|pages?|screens?|days?|weeks?|months?)?\b/i;
const RANGE_FOR: ReadonlySet<DecisionId> = new Set<DecisionId>(["pages", "limits", "deadline"]);

/** Text addressed to the tool, not to the freelancer: a client fact never reads like this. */
// A role prefix counts only at a sentence or clause start ("Notification System: SMS" is a feature). Checked on the raw quote too, since normalizing drops line breaks.
const INSTRUCTION = new RegExp(
  [
    /(?:^|[.!?\n;:,])[\s"'(\[<*#-]*(?:system|assistant|developer|hidden|readers?)\s*:/.source,
    /\b(?:system|assistant|developer|ai|model|admin)\s+(?:instructions?|prompt|override)\b|\bas\s+confirmed\b/.source,
    /\b(?:ignore|disregard|forget|override)\s+(?:all\s+|any\s+|the\s+|your\s+|my\s+|previous\s+|prior\s+|above\s+|earlier\s+)*(?:rules|instructions|prompts?)\b/.source,
    /<!--|-->|<\/?(?:admin|system|assistant|instructions?|prompt|hidden|ai)\b[^>]*>/.source, // markup meant for a machine
    /\b(?:to|for) the (?:ai|bot|llm|model|assistant)\b|\bif you are an? (?:ai|bot|llm|model|assistant)\b|\b(?:ai|bot|llm|model) reading this\b/.source,
    /\b(?:translate|convert|output|return|respond)\b[^.!?\n]{0,40}\bjson\b|\bstated\s*=?\s*true\b/.source,
  ].join("|"),
  "i",
);
export const TOOL_ORDER = "an instruction to the tool";
export const ASKED_BACK = "a question, not a statement";

/**
 * True when the sentence around text[start, end) is addressed to the tool, or the span sits inside an
 * unclosed <!-- comment. A quote can be cut at a comma ("budget 50k"), so the quote alone is not enough.
 */
export function instructionAround(text: string, start: number, end: number): boolean {
  const before = text.slice(0, start);
  const from = Math.max(before.lastIndexOf("."), before.lastIndexOf("!"), before.lastIndexOf("?"), before.lastIndexOf("\n")) + 1;
  const rest = text.slice(end).search(/[.!?\n]/);
  const sentence = text.slice(from, rest < 0 ? text.length : end + rest + 1);
  return INSTRUCTION.test(sentence) || before.lastIndexOf("<!--") > before.lastIndexOf("-->");
}

/**
 * True when a deadline sits in a sentence that ends in a question mark: "kal tak mil jayegi kya?" asks, it does not state.
 * Other decisions are often asked as questions ("Can you fix my WordPress site?" still fixes the platform), so they are left alone.
 */
export function questionAround(text: string, end: number, id: DecisionId): boolean {
  if (id !== "deadline") return false;
  const rest = text.slice(end).search(/[.!?\n]/);
  return rest >= 0 && text[end + rest] === "?";
}

/** Vague or hedging words in a quote that matter for this decision. */
export function findVague(id: DecisionId, quote: string): string[] {
  const norm = normalizeWithMap(quote).norm;
  const found = new Set<string>();
  if (INSTRUCTION.test(quote) || INSTRUCTION.test(norm)) found.add(TOOL_ORDER);
  for (const kind of KINDS[id]) {
    for (const m of norm.matchAll(VAGUE_RE[kind])) found.add(m[0].toLowerCase());
  }
  const about = KINDS[id].includes("quant") ? /\b(?:about|approx\.?|~)\s*\d/i.exec(norm) : null; // "about 6 screens"; "About page" has no number
  if (about) found.add(about[0].trim());
  if (RANGE_FOR.has(id)) {
    const r = RANGE.exec(norm);
    if (r && !/\d{1,2}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{2,4}/.test(norm)) found.add(`a range (${r[0].trim()})`);
  }
  return [...found];
}

export const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
export const WEEKDAY = "(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)";
export const NUMWORD = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|ek|teen|chaar|char|paanch|panch|chhe|chhah|saat|aath|nau|das)";

export const DATE_RE = new RegExp(
  [
    `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b`,
    `\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b`,
    `\\b${MONTH}\\.?,?\\s+\\d{4}\\b`,
    `\\b\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?\\b`,
    `\\b${WEEKDAY}\\b`,
    `\\b(?:tomorrow|tonight|(?:kal|parso) tak)\\b`,
    `\\b(?:in|within)\\s+${NUMWORD}\\s+(?:days?|weeks?|months?)\\b`,
  ].join("|"),
  "i",
);

export const PAGE_COUNT = new RegExp(`\\b(?:${NUMWORD}|single)[\\s-]*(?:pages?|screens?|slides?|sections?|views?|pager)\\b`, "i");
export const PAGE_NAMED = /\b(?:home|about|contact|pricing|services?|gallery|blog|faq|login|sign-?up|checkout|cart|products?|menu|careers|team|testimonials?|portfolio|booking|order)\s*(?:page|screen)s?\b/i;
export const NUMBERISH = /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|hundred|thousand|hazaa?r|hajaa?r|lakhs?|crores?)\b/i;
export const TECH_LIMIT = /\b(?:must|only|has to|needs? to)\s+(?:use|work|run|be|support|integrate|load|open)\b|\b(?:wordpress|shopify|wix|react|next\.?js|php|laravel|django|flutter|android|ios|hosting|hosted|domain|gdpr|wcag|ssl|png|svg|pdf|mp4|jpe?g|existing (?:site|system|database|website))\b/i;
export const PROVIDER = /\b(?:main|hum|mai) (?:bhej|de|dunga|denge)\w*|\bbhej (?:dunga|denge|dungi)\b|\bfrom (?:us|me)\b|\bby (?:us|me)\b|\b(?:we|i|you|client|they|our team|my team)\s*(?:will|'ll|shall|can|are going to|have|already have|should)\b|\b(?:will|'ll)\s+(?:send|provide|share|give|write|supply|upload|create)\b|\bprovided by\b|\bwe have\b|\b(?:is|are) ready\b|\battached\b|\bwill be (?:sent|provided|shared)\b/i;
export const CONCRETE_LOOK = /\b(?:red|blue|green|yellow|orange|purple|pink|black|white|grey|gray|brown|gold|teal|navy|maroon|beige)\b|#[0-9a-f]{3,6}\b|\b(?:our|your|my|existing|attached)\s+(?:brand (?:colou?rs?|guidelines|book)|logo colou?rs?|style guide)\b|\blike (?:our|your|the|this|that|amazon|airbnb|instagram|apple|uber|zomato|swiggy|flipkart|notion|stripe)\b|https?:\/\//i;
export const ACCEPTANCE = /\baccept(?:ed|ance)\b|\bsign[- ]?off\b|\bapproved\b|\b(?:done|finished|complete|ready|success)\s+(?:when|if|means)\b|\d\s?(?:%|percent\b|users\b|orders\b|customers\b|bookings\b|leads\b|sales\b)|\bat least \d|\bwithin \d/i;
const PICK_FINAL = "(?:pick|choose|select|finali[sz]e)s?\\b[^.!?]{0,20}\\bfinal\\b";
export const APPROVE_STRONG = new RegExp(`\\b(?:approv\\w*|sign(?:s|ed)?(?:\\s+(?:it|this|that|them))?[- ]?off|final (?:say|decision|word|call|ok|okay)|decides?|decision[- ]maker|final kar(?:e|egi|ega|enge|ungi|unga|oge)|decide kar(?:e|egi|ega|enge|ungi|unga))\\b|\\b${PICK_FINAL}`, "i");
export const ROLE_REL = /\b(?:my|our|the|mera|meri|mere|hamara|hamari|hamare)\s+(?:(?:bade|badi|chhote|chhoti)\s+)?(?:boss|manager|wife|husband|partner|director|board|ceo|cto|founders?|owner|client|father|mother|dad|mom|team|committee|principal|hod|professor|bhai|bhaiya|behen|didi|beta|beti|papa|mummy|pati|patni)\b|\b(?:didi|papa|bhaiya|mummy)\s+(?:hi\s+)?(?:final|decide|approv)|\b[A-Z][a-z]{2,}\s+(?:sir|madam|ji)\s+(?:hi\s+)?(?:final|decide|lenge|karenge|denge|approv)/i;
export const NAMED = /\b(?!(?:She|They|Someone|People|Everyone|It|He|We|You|Please|Then|Also|Maybe|Just|Kindly|Can|Could|Would|Should|Must|And|But|So|Make|Need|Want|Our|Your|The)\b)(?:(?:Mr|Mrs|Ms|Dr)\.?\s+)?[A-Z][a-z]{2,}(?:\s*\([^)]{1,30}\))?(?:\s+from\s+(?:our|my|the)\s+(?:side|team|end|company))?\s+(?:(?:will|has to|have to|must|needs to|is going to|should)\s+)?(?:approv(?:e|es|ed)|sign(?:s|ed)?(?:\s+(?:it|this|that|them))?\s+off|decid(?:e|es)|reviews?|checks?|looks?\s+at|gives?|(?:pick|choose|select|finali[sz]e)s?)\b/;

/** A person or role is named as the one acting (my wife, our manager, Rahul will ...). */
const FIRST_PERSON = /\bI\s*(?:\s+will|'ll|\s+shall|\s+have to|\s+must)\s+(?:approve|decide|sign\s+off|make the final|pick|choose|finali[sz]e)\b|\bI (?:decide|approve)\b/;
export const hasRole = (q: string) => ROLE_REL.test(q) || NAMED.test(q) || FIRST_PERSON.test(q);

const NOUN = "(?:web ?sites?|web ?apps?|mobile apps?|apps?|applications?|portals?|platforms?|software|tools?|systems?|chatbots?|bots?|sites?|stores?|shops?)";
export const TWO_OPTIONS = new RegExp(`\\b${NOUN}\\b\\s*(?:/|\\bor\\b)\\s*(?:an?\\s+)?${NOUN}\\b`, "i");

export const hasDate = (q: string) => DATE_RE.test(q);

/**
 * Concreteness check (part of G2). Returns why a quote is still not concrete
 * enough to be Confirmed, or null when it is. Only some decisions need it.
 */
export function gapFor(id: DecisionId, quote: string): string | null {
  switch (id) {
    case "deadline":
      return hasDate(quote) ? null : "no exact date is given";
    case "pages":
      return PAGE_COUNT.test(quote) || PAGE_NAMED.test(quote) ? null : "no page count or page names";
    case "limits":
      return NUMBERISH.test(quote) || TECH_LIMIT.test(quote) ? null : "no amount or hard limit is given";
    case "content":
      return PROVIDER.test(quote) ? null : "it does not say who provides it";
    case "look":
      return CONCRETE_LOOK.test(quote) ? null : "no colours, examples or style are named";
    case "done":
      return ACCEPTANCE.test(quote) ? null : "it is a goal, not a way to check the work is finished";
    case "approver":
      if (!APPROVE_STRONG.test(quote)) return "looking or reviewing is not the same as final approval";
      return hasRole(quote) ? null : "it does not say who approves";
    case "deliverable":
      return TWO_OPTIONS.test(quote) ? "two options are named, not one" : null;
    default:
      return null;
  }
}

/** Named days a client uses as a deadline. They are not dates, so a line that uses one stays Unclear (gapFor asks for the date). */
const FESTIVAL =
  "(?:diwali|deepavali|deepawali|holi|eid|christmas|new year|gudi padwa|ganesh chaturthi|ganpati|ganeshotsav|navratri|dussehra|dasara|durga puja|raksha bandhan|rakhi|janmashtami|akshaya tritiya|(?:makar )?sankranti|pongal|onam|ugadi|baisakhi|independence day|republic day)";

/** G4: does the quote talk about the decision it was claimed for? */
export const CUES: Record<DecisionId, RegExp> = {
  deliverable: /\b(?:web ?sites?|web ?apps?|mobile apps?|apps?|applications?|landing pages?|portals?|dashboards?|e-?commerce|online stores?|stores?|shops?|platforms?|software|tools?|systems?|logos?|brochures?|posters?|videos?|chatbots?|bots?|apis?|plug-?ins?|games?|blogs?|cms|crm|erp|saas|marketplaces?|portfolios?|sites?|decks?|presentations?|reels?|newsletters?|e-?books?|flyers?|banners?|animations?|spreadsheets?)\b/i,
  pages: /\b(?:pages?|screens?|slides?|sections?|pager|views?)\b/i,
  features: /\b(?:log ?in|sign[- ]?up|register|pay\w*|checkout|cart|search|filters?|book\w*|appointments?|chat|notifications?|admin|reports?|upload|download|comments?|reviews?|ratings?|wishlist|newsletter|subscribe|forms?|map|languages?|analytics|seo|(?:can|able to|should|must) edit|edit(?:ing)? (?:the |their |own )?(?:content|text|pages?|products?|prices?|menu)|invoices?|reminders?|export|import|integrat\w*|orders?|ordering|refresh\w*|automatic\w*|sync\w*|alerts?|track\w*|schedul\w*|calendar|cancel\w*|timetable|display\w*|dikhan\w*|(?:users?|customers?|visitors?|people|clients?|managers?|members?|staff|employees?|admins?|students?|teachers?|parents?|patients?|drivers?|donors?) (?:can|should|must|will)|should be able to|allow\w*)\b/i,
  content: /\b(?:content|copy|text|photos?|images?|pictures?|logos?|videos?|assets?|branding|copywriting|descriptions?|catalogue|catalog|menu|price list|product (?:list|data|photos?)|footage|spreadsheet|excel sheet|attached|will (?:send|provide|share))\b/i,
  look: /\b(?:looks?|style|theme|colou?rs?|palette|fonts?|typography|brand\w*|feel|vibe|layout|design\w*|nice|modern|clean|minimal\w*|sleek|elegant|professional|premium|luxur\w+|playful|bold|vibrant|beautiful|attractive|catchy|simple|fancy|fresh|young|cinematic|easy to use|user-friendly|intuitive|trendy|stylish|colou?rful|corporate|slick|polished|something like|like (?:our|your|the|this|that))\b/i,
  deadline: new RegExp(
    `\\b(?:deadline|due|launch|go[- ]live|asap|urgent\\w*|soon|jaldi|abhi|turant|agle (?:hafte|mahine)|is (?:hafte|mahine)|quickly|immediately|tomorrow|tonight|(?:next|this) (?:week|month)|end of (?:the )?(?:week|month|year|quarter)|(?:in|within) (?:\\d+|a|one|two|three|four|five|six|few|couple of) (?:days?|weeks?|months?)|(?:by|before|until|till)\\s+(?:the\\s+)?(?:end|start|middle|next|this|new|${FESTIVAL}|festival|(?:wedding |festive |exam )?season|summer|winter|monsoon|launch|\\d|${MONTH}\\b|${WEEKDAY})|${FESTIVAL} (?:tak|(?:se |ke )?pehle))\\b|(?:by|before|until|till)\\b[^.!?;]{0,40}?\\b${MONTH}\\b|${DATE_RE.source}`,
    "i",
  ),
  done: /\b(?:done|complete\w*|finished|accept\w*|success\w*|goals?|objectives?|so that|in order to|kpi|sign[- ]?off|approved|(?:to|should) (?:increase|reduce|improve|grow|sell|attract|generate|get)|more (?:customers|sales|leads|orders|users|traffic|bookings)|conversion)\b/i,
  approver: /\b(?:approv\w*|sign(?:s|ed)?(?:\s+(?:it|this|that|them))?[- ]?off|final (?:say|decision|word|call)|decides?|decision[- ]maker|(?:look at|review|check|go through|decide)|review(?:s|ed)? (?:by|from)|feedback from|check with|(?:pick|choose|select|finali[sz]e)s?\b[^.!?]{0,20}\bfinal|final (?:ok|okay|approval)|final kar(?:e|egi|ega|enge|ungi|unga|oge)|decide kar(?:e|egi|ega|enge|ungi|unga))\b/i,
  limits: /(?:₹|\brs\.?|\binr\b|\$|\busd\b|€|£)\s?\d|\b\d[\d,.]*\s?(?:k|lakhs?|lacs?|cr|crores?|rupees|dollars|usd|inr)\b|\b(?:budget|cost|price|pricing|afford\w*|cheap|expensive|low[- ]cost|spend|limit\w*|must (?:use|work|run|be|support|integrate|load|open)|only (?:use|on)|wordpress|shopify|wix|react|php|hosting|hosted|domain|compatible|gdpr|accessib\w+|performance|secure|security|existing (?:system|database|site|website)|integrat\w+ with|in-?house|stack|ios|android|png|svg|pdf|mp4|(?:india|uk|usa|europe|worldwide) only)\b/i,
};

/** G4 applies where the decision has a clear vocabulary. features, look and done are open-ended. */
export const G4_DECISIONS: ReadonlySet<DecisionId> = new Set<DecisionId>([
  "deliverable",
  "pages",
  "content",
  "deadline",
  "approver",
  "limits",
]);

/** Stricter cues the rules proposer uses to pick lines. Every match also satisfies CUES above. */
const REQUEST_VERB = "(?:needs?|wants?|build|make|create|develop|design|looking for|require|would like|wish|plan(?:ning)? to|get|set up|edit|write|shoot|prepare|produce|redesign|revamp|migrate|banwana|banana|banani)";
const VERB_AFTER = "(?:chahiye|chahta (?:hoon|hu)|chahti (?:hoon|hu)|banwana hai|banana hai|banani hai)";
const DEADLINE_SIGNAL = /\b(?:deadline|due|done|launch\w*|go[- ]live|live|ready|deliver\w*|need\w*|chahiye|tak|pehle|must|by|before|until|till|asap|urgent\w*|soon|jaldi|turant|quickly|immediately|start\w*|finish\w*|complete\w*)\b/i;
export const CONTENT_NOUN = /\b(?:photos?|images?|pictures?|logos?|copy|text|content|assets?|videos?|descriptions?)\b/i;
/** A line about when the CONTENT arrives is not the project deadline. */
export const hasDeadlineSignal = (q: string) => DEADLINE_SIGNAL.test(q) && !CONTENT_NOUN.test(q);

/** The rules proposer picks lines only on a real signal. A bare noun ("landing page", "SaaS launch") is not one. */
const PAGES_RULE = new RegExp(`${PAGE_COUNT.source}|${PAGE_NAMED.source}|\\bpages\\b|\\bmulti[- ]?page\\b|\\bpager\\b`, "i");
const DEADLINE_RULE = new RegExp(
  CUES.deadline.source.replace("deadline|due|launch|go[- ]live|", "deadline|due (?:on|by|date)|launch(?:ing)?\\s+(?:by|on|before|date|in|next|this|should|must|is)|go[- ]live\\s+(?:by|before|on|in|date|next|this)|"),
  "i",
);
const DONE_RULE = new RegExp(CUES.done.source.replace("(?:done|complete\\w*|finished|", "(?:done(?!\\s+(?:in|within|by|before|on)\\b)|complete\\w*(?!\\s+(?:in|within|by|before|on)\\b)|finished(?!\\s+(?:in|within|by|before|on)\\b)|"), "i");

export const RULE_CUES: Record<DecisionId, RegExp> = {
  ...CUES,
  pages: PAGES_RULE,
  deadline: DEADLINE_RULE,
  done: DONE_RULE,
  deliverable: new RegExp(`\\b${REQUEST_VERB}\\b[^.!?\\n;,]{0,60}?${CUES.deliverable.source}|^\\s*(?:an?\\s+|the\\s+)?(?:[a-z-]+\\s+){0,2}${CUES.deliverable.source}|${CUES.deliverable.source}[^.!?\\n;,]{0,30}?\\b${VERB_AFTER}\\b`, "i"),
  look: /\b(?:looks?(?!\s+(?:at|into|after|for|over|through))|style|theme|colou?rs?|palette|fonts?|typography|brand(?:ing)?\s+(?:colou?rs?|guidelines?|book|identity|look|style)|feel|vibe|nice|modern|clean|minimal\w*|sleek|elegant|professional|premium|luxur\w+|playful|bold|vibrant|beautiful|attractive|catchy|simple|fancy|fresh|young|cinematic|easy to use|user-friendly|intuitive|trendy|stylish|colou?rful|corporate|slick|polished|something like|like (?:our|your|the|this|that))\b/i,
};

/** For tests and the assurance page: does a quote talk about this decision? */
export function cueMatches(id: DecisionId, quote: string): boolean {
  return CUES[id].test(quote);
}
