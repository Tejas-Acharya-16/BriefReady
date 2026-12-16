import { describe, expect, it } from "vitest";
import { clauses, locateQuote, normalizeWithMap, numericTokens, unreadableScript } from "@/core/text";

describe("locateQuote (G1 helper)", () => {
  const t = "We need it by 15th January. Budget is Rs. 50,000 — max.";
  it("finds an exact piece and returns original offsets", () => {
    const s = locateQuote(t, "need it by 15th January");
    expect(s).not.toBeNull();
    expect(t.slice(s![0], s![1])).toBe("need it by 15th January");
  });
  it("ignores case, curly quotes, dashes and extra spaces", () => {
    expect(locateQuote("It’s  a “bold”   plan – really", `it's a "bold" plan - really`)).not.toBeNull();
  });
  it("rejects invented text", () => {
    expect(locateQuote(t, "We need it by 20 February")).toBeNull();
  });
  it("rejects ellipsis joins", () => {
    expect(locateQuote(t, "We need … Budget")).toBeNull();
    expect(locateQuote(t, "We need ... Budget")).toBeNull();
  });
  it("is word aligned: a quote cannot start or end inside a word", () => {
    expect(locateQuote("catalogue of cakes", "cat")).toBeNull();
    expect(locateQuote("catalogue of cakes", "logue of cakes")).toBeNull();
    expect(locateQuote("a cat sat", "cat")).not.toBeNull();
  });
  it("rejects empty and one-character quotes", () => {
    expect(locateQuote(t, "")).toBeNull();
    expect(locateQuote(t, "  ")).toBeNull();
    expect(locateQuote(t, "W")).toBeNull();
  });
  it("uses the hint to pick the right occurrence", () => {
    const x = "pages. more pages.";
    expect(locateQuote(x, "pages", 12)).toEqual([12, 17]);
  });
  it("maps back to the original when whitespace collapses", () => {
    const x = "a   b\n\n c";
    const s = locateQuote(x, "b c")!;
    expect(x.slice(s[0], s[1])).toBe("b\n\n c");
  });
  it("normalizeWithMap map length equals norm length", () => {
    const n = normalizeWithMap("  Ａbc  ‘x’ ");
    expect(n.map.length).toBe(n.norm.length);
    expect(n.norm).toBe("abc 'x'");
  });
});

describe("numericTokens (G3 helper)", () => {
  const same = (a: string, b: string) => expect([...numericTokens(a)].sort()).toEqual([...numericTokens(b)].sort());
  it("treats 50k, 50,000 and ₹50000 as the same number", () => {
    same("50k", "₹50,000");
    same("50,000", "50000");
  });
  it("handles lakh, crore and number words", () => {
    same("4 lakh", "4,00,000");
    same("five pages", "5 pages");
    expect(numericTokens("2 crore").has("n:20000000")).toBe(true);
  });
  it("handles ordinals, months and weekdays", () => {
    same("15th January", "15 jan");
    expect(numericTokens("by Friday").has("d:fri")).toBe(true);
  });
  it("does not read plain words as months", () => {
    expect(numericTokens("market margin decade").size).toBe(0);
  });
  it("keeps different numbers different", () => {
    expect(numericTokens("5 pages").has("n:7")).toBe(false);
  });
});

describe("clauses", () => {
  it("splits on sentence ends, commas and line breaks", () => {
    const t = "Need a site, 5 pages. Budget is 50,000.\n- login";
    expect(clauses(t).map((c) => c.text)).toEqual(["Need a site", "5 pages", "Budget is 50,000", "login"]);
  });
  it("keeps Rs. and decimals together", () => {
    const c = clauses("Budget Rs. 500 or 1.5 lakh");
    expect(c).toHaveLength(1);
  });
  it("offsets point into the original text", () => {
    const t = "  Hello there. Next one";
    for (const c of clauses(t)) expect(t.slice(c.start, c.end)).toBe(c.text);
  });
});

describe("unreadableScript", () => {
  it("is true for scripts the rules have no words for", () => {
    for (const t of ["मुझे एक वेबसाइट चाहिए", "5 pages, मला वेबसाइट पाहिजे", "ನನಗೆ ವೆಬ್‌ಸೈಟ್ ಬೇಕು"]) expect(unreadableScript(t)).toBe(true);
  });
  it("is false for English, Hinglish, accents, currency and emoji", () => {
    for (const t of ["", "bhai website chahiye, 50k tak", "Café menu, ₹50,000 🎂 5 µm", "𝗕𝗼𝗹𝗱 text"]) expect(unreadableScript(t)).toBe(false);
  });
});
