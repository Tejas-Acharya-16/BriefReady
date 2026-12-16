"use client";

import { useMemo, useState } from "react";
import { suggestMove } from "@/core/answers";
import { checkChange, freezeAgreed, type ChangeKind, type Frozen } from "@/core/changes";
import { DECISION_IDS, DECISIONS, type DecisionId } from "@/core/decisions";
import type { Conflict } from "@/core/conflicts";
import type { Doc } from "@/core/compile";
import type { Reply, ThreadAnalysis } from "@/core/thread";
import { Button, Chip, type Tone, ScriptNote } from "./ui";

const MAX_REPLIES = 10;
const MAX_CHARS = 6000;

/* ---------------------------------------------------------------- */
/* Replies: paste the client's answers back                           */
/* ---------------------------------------------------------------- */

type RepliesProps = {
  analysis: ThreadAnalysis;
  replies: Reply[];
  /** The questions as numbered in the message that was copied for the client. */
  askedNow: (DecisionId | null)[];
  onAdd: (r: Reply) => void;
  onRemove: (i: number) => void;
  onMap: (replyIndex: number, key: string, to: DecisionId | "skip" | "auto") => void;
};

export function RepliesPane({ analysis, replies, askedNow, onAdd, onRemove, onMap }: RepliesProps) {
  const [draft, setDraft] = useState("");
  const trimmed = draft.trim();
  const duplicate = replies.some((r) => r.text.trim() === trimmed);
  const full = replies.length >= MAX_REPLIES;
  const can = trimmed.length >= 2 && !duplicate && !full;
  const asking = askedNow.filter((d): d is DecisionId => d !== null);

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-mute">
        Paste the client's answer to your questions. Each answer is matched to a question, then checked the same four ways as the request. A vague answer keeps the line Unclear and the question comes back sharper. A line that is already Confirmed is never replaced silently.
      </p>
      <div className="rounded-md bg-wash px-3 py-2 text-[13px]">
        {asking.length ? (
          <>
            <span className="font-medium">Matched to the questions you would send now:</span>{" "}
            {askedNow.map((d, i) => (d ? `${i + 1}. ${DECISIONS[d].short}` : `${i + 1}. (your own question)`)).join("  ·  ")}
          </>
        ) : (
          "There are no open questions. A reply can still add or fix a line."
        )}
      </div>
      <label className="block">
        <span className="text-[13px] font-semibold">Client's reply</span>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={MAX_CHARS}
          rows={6}
          placeholder={"1. 28 January 2027\n2. 5 pages: Home, Classes, Teachers, Pricing, Contact\n3. Priya approves"}
          aria-label="Paste the client's reply here"
          className="ruled mt-1 w-full resize-y rounded-md border border-line focus:outline-none"
        />
      </label>
      <ScriptNote text={draft} />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          disabled={!can}
          onClick={() => {
            if (!can) return;
            onAdd({ text: draft, asked: askedNow });
            setDraft("");
          }}
        >
          Add reply to the brief
        </Button>
        <span className="text-[13px] text-mute" role="status">
          {duplicate ? "This reply is already added." : full ? `Up to ${MAX_REPLIES} replies.` : `${draft.length} / ${MAX_CHARS}`}
        </span>
      </div>

      {replies.length === 0 && <p className="rounded-md border border-dashed border-line px-3 py-4 text-[13px] text-mute">No replies yet. Paste one above to see how each answer is read.</p>}

      <ol className="space-y-4">
        {replies.map((r, i) => {
          const res = analysis.replies[i];
          if (!res) return null;
          return (
            <li key={`${i}-${r.text.length}`} className="rounded-md border border-line">
              <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                <h4 className="text-[14px] font-semibold">Reply {i + 1}</h4>
                <Button variant="ghost" className="min-h-7 px-2 text-xs" onClick={() => onRemove(i)} aria-label={`Remove reply ${i + 1}`}>
                  Remove
                </Button>
              </div>
              <ul className="divide-y divide-line">
                {res.items.map((it) => {
                  const vs = res.verdicts.filter((v) => v.span && it.span[0] <= v.span[0] && v.span[1] <= it.span[1] + 1);
                  const mine = vs.find((v) => v.proposal.decision === it.decision) ?? vs[0];
                  const others = vs.filter((v) => v !== mine);
                  const tone: Tone = mine?.outcome === "confirmed" ? "ok" : mine?.outcome === "unclear" ? "warn" : "neutral";
                  return (
                    <li key={it.key} className="px-3 py-2">
                      <p className="text-[13px]">“{it.text}”</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="text-mute">answers</span>
                        <select
                          aria-label={`Which question does “${it.text.slice(0, 40)}” answer?`}
                          value={it.manual ? (it.decision ?? "skip") : "auto"}
                          onChange={(e) => onMap(i, it.key, e.target.value as DecisionId | "skip" | "auto")}
                          className="rounded border border-line bg-paper px-1.5 py-1 text-[13px]"
                        >
                          <option value="auto">{it.decision ? `${DECISIONS[it.decision].short} (${it.by === "number" ? `question ${it.n}` : it.by === "label" ? "labelled" : it.by === "type" ? "bare date or amount" : "found by wording"})` : "not placed"}</option>
                          {DECISION_IDS.map((d) => (
                            <option key={d} value={d}>
                              {DECISIONS[d].short}
                            </option>
                          ))}
                          <option value="skip">Ignore this answer</option>
                        </select>
                        {mine ? <Chip tone={tone}>{mine.outcome === "confirmed" ? "Confirmed" : mine.outcome === "unclear" ? "Unclear" : "Dropped"}</Chip> : <Chip>Not placed</Chip>}
                        {mine && mine.outcome !== "confirmed" && <span className="text-mute">{mine.reason}</span>}
                        {others.map((o) => (
                          <Chip key={o.id} tone={o.outcome === "confirmed" ? "ok" : "warn"} title={o.reason}>
                            also {DECISIONS[o.proposal.decision].short}: {o.outcome}
                          </Chip>
                        ))}
                      </div>
                      {(() => {
                        const to = suggestMove(it);
                        return to ? (
                          <p className="mt-1.5 flex flex-wrap items-center gap-2 rounded bg-warn-wash px-2 py-1 text-[13px]" role="status" data-testid="move-hint">
                            This looks like an answer about {DECISIONS[to].short}, but it is numbered as question {it.n}.
                            <Button className="min-h-7 px-2 text-xs" onClick={() => onMap(i, it.key, to)}>
                              Move it to {DECISIONS[to].short}
                            </Button>
                          </p>
                        ) : null;
                      })()}
                    </li>
                  );
                })}
                {res.items.length === 0 && <li className="px-3 py-2 text-[13px] text-mute">Nothing found in this reply.</li>}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Conflicts                                                         */
/* ---------------------------------------------------------------- */

export function ConflictsPane({ conflicts, onCopy }: { conflicts: Conflict[]; onCopy: (t: string, what: string) => void }) {
  if (!conflicts.length)
    return (
      <p className="rounded-md border border-dashed border-line px-3 py-4 text-[13px] text-mute" data-testid="no-conflicts">
        No contradictions found. A flag appears only when the client's own words disagree on the same point (two dates, two amounts, a page count that does not match the pages named). Milestones, ranges and “up to” limits are not flagged.
      </p>
    );
  return (
    <div className="space-y-3" data-testid="conflicts">
      <p className="text-[13px] text-mute">The client says two different things. Neither side is chosen for them. The line stays Unclear until they answer.</p>
      {conflicts.map((c) => (
        <article key={c.id} className="rounded-md border border-line border-l-4 border-l-[#d98d00] px-3 py-2.5">
          <h4 className="text-[14px] font-semibold">
            {DECISIONS[c.decision].label} <Chip tone="warn">{c.what}</Chip>
          </h4>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <blockquote className="rounded bg-wash px-2.5 py-2 text-[13px]">
              <span className="block text-xs text-mute">{c.a.doc === 0 ? "In the request" : `In reply ${c.a.doc}`}</span>“{c.a.quote}”
            </blockquote>
            <blockquote className="rounded bg-wash px-2.5 py-2 text-[13px]">
              <span className="block text-xs text-mute">{c.b.doc === 0 ? "In the request" : `In reply ${c.b.doc}`}</span>“{c.b.quote}”
            </blockquote>
          </div>
          <p className="mt-2 text-[13px]">{c.question}</p>
          <Button variant="ghost" className="-ml-2 mt-1 min-h-8 text-[13px]" onClick={() => onCopy(c.question, "the question")}>
            Copy question
          </Button>
        </article>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Change-request check                                              */
/* ---------------------------------------------------------------- */

const KIND: Record<ChangeKind, { label: string; tone: Tone; bar: string }> = {
  covered: { label: "Already covered", tone: "ok", bar: "border-l-ok" },
  changes: { label: "Changes a Confirmed line", tone: "bad", bar: "border-l-bad" },
  new: { label: "New, not in the brief", tone: "warn", bar: "border-l-[#d98d00]" },
  vague: { label: "Too vague to judge", tone: "neutral", bar: "border-l-mute" },
};

type ChangesProps = {
  analysis: ThreadAnalysis;
  frozen: Frozen | null;
  onFreeze: (f: Frozen | null) => void;
  message: string;
  onMessage: (m: string) => void;
  onCopy: (t: string, what: string) => void;
};

export function ChangesPane({ analysis, frozen, onFreeze, message, onMessage, onCopy }: ChangesProps) {
  const live = useMemo(() => freezeAgreed(analysis, "live"), [analysis]);
  const base = frozen ?? live;
  const report = useMemo(() => (message.trim().length >= 3 ? checkChange(base, message) : null), [base, message]);
  const confirmedNow = analysis.brief.counts.confirmed;
  return (
    <div className="space-y-4">
      <p className="text-[13px] text-mute">
        Once the brief is agreed, paste a later message from the client. Each ask is marked: already covered, changes a Confirmed line (old and new side by side), new, or too vague to judge. It compares quoted words only. It does not price anything.
      </p>
      <div className="flex flex-wrap items-center gap-3 rounded-md bg-wash px-3 py-2 text-[13px]">
        {frozen ? (
          <>
            <span>
              Comparing with the brief you froze ({frozen.lines.length} Confirmed lines, {new Date(frozen.at).toLocaleString()}).
            </span>
            <Button className="min-h-8" onClick={() => onFreeze(freezeAgreed(analysis))} disabled={confirmedNow === 0}>
              Freeze again
            </Button>
            <Button variant="ghost" className="min-h-8" onClick={() => onFreeze(null)}>
              Use the live brief
            </Button>
          </>
        ) : (
          <>
            <span>Comparing with the live brief ({live.lines.length} Confirmed lines). Freeze it when the client agrees, so later edits do not move the baseline.</span>
            <Button className="min-h-8" onClick={() => onFreeze(freezeAgreed(analysis))} disabled={confirmedNow === 0}>
              Freeze as agreed
            </Button>
          </>
        )}
      </div>
      <label className="block">
        <span className="text-[13px] font-semibold">Client's new message</span>
        <textarea
          value={message}
          onChange={(e) => onMessage(e.target.value)}
          maxLength={MAX_CHARS}
          rows={5}
          placeholder="Can we move the launch to 5 April 2027? Also add an online ordering page."
          aria-label="Paste the client's new message here"
          className="ruled mt-1 w-full resize-y rounded-md border border-line focus:outline-none"
        />
      </label>
      <ScriptNote text={message} />
      {!report && <p className="rounded-md border border-dashed border-line px-3 py-4 text-[13px] text-mute">Paste a message to see what it changes.</p>}
      {report && (
        <div className="space-y-3" data-testid="change-report">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(KIND) as ChangeKind[]).map((k) => (
              <Chip key={k} tone={KIND[k].tone}>
                {report.counts[k]} {KIND[k].label.toLowerCase()}
              </Chip>
            ))}
          </div>
          {report.items.length === 0 && <p className="rounded-md bg-wash px-3 py-2 text-[13px]">Nothing in this message asks for anything. No change to the brief.</p>}
          <ul className="space-y-2">
            {report.items.map((it) => (
              <li key={it.id} className={`rounded-md border border-line border-l-4 px-3 py-2 ${KIND[it.kind].bar}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone={KIND[it.kind].tone}>{KIND[it.kind].label}</Chip>
                  {it.decision && <span className="text-[13px] font-semibold">{DECISIONS[it.decision].label}</span>}
                </div>
                {it.kind === "changes" ? (
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    <blockquote className="rounded bg-wash px-2.5 py-1.5 text-[13px]">
                      <span className="block text-xs text-mute">Agreed</span>“{it.agreed}”
                    </blockquote>
                    <blockquote className="rounded bg-wash px-2.5 py-1.5 text-[13px]">
                      <span className="block text-xs text-mute">Now</span>“{it.quote}”
                    </blockquote>
                  </div>
                ) : (
                  <p className="mt-1 text-[13px]">“{it.quote}”</p>
                )}
                <p className="mt-1 text-[13px] text-mute">{it.note}</p>
              </li>
            ))}
          </ul>
          {report.items.some((i) => i.kind !== "covered") && (
            <div>
              <p className="mb-1 text-[13px] font-semibold">Reply to send</p>
              <pre className="whitespace-pre-wrap rounded-md bg-wash px-3 py-2 text-[13px]">{report.reply}</pre>
              <Button variant="primary" className="mt-2" onClick={() => onCopy(report.reply, "the reply")}>
                Copy reply
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export type { Doc };
