/**
 * Text helpers shared by the browser and the server.
 * normalizeWithMap lowercases, unifies quotes and dashes, collapses whitespace,
 * and keeps a map from every normalised character back to the original offset,
 * so a verified quote can be highlighted in the text the user pasted.
 */

export type Normalized = { norm: string; map: number[] };

const APOS = /[‘’‚‛′`´]/g;
const DQUOTE = /[“”„‟″]/g;
const DASH = /[‐‑‒–—―−]/g;

export function normalizeWithMap(s: string): Normalized {
  let norm = "";
  const map: number[] = [];
  let prevSpace = true;
  for (let i = 0; i < s.length; i++) {
    const raw = s[i] as string;
    if (/\s/.test(raw)) {
      if (!prevSpace) {
        norm += " ";
        map.push(i);
        prevSpace = true;
      }
      continue;
    }
    const ch = raw.normalize("NFKC").replace(APOS, "'").replace(DQUOTE, '"').replace(DASH, "-").toLowerCase();
    for (const c of ch) {
      norm += c;
      map.push(i);
    }
    prevSpace = false;
  }
  if (norm.endsWith(" ")) {
    norm = norm.slice(0, -1);
    map.pop();
  }
  return { norm, map };
}

const WRAP = /^[\s"'“”‘’`]+|[\s"'“”‘’`]+$/g;
const ALNUM = /[\p{L}\p{N}]/u;
const WORDCH = /[\p{L}\p{N}_]/u;

export function stripQuoteWrap(q: string): string {
  return q.replace(WRAP, "");
}

export type Span = [number, number];

/**
 * G1 helper. Finds the quote as a contiguous, word-aligned piece of the original.
 * Returns the span in the ORIGINAL text, or null. Ellipses are not allowed.
 */
export function locateQuote(original: string, quote: string, hintStart?: number): Span | null {
  const stripped = stripQuoteWrap(quote);
  if (!stripped || /…|\.{3}/.test(stripped)) return null;
  const q = normalizeWithMap(stripped).norm;
  if (q.length < 2 || !ALNUM.test(q)) return null;

  if (hintStart !== undefined && original.slice(hintStart, hintStart + stripped.length) === stripped) {
    return [hintStart, hintStart + stripped.length];
  }

  const { norm, map } = normalizeWithMap(original);
  let from = 0;
  for (;;) {
    const idx = norm.indexOf(q, from);
    if (idx === -1) return null;
    const before = idx > 0 ? (norm[idx - 1] as string) : " ";
    const after = idx + q.length < norm.length ? (norm[idx + q.length] as string) : " ";
    const firstIsWord = WORDCH.test(q[0] as string);
    const lastIsWord = WORDCH.test(q[q.length - 1] as string);
    const startOk = !(firstIsWord && WORDCH.test(before));
    const endOk = !(lastIsWord && WORDCH.test(after));
    if (startOk && endOk) {
      const start = map[idx] as number;
      const end = (map[idx + q.length - 1] as number) + 1;
      return [start, end];
    }
    from = idx + 1;
  }
}

const NUM_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100,
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAY_RE = /\b(monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat|sunday|sun)\b/g;

/**
 * G3 helper. Canonical numeric and date tokens of a string:
 * 50k = 50,000 = 50000, "five" = 5, "15th" = 15, month and weekday names.
 */
export function numericTokens(s: string): Set<string> {
  const t = s.toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, "$1");
  const out = new Set<string>();
  for (const m of t.matchAll(/(\d[\d,]*(?:\.\d+)?)\s?(k|lakhs?|lacs?|lac|l|cr|crores?|m|million)?\b/g)) {
    let n = parseFloat((m[1] as string).replace(/,/g, ""));
    const u = m[2];
    if (u) {
      if (u === "k") n *= 1e3;
      else if (/^(lakhs?|lacs?|lac|l)$/.test(u)) n *= 1e5;
      else if (/^(cr|crores?)$/.test(u)) n *= 1e7;
      else n *= 1e6;
    }
    if (!Number.isNaN(n)) out.add("n:" + n);
  }
  for (const w of t.match(/[a-z]+/g) ?? []) {
    if (w in NUM_WORDS) out.add("n:" + NUM_WORDS[w]);
    const mi = MONTHS.indexOf(w.slice(0, 3));
    if (mi >= 0 && /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*$/.test(w) && w.length >= 3) {
      if (w.length === 3 || /^(january|february|march|april|june|july|august|september|sept|october|november|december)$/.test(w)) {
        out.add("m:" + MONTHS[mi]);
      }
    }
  }
  for (const m of t.matchAll(DAY_RE)) out.add("d:" + (m[1] as string).slice(0, 3));
  return out;
}

const ABBREV = new Set(["rs", "inr", "no", "e.g", "i.e", "vs", "approx", "mr", "mrs", "ms", "dr", "st", "min", "max"]);
const BULLET = /^\s*(?:[-•*·>]+|\d{1,2}[.)])\s+/;

export type Clause = { start: number; end: number; text: string };

/**
 * Splits the request into clauses with offsets in the ORIGINAL text.
 * Boundaries: line breaks, ; , ! ? and a full stop followed by space.
 * Not split: commas inside numbers (50,000), decimals, "Rs. 500", "e.g.".
 */
export function clauses(text: string): Clause[] {
  const out: Clause[] = [];
  let from = 0;
  const push = (to: number) => {
    let a = from;
    let b = to;
    while (a < b && /\s/.test(text[a] as string)) a++;
    while (b > a && /\s/.test(text[b - 1] as string)) b--;
    const bullet = BULLET.exec(text.slice(a, b));
    if (bullet) a += bullet[0].length;
    if (b - a >= 3) out.push({ start: a, end: b, text: text.slice(a, b) });
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    const next = text[i + 1];
    const prev = text[i - 1];
    let boundary = false;
    if (c === "\n" || c === ";" || c === "!" || c === "?") boundary = true;
    else if (c === ",") boundary = !(prev !== undefined && /\d/.test(prev) && next !== undefined && /\d/.test(next));
    else if (c === ".") {
      const endsWord = next === undefined || /\s/.test(next);
      if (endsWord) {
        const word = /([A-Za-z.]+)$/.exec(text.slice(Math.max(0, i - 6), i))?.[1]?.toLowerCase() ?? "";
        boundary = !ABBREV.has(word);
      }
    }
    if (boundary) {
      push(i);
      from = i + 1;
    }
  }
  push(text.length);
  return out;
}

/** True when the text has letters outside the Latin script (Greek is let through for µ). The rules know English and Roman-script Hinglish only. */
export const unreadableScript = (t: string) => /(?![\p{Script=Latin}\p{Script=Greek}\p{Script=Common}])\p{L}/u.test(t);
