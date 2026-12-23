"use client";

import { CheckCircle2, Loader2, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { saveProblemReportAction } from "@/app/report-actions";
import { Select } from "@/components/ui/Select";
import { WriteError } from "@/components/ui/WriteError";
import { Callout, Panel } from "@/components/ui/primitives";
import { forgetError, readKeptError, reportFrom } from "@/lib/utils/errors";

const ENDPOINT = "https://formspree.io/f/mjyreoko";
const DRAFT_KEY = "openigcse:report-draft";
const MAX = 4000;

const CATEGORIES = [
  "Something is broken",
  "Wrong or missing content",
  "Looks wrong on my screen",
  "Too slow",
  "Idea or suggestion",
  "Other",
] as const;

type Draft = { category: string; summary: string; details: string; email: string };
const EMPTY: Draft = { category: CATEGORIES[0], summary: "", details: "", email: "" };

function readDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Draft>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** Sends a problem report to Formspree with the page it came from and the device it happened on. */
export function ReportProblemForm({ variant, from }: { variant: "student" | "parent"; from?: string }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [restored, setRestored] = useState(false);
  const [filled, setFilled] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  // The sent report, kept until the list has it, so a failed save can be tried again as it was.
  const [unlisted, setUnlisted] = useState<Parameters<typeof saveProblemReportAction>[0] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [listing, setListing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const saved = readDraft();
    // Arrived from an error's report link: it is already written, under anything typed before.
    const kept = new URLSearchParams(window.location.search).has("error") ? readKeptError() : null;
    if (kept && !saved.details.includes(kept.message)) {
      const report = reportFrom(kept, MAX);
      saved.category = CATEGORIES[0];
      saved.summary = report.summary;
      saved.details = (saved.details ? `${saved.details}\n\n${report.details}` : report.details).slice(0, MAX);
      setFilled(true);
    } else if (saved.summary || saved.details) setRestored(true);
    setDraft(saved);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* drafts are a convenience only */
    }
  }, [draft]);

  const set = (key: keyof Draft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  async function addToList(report: Parameters<typeof saveProblemReportAction>[0]) {
    setListing(true);
    setListError(null);
    const result = await saveProblemReportAction(report).catch(() => ({ ok: false as const, error: "The server could not be reached." }));
    setUnlisted(result.ok ? null : report);
    if (!result.ok) setListError(`The report was sent, but it is not in Open issues yet. ${result.error}`);
    setListing(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setError(null);

    const data = new FormData(event.currentTarget);
    data.set("_subject", `[OpenIGCSE] ${draft.category}: ${draft.summary}`);
    data.set("role", variant);
    data.set("page", from || "(not given)");
    data.set("browser", navigator.userAgent);
    data.set("screen", `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}x`);
    data.set("theme", document.documentElement.dataset.theme ?? "system");
    data.set("online", String(navigator.onLine));
    data.set("reported_at", new Date().toISOString());
    if (draft.email) data.set("_replyto", draft.email);

    try {
      const response = await fetch(ENDPOINT, { method: "POST", body: data, headers: { Accept: "application/json" } });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { errors?: Array<{ message: string }> } | null;
        throw new Error(body?.errors?.map((e) => e.message).join(", ") || `The form service answered ${response.status}.`);
      }
      await addToList({ id: crypto.randomUUID(), category: draft.category, summary: draft.summary, details: draft.details, page: from?.slice(0, 300) ?? null });
      setState("sent");
      setFilled(false);
      forgetError();
      setDraft({ ...EMPTY, email: draft.email });
      setRestored(false);
    } catch (err) {
      setState("idle");
      setError(
        navigator.onLine
          ? err instanceof Error ? err.message : "The report did not send."
          : "You are offline. Your report is saved here; send it when you are back online.",
      );
    }
  }

  if (state === "sent") {
    return (
      <Panel>
        <div className="flex flex-col items-start gap-3">
          <CheckCircle2 aria-hidden="true" className="size-6 text-accent-text" strokeWidth={2} />
          <p className="text-[0.9375rem] font-medium text-primary">Thanks, your report was sent.</p>
          <p className="text-secondary">
            {draft.email ? `If a reply is needed it will go to ${draft.email}.` : "No email was given, so no reply will follow."}
          </p>
          <WriteError error={listError} onRetry={() => unlisted && void addToList(unlisted)} pending={listing} />
          <div className="flex flex-wrap gap-2">
            {from && (
              <Link href={from} className="btn-primary">
                Back to where I was
              </Link>
            )}
            <button type="button" className="btn-secondary" onClick={() => setState("idle")}>
              Report something else
            </button>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <Panel>
      <form
        ref={formRef}
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) formRef.current?.requestSubmit();
        }}
        className="space-y-4"
      >
        {filled && (
          <Callout tone="info" title="The error is copied and filled in below">
            Add what you were doing if you like, then press Send report.
          </Callout>
        )}
        {restored && (
          <p className="text-caption text-muted">
            Your unsent draft was restored.{" "}
            <button
              type="button"
              className="font-medium text-accent-text underline"
              onClick={() => {
                setDraft({ ...EMPTY, email: draft.email });
                setRestored(false);
              }}
            >
              Clear it
            </button>
          </p>
        )}

        <label className="block">
          <span className="label">What kind of problem?</span>
          <Select
            name="category"
            value={draft.category}
            onChange={(e) => set("category")(e.target.value)}
            className="field mt-1.5"
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </label>

        <label className="block">
          <span className="label">In one line</span>
          <input
            name="summary"
            required
            maxLength={140}
            autoFocus
            value={draft.summary}
            onChange={(e) => set("summary")(e.target.value)}
            placeholder="The timer stopped when I switched tabs"
            className="field mt-1.5"
          />
        </label>

        <label className="block">
          <span className="label">What happened, and what did you expect?</span>
          <textarea
            name="message"
            required
            rows={6}
            maxLength={MAX}
            value={draft.details}
            onChange={(e) => set("details")(e.target.value)}
            placeholder={"1. I opened…\n2. I pressed…\n3. Then…"}
            className="field mt-1.5"
          />
          <span className="mt-1 block text-right text-caption text-muted tabular">
            {draft.details.length} / {MAX}
          </span>
        </label>

        <label className="block">
          <span className="label">Email for a reply (optional)</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            value={draft.email}
            onChange={(e) => set("email")(e.target.value)}
            className="field mt-1.5"
          />
        </label>

        {/* Honeypot: bots fill it, people never see it. */}
        <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

        <p className="text-caption text-muted">
          The page you came from{from ? ` (${from})` : ""}, your browser and screen size are attached automatically.
        </p>

        {error && (
          <div role="alert">
            <Callout tone="danger" title="The report did not send">
              {error}
            </Callout>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary" disabled={state === "sending"}>
            {state === "sending" ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" strokeWidth={2} />
            ) : (
              <Send aria-hidden="true" className="size-4" strokeWidth={2} />
            )}
            {state === "sending" ? "Sending…" : error ? "Try again" : "Send report"}
          </button>
          <span className="text-caption text-muted">Ctrl + Enter sends</span>
        </div>
      </form>
    </Panel>
  );
}
