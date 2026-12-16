"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { analyze } from "@/core/analyze";
import { DECISIONS } from "@/core/decisions";
import { formatFeedback, type Feedback } from "@/core/feedback";
import { Button, Chip, useCopy, ScriptNote } from "./ui";

type Pick2<A extends string, B extends string> = A | B | undefined;

/** A tester pastes a request, rates each line, and copies a plain-text result. Nothing is sent anywhere. */
export function TestItRun() {
  const [text, setText] = useState("");
  const [lineRate, setLineRate] = useState<Record<string, Pick2<"right", "wrong">>>({});
  const [lineNote, setLineNote] = useState<Record<string, string>>({});
  const [missed, setMissed] = useState<Record<string, boolean>>({});
  const [missNote, setMissNote] = useState<Record<string, string>>({});
  const [qRate, setQRate] = useState<Record<string, Pick2<"useful", "not-useful">>>({});
  const [note, setNote] = useState("");
  const [includeText, setIncludeText] = useState(false);
  const { copy, note: copied } = useCopy();

  const deferred = useDeferredValue(text);
  const brief = useMemo(() => (deferred.trim().length >= 10 ? analyze(deferred).brief : null), [deferred]);

  // A new request is a new test: earlier ratings belong to the old one.
  const setRequest = (t: string) => {
    setText(t);
    setLineRate({});
    setLineNote({});
    setMissed({});
    setMissNote({});
    setQRate({});
  };

  const result = useMemo(() => {
    if (!brief) return "";
    const f: Feedback = {
      lines: brief.lines.map((l) => ({ decision: l.decision, outcome: l.outcome, rating: lineRate[l.id] ?? "unrated", note: lineNote[l.id] ?? "", quote: l.quote })),
      missing: brief.missing.map((d) => ({ decision: d, missed: Boolean(missed[d]), note: missNote[d] ?? "" })),
      questions: brief.questions.map((q) => ({ decision: q.decision, rating: qRate[q.id] ?? "unrated" })),
      note,
      text: deferred,
    };
    return formatFeedback(f, includeText);
  }, [brief, lineRate, lineNote, missed, missNote, qRate, note, includeText, deferred]);

  const rated = brief ? brief.lines.filter((l) => lineRate[l.id]).length : 0;

  return (
    <div className="mt-5 space-y-6">
      <section aria-labelledby="step1">
        <h2 id="step1" className="text-[17px] font-semibold">
          1. Paste a client request
        </h2>
        <p className="mt-1 text-[14px] text-mute">One you really received is best. A made-up one is fine too.</p>
        <label htmlFor="test-request" className="sr-only">
          Client request
        </label>
        <textarea
          id="test-request"
          value={text}
          maxLength={6000}
          onChange={(e) => setRequest(e.target.value)}
          rows={7}
          placeholder="Paste the client's message here"
          className="mt-2 w-full rounded-md border border-line bg-paper p-3 text-[15px] leading-relaxed"
        />
        <p className="mt-1 text-right text-[12px] text-mute">{text.length} / 6000</p>
        <ScriptNote text={text} />
      </section>

      {brief && (
        <>
          <section aria-labelledby="step2">
            <h2 id="step2" className="text-[17px] font-semibold">
              2. Is each line right?
            </h2>
            <p className="mt-1 text-[14px] text-mute">Right means the quote really says this and the status is fair. Wrong means the app misread it.</p>
            {brief.lines.length === 0 && <p className="mt-2 text-[14px]">The app found no lines in this request.</p>}
            <ul className="mt-2 space-y-2">
              {brief.lines.map((l) => (
                <li key={l.id} className="rounded-md border border-line bg-paper p-3" data-testid="rate-line">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold">{DECISIONS[l.decision].label}</span>
                    <Chip tone={l.outcome === "confirmed" ? "ok" : "warn"}>{l.outcome === "confirmed" ? "Confirmed" : "Unclear"}</Chip>
                  </div>
                  <p className="mt-1 text-[14px]">“{l.quote}”</p>
                  <Choice
                    name={`${DECISIONS[l.decision].label}: ${l.quote.slice(0, 40)}`}
                    value={lineRate[l.id]}
                    options={[
                      ["right", "Right"],
                      ["wrong", "Wrong"],
                    ]}
                    onPick={(v) => setLineRate((r) => ({ ...r, [l.id]: v }))}
                  />
                  {lineRate[l.id] === "wrong" && (
                    <NoteInput label="What is wrong? (optional)" value={lineNote[l.id] ?? ""} onChange={(v) => setLineNote((n) => ({ ...n, [l.id]: v }))} />
                  )}
                </li>
              ))}
            </ul>
          </section>

          {brief.missing.length > 0 && (
            <section aria-labelledby="step3">
              <h2 id="step3" className="text-[17px] font-semibold">
                3. Did the client say any of these?
              </h2>
              <p className="mt-1 text-[14px] text-mute">The app thinks the request says nothing about these. Tick one if the client did say it.</p>
              <ul className="mt-2 space-y-2">
                {brief.missing.map((d) => (
                  <li key={d} className="rounded-md border border-line bg-paper p-3">
                    <label className="flex min-h-11 items-center gap-2.5 text-[14px]">
                      <input type="checkbox" className="h-5 w-5" checked={Boolean(missed[d])} onChange={(e) => setMissed((m) => ({ ...m, [d]: e.target.checked }))} />
                      <span>
                        <span className="font-semibold">{DECISIONS[d].label}</span>: it missed something
                      </span>
                    </label>
                    {missed[d] && <NoteInput label="What did it miss? (optional)" value={missNote[d] ?? ""} onChange={(v) => setMissNote((n) => ({ ...n, [d]: v }))} />}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {brief.questions.length > 0 && (
            <section aria-labelledby="step4">
              <h2 id="step4" className="text-[17px] font-semibold">
                4. Would you ask the client these questions?
              </h2>
              <ul className="mt-2 space-y-2">
                {brief.questions.map((q) => (
                  <li key={q.id} className="rounded-md border border-line bg-paper p-3">
                    <p className="text-[14px]">{q.text}</p>
                    <Choice
                      name={q.text.slice(0, 60)}
                      value={qRate[q.id]}
                      options={[
                        ["useful", "Useful"],
                        ["not-useful", "Not useful"],
                      ]}
                      onPick={(v) => setQRate((r) => ({ ...r, [q.id]: v }))}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="step5" className="space-y-3">
            <h2 id="step5" className="text-[17px] font-semibold">
              5. Copy your result
            </h2>
            <NoteInput label="Anything else? (optional)" value={note} onChange={setNote} />
            <label className="flex min-h-11 items-center gap-2.5 text-[14px]">
              <input type="checkbox" className="h-5 w-5" checked={includeText} onChange={(e) => setIncludeText(e.target.checked)} />
              Include the request text and the quotes. I am fine with that.
            </label>
            <p className="rounded-md border border-line bg-wash px-3 py-2 text-[13px]" data-testid="privacy-note">
              Nothing leaves this page by itself. The result below holds {includeText ? "your ratings, notes, and the request text with emails and phone numbers hidden" : "only your ratings and notes, not the request text"}. You copy it and send it yourself, by WhatsApp or email.
            </p>
            <p className="text-[13px] text-mute">
              {rated} of {brief.lines.length} lines rated.
            </p>
            <Button variant="primary" onClick={() => copy(result, "your test result")}>
              Copy my test result
            </Button>
            <label htmlFor="result-block" className="block text-[13px] text-mute">
              Or select it by hand:
            </label>
            <textarea id="result-block" readOnly value={result} rows={8} className="w-full rounded-md border border-line bg-paper p-2 font-mono text-[12px]" />
          </section>
        </>
      )}

      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 flex justify-center">
        {copied && <div className="drop-in pointer-events-auto rounded-md bg-ink px-4 py-2 text-sm text-white shadow-lg">{copied}</div>}
      </div>
    </div>
  );
}

function Choice<T extends string>({ name, value, options, onPick }: { name: string; value: T | undefined; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div role="group" aria-label={name} className="mt-2 flex gap-2">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onPick(v)}
          className={`min-h-11 min-w-[88px] rounded-md border px-3 text-sm font-medium ${value === v ? "border-ink bg-ink text-white" : "border-line bg-paper text-ink hover:bg-wash"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function NoteInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-2 block text-[13px] text-mute">
      {label}
      <input value={value} maxLength={300} onChange={(e) => onChange(e.target.value)} className="mt-1 block min-h-11 w-full rounded-md border border-line bg-paper px-2 text-[14px] text-ink" />
    </label>
  );
}
