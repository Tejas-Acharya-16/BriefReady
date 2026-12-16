"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { unreadableScript } from "@/core/text";
import type { GateResult } from "@/core/verify";

export type Tone = "ok" | "warn" | "bad" | "neutral";

const TONE: Record<Tone, string> = {
  ok: "bg-ok-wash text-ok",
  warn: "bg-warn-wash text-warn",
  bad: "bg-bad-wash text-bad",
  neutral: "bg-wash text-mute",
};

export function Chip({ tone = "neutral", children, title }: { tone?: Tone; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>
      {children}
    </span>
  );
}

export function Button({
  variant = "secondary",
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" }) {
  const base =
    "inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
  const look =
    variant === "primary"
      ? "bg-ink text-white hover:bg-[#25335a]"
      : variant === "ghost"
        ? "text-mute hover:bg-wash hover:text-ink"
        : "border border-line bg-paper text-ink hover:bg-wash";
  return <button type="button" className={`${base} ${look} ${className}`} {...rest} />;
}

/** Shown under a client text box: without it, a message in Hindi script just looks empty. */
export function ScriptNote({ text }: { text: string }) {
  if (!unreadableScript(text)) return null;
  return (
    <p className="rounded-md bg-warn-wash px-3 py-2 text-[13px]" role="status" data-testid="script-note">
      Part of this is in a script the app cannot read, such as Hindi or Marathi letters. It reads English and Hinglish typed in English letters, so check that part yourself.
    </p>
  );
}

/** A textarea that grows with its content, so edited lines never hide text. */
export function AutoTextarea({
  value,
  onChange,
  mono = true,
  label,
  onFocus,
  onBlur,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  mono?: boolean;
  label: string;
  onFocus?: () => void;
  onBlur?: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useLayoutEffect(fit, [value, fit]);
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={label}
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      onBlur={onBlur}
      className={`block w-full resize-none rounded border border-transparent bg-transparent px-1.5 py-1 hover:border-line focus:border-accent focus:bg-paper ${mono ? "quote" : "text-[15px] leading-6"} ${className}`}
    />
  );
}

const GATE_NAME: Record<string, string> = {
  G1: "Quote is in the request",
  G2: "Wording is concrete",
  G3: "Numbers and dates are the client's",
  G4: "Quote is about this decision",
};

/** The four checks one line went through, in plain words. */
export function GateList({ gates }: { gates: GateResult[] }) {
  return (
    <ul className="mt-2 space-y-1 text-[13px]">
      {gates.map((g) => (
        <li key={g.gate} className="flex items-start gap-2">
          <span
            aria-hidden
            className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
              g.ok === true ? "bg-ok-wash text-ok" : g.ok === false ? "bg-warn-wash text-warn" : "bg-wash text-mute"
            }`}
          >
            {g.ok === true ? "✓" : g.ok === false ? "!" : "–"}
          </span>
          <span>
            <span className="font-medium">{GATE_NAME[g.gate]}.</span> <span className="text-mute">{g.note}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Copy to clipboard with a visible, announced confirmation. */
export function useCopy() {
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copy = useCallback(async (text: string, what: string) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
    }
    setNote(ok ? `Copied ${what}` : "Copy was blocked. Select the text and copy it by hand.");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(""), 3000);
  }, []);
  return { copy, note };
}
