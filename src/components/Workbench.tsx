"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { analyze } from "@/core/analyze";
import { analyzeThread, type Reply } from "@/core/thread";
import { freezeAgreed, type Frozen } from "@/core/changes";
import { DEMOS } from "@/core/demos";
import type { DecisionId } from "@/core/decisions";
import { docToMarkdown, toDoc, type Doc, type DocLine } from "@/core/compile";
import { ProposalSchema, type Proposal } from "@/core/schema";
import { SAMPLES } from "@/core/samples";
import { chatToThread, parseChat, type Chat } from "@/core/whatsapp";
import { BreakItPane } from "./BreakItPane";
import { ChatImport } from "./ChatImport";
import { BriefPane } from "./BriefPane";
import { ChecklistPane, QuestionsPane } from "./ListPanes";
import { RequestPane } from "./RequestPane";
import { ChangesPane, ConflictsPane, RepliesPane } from "./ThreadPanes";
import { Button, Chip, useCopy, ScriptNote } from "./ui";

type Mode = "smart" | "rules";
type Smart =
  | { status: "idle" }
  | { status: "running" }
  | { status: "done"; model: string; proposed: number; kept: number; dropped: number; masked: number; ms: number }
  | { status: "fallback"; reason: string };

type Tab = "brief" | "checklist" | "questions" | "replies" | "conflicts" | "changes" | "check";
type Section = keyof Doc;

/** One line under the tab row, so a stranger knows what each tab is for. */
const TAB_HINT: Record<Tab, string> = {
  brief: "What the client said, sorted into Confirmed, Unclear and Missing. Edit any line.",
  checklist: "The same points as a list to tick before you quote.",
  questions: "What to ask the client next, most important first.",
  replies: "Paste the client's answers. They fill the brief, and vague ones stay Unclear.",
  conflicts: "Places where the client says two different things.",
  changes: "Check a later message against the brief you agreed.",
  check: "Try to make the checks accept made-up lines, and see them refuse.",
};

const STORE_KEY = "briefready:v2";
type Saved = {
  v: 2;
  text: string;
  replies: Reply[];
  frozen: Frozen | null;
  changeMsg: string;
  edits: Record<string, string>;
  removed: string[];
  added: Record<string, DocLine[]>;
  checked: string[];
};

const REASONS: Record<string, string> = {
  "not-configured": "No AI key is set on this deployment.",
  "llm-failed": "The AI service did not answer.",
  network: "The server could not be reached.",
  limit: "Too many AI requests this hour.",
};

export function Workbench() {
  const [text, setText] = useState(SAMPLES[0]!.text);
  const [editing, setEditing] = useState(false);
  const [extras, setExtras] = useState<Proposal[]>([]);
  const [smart, setSmart] = useState<Smart>({ status: "idle" });
  const [llmReady, setLlmReady] = useState<boolean | null>(null);
  const [mode, setMode] = useState<Mode>("rules");
  const [tab, setTab] = useState<Tab>("brief");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Record<string, DocLine[]>>({});
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [replies, setReplies] = useState<Reply[]>([]);
  const [frozen, setFrozen] = useState<Frozen | null>(null);
  const [changeMsg, setChangeMsg] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [saveNote, setSaveNote] = useState<"saved" | "off" | "cleared">("saved");
  const [confirmClear, setConfirmClear] = useState(false);
  const { copy, note } = useCopy();
  const briefRef = useRef<HTMLElement>(null);

  // Load what this browser saved last time. Nothing is ever sent to a server.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<Saved>;
        if (d.v === 2 && typeof d.text === "string") {
          setText(d.text);
          setReplies(Array.isArray(d.replies) ? d.replies.filter((r) => typeof r?.text === "string" && Array.isArray(r.asked)).slice(0, 10) : []);
          setFrozen(d.frozen && Array.isArray(d.frozen.docs) ? d.frozen : null);
          setChangeMsg(typeof d.changeMsg === "string" ? d.changeMsg : "");
          setEdits(d.edits && typeof d.edits === "object" ? d.edits : {});
          setRemoved(new Set(Array.isArray(d.removed) ? d.removed : []));
          setAdded(d.added && typeof d.added === "object" ? d.added : {});
          setChecked(new Set(Array.isArray(d.checked) ? d.checked : []));
        }
      }
    } catch {
      setSaveNote("off");
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      try {
        const data: Saved = { v: 2, text, replies, frozen, changeMsg, edits, removed: [...removed], added, checked: [...checked] };
        window.localStorage.setItem(STORE_KEY, JSON.stringify(data));
        setSaveNote("saved");
      } catch {
        setSaveNote("off");
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [hydrated, text, replies, frozen, changeMsg, edits, removed, added, checked]);

  const clearAll = () => {
    try {
      window.localStorage.removeItem(STORE_KEY);
    } catch {
      /* storage may be blocked; the state below is cleared anyway */
    }
    setText(SAMPLES[0]!.text);
    setReplies([]);
    setFrozen(null);
    setChangeMsg("");
    setEdits({});
    setRemoved(new Set());
    setAdded({});
    setChecked(new Set());
    setExtras([]);
    setSmart({ status: "idle" });
    setConfirmClear(false);
    setSaveNote("cleared");
  };

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((h: { llm?: { configured?: boolean } }) => {
        const ok = Boolean(h.llm?.configured);
        setLlmReady(ok);
        if (ok) setMode("smart");
      })
      .catch(() => setLlmReady(false));
  }, []);

  // A pasted WhatsApp export is held in memory only, never shown or saved raw, until the person picks the client.
  // Lines that start like chat time stamps, in a layout parseChat does not read.
  const chatLike = useMemo(() => (text.match(/^\W{0,3}\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+\d{1,2}[:.]\d{2}/gm)?.length ?? 0) >= 2 && !parseChat(text), [text]);
  const [imported, setImported] = useState<{ client: string; replies: number; dropped: number } | null>(null);
  const [chat, setChat] = useState<{ chat: Chat; raw: string; dropped?: number } | null>(null);
  const changeText = useCallback((t: string) => {
    const c = t.length > text.length + 40 ? parseChat(t) : null;
    if (c) return setChat({ chat: c, raw: t });
    setText(t);
    setExtras([]);
    setSmart({ status: "idle" });
  }, [text]);

  // A different request starts a different thread: replies and the frozen brief belong to the old one.
  const replaceRequest = useCallback((t: string) => {
    const c = parseChat(t);
    if (c) return setChat({ chat: c, raw: t });
    setChat(null);
    setImported(null);
    setText(t);
    setExtras([]);
    setSmart({ status: "idle" });
    setReplies([]);
    setFrozen(null);
    setChangeMsg("");
    setEdits({});
    setRemoved(new Set());
    setAdded({});
    setChecked(new Set());
  }, []);

  // The guide: load made-up data that shows one improvement, open its tab, and bring the brief into view.
  const showDemo = (kind: keyof typeof DEMOS) => {
    replaceRequest(DEMOS[kind].request);
    setEditing(false);
    if (kind === "replies") {
      const asked = toDoc(analyzeThread({ request: DEMOS.replies.request, replies: [] }).brief).questions.map((q) => q.decision ?? null);
      setReplies([{ text: DEMOS.replies.reply, asked }]);
    }
    if (kind === "changes") {
      setFrozen(freezeAgreed(analyzeThread({ request: DEMOS.changes.request, replies: [] })));
      setChangeMsg(DEMOS.changes.message);
    }
    setTab(kind);
    setScrollTick((n) => n + 1);
  };

  // Scroll after React has laid out the new request, or the brief moves while the page scrolls.
  const [scrollTick, setScrollTick] = useState(0);
  useEffect(() => {
    if (!scrollTick) return;
    const t = window.setTimeout(() => briefRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);
    return () => window.clearTimeout(t);
  }, [scrollTick]);

  // On a phone the tab row scrolls sideways: keep the open tab in view.
  useEffect(() => {
    if (!hydrated) return; // not on first load: a tap that has just swiped the row would lose its tab
    const el = document.getElementById(`tab-${tab}`);
    const row = el?.parentElement;
    if (el && row) row.scrollLeft = Math.max(0, el.offsetLeft - row.offsetLeft - 12); // sideways only, never moves the page
  }, [tab]);

  const deferred = useDeferredValue(text);
  const analysis = useMemo(() => analyzeThread({ request: deferred, replies }, extras), [deferred, replies, extras]);
  const requestLines = useMemo(() => analysis.brief.lines.filter((l) => l.doc === 0), [analysis]);

  const doc = useMemo<Doc>(() => {
    const base = toDoc(analysis.brief);
    const out = {} as Doc;
    for (const key of Object.keys(base) as Section[]) {
      const kept = base[key].filter((l) => !removed.has(l.id)).map((l) => ({ ...l, text: edits[l.id] ?? l.text }));
      out[key] = [...kept, ...(added[key] ?? []).filter((l) => !removed.has(l.id)).map((l) => ({ ...l, text: edits[l.id] ?? l.text }))];
    }
    return out;
  }, [analysis, edits, removed, added]);

  const askedNow = useMemo<(DecisionId | null)[]>(() => doc.questions.map((q) => q.decision ?? null), [doc]);
  const onMap = (idx: number, key: string, to: DecisionId | "skip" | "auto") =>
    setReplies((rs) =>
      rs.map((r, i) => {
        if (i !== idx) return r;
        const { [key]: _old, ...rest } = r.overrides ?? {};
        return { ...r, overrides: to === "auto" ? rest : { ...rest, [key]: to } };
      }),
    );

  const onEdit = (_s: Section, id: string, t: string) => setEdits((e) => ({ ...e, [id]: t }));
  const onReset = (_s: Section, id: string) =>
    setEdits((e) => {
      const { [id]: _drop, ...rest } = e;
      return rest;
    });
  const onRemove = (_s: Section, id: string) => setRemoved((r) => new Set(r).add(id));
  const onAdd = (s: Section) =>
    setAdded((a) => {
      const n = (a[s]?.length ?? 0) + 1;
      const line: DocLine = { id: `add-${s}-${n}`, label: s === "questions" ? "Your question" : "Your note", text: "", original: "", added: true };
      return { ...a, [s]: [...(a[s] ?? []), line] };
    });

  async function runSmart() {
    setSmart({ status: "running" });
    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      if (res.status === 429) return setSmart({ status: "fallback", reason: "limit" });
      const data = (await res.json()) as { mode?: string; reason?: string; proposals?: unknown[]; meta?: { model: string; masked: number; ms: number }; digest?: { proposed: number; confirmed: number; unclear: number; dropped: number } };
      if (data.mode !== "smart") return setSmart({ status: "fallback", reason: data.reason ?? "llm-failed" });
      const proposals = (data.proposals ?? []).flatMap((p) => {
        const r = ProposalSchema.safeParse(p);
        return r.success ? [{ ...r.data, source: "llm" as const }] : [];
      });
      setExtras(proposals);
      const a = analyze(text, proposals);
      const mine = a.verdicts.filter((v) => v.proposal.source === "llm");
      setSmart({
        status: "done",
        model: data.meta?.model ?? "model",
        proposed: mine.length,
        kept: mine.filter((v) => v.outcome !== "dropped").length,
        dropped: mine.filter((v) => v.outcome === "dropped").length,
        masked: data.meta?.masked ?? 0,
        ms: data.meta?.ms ?? 0,
      });
    } catch {
      setSmart({ status: "fallback", reason: "network" });
    }
  }

  const c = analysis.brief.counts;
  const tabs: { id: Tab; label: string }[] = [
    { id: "brief", label: "Brief" },
    { id: "checklist", label: "Checklist" },
    { id: "questions", label: "Questions" },
    { id: "replies", label: `Replies${replies.length ? ` (${replies.length})` : ""}` },
    { id: "conflicts", label: `Conflicts${analysis.conflicts.length ? ` (${analysis.conflicts.length})` : ""}` },
    { id: "changes", label: "Changes" },
    { id: "check", label: "Check the checks" },
  ];
  const canSmart = mode === "smart" && llmReady === true && text.trim().length >= 10;

  return (
    <div className="mx-auto max-w-[1320px] px-4 pb-16 pt-5 sm:px-6">
      <header className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden>
            <rect x="1.5" y="1.5" width="23" height="23" rx="6" fill="#16213a" />
            <path d="M7.5 13.5l3.6 3.6 7.4-8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="text-[17px] font-semibold tracking-tight">BriefReady</span>
        </div>
        <nav className="flex items-center gap-3 text-sm">
          {llmReady && (
            <fieldset className="flex rounded-md border border-line bg-paper p-0.5" aria-label="Analysis mode">
              <legend className="sr-only">Analysis mode</legend>
              <button
                type="button"
                onClick={() => setMode("smart")}
                aria-pressed={mode === "smart"}
                title="Rules plus an AI model, every line still checked in code"
                className={`rounded px-2.5 py-1 text-[13px] ${mode === "smart" ? "bg-ink text-white" : "text-mute"}`}
              >
                Smart
              </button>
              <button
                type="button"
                onClick={() => setMode("rules")}
                aria-pressed={mode === "rules"}
                className={`rounded px-2.5 py-1 text-[13px] ${mode === "rules" ? "bg-ink text-white" : "text-mute"}`}
              >
                Rules only
              </button>
            </fieldset>
          )}
          <span className="hidden items-center gap-2 text-[12px] text-mute sm:flex" role="status" data-testid="save-note">
            {saveNote === "off" ? "Saving is off in this browser" : saveNote === "cleared" ? "Saved data cleared" : "Saved in this browser only"}
          </span>
          {confirmClear ? (
            <span className="flex items-center gap-1">
              <Button variant="primary" className="min-h-8 px-2.5" onClick={clearAll}>
                Yes, clear it
              </Button>
              <Button variant="ghost" className="min-h-8 px-2.5" onClick={() => setConfirmClear(false)}>
                Keep
              </Button>
            </span>
          ) : (
            <Button variant="ghost" className="min-h-8 px-2.5" onClick={() => setConfirmClear(true)}>
              Clear saved data
            </Button>
          )}
          <Link href="/assurance" className="tap font-medium text-accent underline-offset-4 hover:underline">
            Assurance
          </Link>
        </nav>
      </header>

      <div className="no-print mt-5 max-w-[68ch]">
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[34px]">A vague request goes in. A brief you can check comes out.</h1>
        <p className="mt-2 text-mute">
          Every line in the brief is the client's own words, quoted. Whatever is vague stays marked as unclear, and whatever was never said becomes a question. {mode === "rules" ? "It all runs in your browser." : "Smart mode adds an AI model, but code still checks every line."}
        </p>
      </div>

      <section aria-labelledby="guide-title" className="no-print mt-4 rounded-lg border border-line bg-paper px-3 py-2.5">
        <h2 id="guide-title" className="text-[13px] font-semibold">
          See the three new things, with ready examples
        </h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {(
            [
              ["replies", "1. Client reply", "An answer fills the brief"],
              ["conflicts", "2. Contradictions", "Two dates, two budgets"],
              ["changes", "3. Change check", "A later message adds work"],
            ] as const
          ).map(([k, t, d]) => (
            <button
              key={k}
              type="button"
              onClick={() => showDemo(k)}
              className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-line px-3 py-1.5 text-left text-[13px] hover:bg-wash"
            >
              <span>
                <span className="font-semibold">{t}</span>
                <span className="block text-mute">{d}</span>
              </span>
              <span aria-hidden className="text-mute">
                →
              </span>
            </button>
          ))}
        </div>
      </section>

      <ol className="no-print mt-4 hidden gap-px overflow-hidden rounded-lg border border-line bg-line text-[13px] sm:grid sm:grid-cols-4" aria-label="How a line gets into the brief">
        {[
          ["Paste", llmReady ? "Emails and phone numbers are hidden before any AI model sees them." : "The client's message stays in your browser."],
          ["Propose", llmReady ? "Rules find lines. In Smart mode an AI model proposes more." : "Rules pick out the lines that matter."],
          ["Check", "Four checks in code decide what stays."],
          ["Brief", "Confirmed, Unclear, Missing, a checklist and questions. Edit it, copy it."],
        ].map(([t, d]) => (
          <li key={t} className="bg-paper px-3 py-2.5">
            <span className="font-semibold">{t}</span>
            <span className="mt-0.5 block text-mute">{d}</span>
          </li>
        ))}
      </ol>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="no-print space-y-3 lg:sticky lg:top-4">
          {chat && (
            <ChatImport
              chat={chat.chat}
              onCancel={() => {
                const raw = chat.raw;
                setChat(null);
                setText(raw);
              }}
              onPick={(client) => {
                const t = chatToThread(chat.chat, client);
                replaceRequest(t.request);
                setReplies(t.replies);
                setEditing(false);
                setImported({ client, replies: t.replies.length, dropped: t.dropped });
              }}
            />
          )}
          {imported && !chat && (
            <p className="rounded-md bg-accent/5 px-3 py-2 text-[13px]" role="status" data-testid="chat-imported">
              Read from the chat: {imported.client}&apos;s first messages as the request{imported.replies ? `, and ${imported.replies} later ${imported.replies === 1 ? "message" : "messages"} as replies (Replies tab)` : ""}.
              {imported.dropped ? ` ${imported.dropped} later ${imported.dropped === 1 ? "message was" : "messages were"} left out: the limit is 10 replies.` : ""}
            </p>
          )}
          {!chat && !imported && chatLike && (
            <p className="rounded-md bg-warn-wash px-3 py-2 text-[13px]" role="status" data-testid="chat-unrecognised">
              This looks like a chat, but its format was not recognised, so it is read as one request, every sender included. Copy only the client&apos;s messages if you can.
            </p>
          )}
          <RequestPane text={text} onText={changeText} onReplace={replaceRequest} lines={requestLines} activeId={activeId} onActive={setActiveId} editing={editing} onEditing={setEditing} />
          <ScriptNote text={text} />
          <div className="flex flex-wrap items-center gap-3">
            {mode === "smart" ? (
              <Button variant="primary" disabled={!canSmart || smart.status === "running"} onClick={runSmart}>
                {smart.status === "running" ? "Asking the model…" : "Analyse with AI and rules"}
              </Button>
            ) : (
              <span className="text-[13px] text-mute">Updates as you type. Nothing leaves your browser.</span>
            )}
            <SmartStatus smart={smart} />
          </div>
        </div>

        <section ref={briefRef} aria-label="Draft brief" className="min-w-0 scroll-mt-3 rounded-xl border border-line bg-paper shadow-[0_1px_0_rgba(22,33,58,.04)]">
          <header className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
            <h2 className="text-[15px] font-semibold">Draft brief</h2>
            <span className="flex flex-wrap gap-1.5" data-testid="counts">
              <Chip tone="ok">{c.confirmed} confirmed</Chip>
              <Chip tone="warn">{c.unclear} unclear</Chip>
              <Chip tone="bad">{c.missing} missing</Chip>
              <Chip>{c.questions} questions</Chip>
            </span>
          </header>
          <div
            role="tablist"
            aria-label="Brief sections"
            className="no-print flex gap-1 overflow-x-auto border-b border-line px-3 pt-2"
            onKeyDown={(e) => {
              const i = tabs.findIndex((t) => t.id === tab);
              const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
              if (next === undefined) return;
              e.preventDefault();
              const t = tabs[(next + tabs.length) % tabs.length]!;
              setTab(t.id);
              document.getElementById(`tab-${t.id}`)?.focus();
            }}
          >
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="panel"
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === t.id ? "border-ink font-semibold" : "border-transparent text-mute hover:text-ink"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <p className="no-print border-b border-line px-4 py-2 text-[13px] text-mute" data-testid="tab-hint">
            {TAB_HINT[tab]}
          </p>
          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="p-4">
            {deferred.trim() === "" && tab !== "check" ? (
              <p className="rounded-md border border-dashed border-line px-4 py-6 text-center text-[14px] text-mute">Paste a client request to see its brief.</p>
            ) : (
              <>
            {tab === "brief" && (
              <div className="space-y-4">
                {analysis.conflicts.length > 0 && (
                  <button type="button" onClick={() => setTab("conflicts")} className="w-full rounded-md border border-[#d98d00] bg-warn-wash px-3 py-2 text-left text-[13px] text-warn" data-testid="conflict-banner">
                    The client contradicts themselves in {analysis.conflicts.length} place{analysis.conflicts.length > 1 ? "s" : ""}. Those lines are not Confirmed. See Conflicts.
                  </button>
                )}
                <BriefPane doc={doc} activeId={activeId} onActive={setActiveId} onEdit={onEdit} onReset={onReset} onRemove={onRemove} onAdd={onAdd} />
                <div className="no-print flex flex-wrap gap-2 border-t border-line pt-3">
                  <Button variant="primary" onClick={() => copy(docToMarkdown(doc, text, replies.map((r) => r.text), analysis.conflicts), "the brief")}>
                    Copy brief
                  </Button>
                  <Button
                    onClick={() => {
                      const blob = new Blob([docToMarkdown(doc, text, replies.map((r) => r.text), analysis.conflicts)], { type: "text/markdown" });
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(blob);
                      a.download = "draft-brief.md";
                      a.click();
                      URL.revokeObjectURL(a.href);
                    }}
                  >
                    Download .md
                  </Button>
                  <Button onClick={() => window.print()}>Print or save as PDF</Button>
                </div>
              </div>
            )}
            {tab === "checklist" && (
              <ChecklistPane
                doc={doc}
                onEdit={onEdit}
                onReset={onReset}
                onRemove={onRemove}
                onAdd={onAdd}
                onCopy={copy}
                checked={checked}
                onCheck={(id) =>
                  setChecked((s) => {
                    const n = new Set(s);
                    if (!n.delete(id)) n.add(id);
                    return n;
                  })
                }
              />
            )}
            {tab === "questions" && <QuestionsPane doc={doc} onEdit={onEdit} onReset={onReset} onRemove={onRemove} onAdd={onAdd} onCopy={copy} />}
            {tab === "replies" && <RepliesPane analysis={analysis} replies={replies} askedNow={askedNow} onAdd={(r) => setReplies((rs) => [...rs, r])} onRemove={(i) => setReplies((rs) => rs.filter((_, k) => k !== i))} onMap={onMap} />}
            {tab === "conflicts" && <ConflictsPane conflicts={analysis.conflicts} onCopy={copy} />}
            {tab === "changes" && <ChangesPane analysis={analysis} frozen={frozen} onFreeze={setFrozen} message={changeMsg} onMessage={setChangeMsg} onCopy={copy} />}
              </>
            )}
            {tab === "check" && <BreakItPane text={text} />}
          </div>
        </section>
      </div>

      <footer className="no-print mt-10 border-t border-line pt-4 text-[13px] text-mute">
        Got a real client request?{" "}
        <Link href="/test-it" className="font-medium text-accent underline-offset-4 hover:underline">
          Test the app on it
        </Link>{" "}
        and send us your ratings. Takes about 3 minutes.
      </footer>

      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 flex justify-center">
        {note && <div className="drop-in pointer-events-auto rounded-md bg-ink px-4 py-2 text-sm text-white shadow-lg">{note}</div>}
      </div>
    </div>
  );
}

function SmartStatus({ smart }: { smart: Smart }) {
  if (smart.status === "done")
    return (
      <p className="text-[13px] text-mute" role="status">
        {smart.model} proposed {smart.proposed} lines. {smart.kept} passed the checks, {smart.dropped} were dropped.
        {smart.masked > 0 ? ` ${smart.masked} email or phone number was hidden from it.` : ""}
      </p>
    );
  if (smart.status === "fallback")
    return (
      <p className="text-[13px] text-warn" role="status">
        {REASONS[smart.reason] ?? "The AI step was not available."} Showing the rules-only result instead.
      </p>
    );
  return null;
}
