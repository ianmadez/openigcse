"use client";

import { ErrorLine } from "@/components/ui/ErrorLine";
import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { addPagesAction, createBookAction, markImagesAction, matchBookAction } from "@/app/(parent)/parent/(gated)/library/actions";
import { ActionButton } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { createClient } from "@/lib/supabase/client";

type Stage = "idle" | "reading" | "ocr" | "matching" | "images" | "done" | "failed";

const STAGE_LABEL: Record<Stage, string> = {
  idle: "",
  reading: "Reading pages",
  ocr: "Reading scanned pages (OCR)",
  matching: "Matching pages to lessons",
  images: "Saving page pictures",
  done: "Done",
  failed: "Stopped",
};

const CATEGORIES = [
  ["textbooks", "Textbook"],
  ["workbooks", "Workbook"],
  ["notes", "Revision notes"],
  ["guides", "Exam guide or example answers"],
  ["papers", "Past papers"],
  ["other", "Other"],
] as const;

async function sha256(buffer: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Adds a book from the parent's browser. The PDF never leaves the device: its text is read here (scanned pages are
 * OCR'd here), the text goes to Postgres, Postgres matches it to the subject's lessons, and only matched pages are
 * saved as pictures. Existing lessons and choices are untouched.
 */
export function BookUploader({ subjects }: { subjects: Array<{ code: string; name: string }> }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState(subjects[0]?.code ?? "");
  const [category, setCategory] = useState<(typeof CATEGORIES)[number][0]>("textbooks");
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [message, setMessage] = useState<string | null>(null);

  const busy = !["idle", "done", "failed"].includes(stage);

  const fail = (error: string) => {
    setStage("failed");
    setMessage(error);
  };

  const run = async () => {
    if (!file || !title.trim() || !subject) return;
    setMessage(null);
    setStage("reading");
    const buffer = await file.arrayBuffer();
    const hash = await sha256(buffer);

    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const pdf = await pdfjs.getDocument({ data: buffer.slice(0) }).promise;

    const created = await createBookAction({ sha256: hash, title: title.trim(), subjectCode: subject, category, pageCount: pdf.numPages });
    if (!created.ok) return fail(created.error);

    // Chapter titles from the PDF's bookmarks, so pages carry a heading for matching.
    const headingAt = new Map<number, string>();
    try {
      const outline = (await pdf.getOutline()) ?? [];
      for (const item of outline) {
        const dest = typeof item.dest === "string" ? await pdf.getDestination(item.dest) : item.dest;
        if (dest?.[0]) headingAt.set((await pdf.getPageIndex(dest[0])) + 1, item.title);
      }
    } catch {
      // No bookmarks is fine.
    }

    let ocr: { recognize: (image: HTMLCanvasElement) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> } | null = null;
    let heading: string | null = null;
    let batch: Array<{ page: number; heading: string | null; body: string }> = [];
    setProgress({ done: 0, total: pdf.numPages });

    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      heading = headingAt.get(n) ?? heading;
      const content = await page.getTextContent();
      let text = content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "")).join("").trim();

      if (text.length < 40) {
        setStage("ocr");
        if (!ocr) {
          const { createWorker } = await import("tesseract.js");
          ocr = await createWorker("eng");
        }
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
        text = (await ocr.recognize(canvas)).data.text.trim();
      } else if (stage !== "reading") {
        setStage("reading");
      }

      if (text.length >= 40) batch.push({ page: n, heading, body: text.slice(0, 20000) });
      if (batch.length === 20 || n === pdf.numPages) {
        if (batch.length) {
          const saved = await addPagesAction({ bookId: created.id, pages: batch });
          if (!saved.ok) {
            await ocr?.terminate();
            return fail(saved.error);
          }
        }
        batch = [];
      }
      setProgress({ done: n, total: pdf.numPages });
    }
    await ocr?.terminate();

    setStage("matching");
    const matched = await matchBookAction({ bookId: created.id, sha256: hash });
    if (!matched.ok) return fail(matched.error);

    // Pictures only for pages that teach a lesson: keeps storage small.
    setStage("images");
    setProgress({ done: 0, total: matched.pages.length });
    const storage = createClient().storage.from("library");
    for (const [i, n] of matched.pages.entries()) {
      const page = await pdf.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 900 / base.width });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.6));
      if (blob) await storage.upload(`${created.householdId}/${hash.slice(0, 16)}/${n}.webp`, blob, { contentType: "image/webp", upsert: true });
      setProgress({ done: i + 1, total: matched.pages.length });
    }
    await markImagesAction({ sha256: hash });

    setStage("done");
    setMessage(`Added to ${matched.passages} lesson passages. It shows as "Also in your library" until you pin it.`);
    router.refresh();
  };

  return (
    <div className="surface p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="label">PDF</span>
          <input
            type="file"
            accept="application/pdf"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f && !title) setTitle(f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "));
            }}
            className="mt-1 block w-full text-caption text-secondary file:mr-3 file:rounded-panel file:border file:border-subtle file:bg-sunken file:px-3 file:py-1.5 file:text-primary"
          />
        </label>
        <label className="sm:col-span-2">
          <span className="label">Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} className="field mt-1 w-full" />
        </label>
        <label>
          <span className="label">Subject</span>
          <Select value={subject} onChange={(e) => setSubject(e.target.value)} disabled={busy} className="mt-1 w-full">
            {subjects.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} {s.name}
              </option>
            ))}
          </Select>
        </label>
        <label>
          <span className="label">Kind</span>
          <Select value={category} onChange={(e) => setCategory(e.target.value as typeof category)} disabled={busy} className="mt-1 w-full">
            {CATEGORIES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <ActionButton
        type="button"
        onClick={run}
        pending={busy}
        pendingLabel={STAGE_LABEL[stage]}
        disabled={!file || !title.trim()}
        icon={<Upload aria-hidden="true" className="size-4" strokeWidth={2} />}
        className="mt-4"
      >
        Add to library
      </ActionButton>

      {busy && progress.total > 0 && (
        <div className="mt-3" role="status">
          <p className="text-caption text-secondary tabular">
            {STAGE_LABEL[stage]}: {progress.done} of {progress.total}
          </p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          </div>
          <p className="mt-1 text-caption text-muted">Keep this tab open. Scanned books take longer because each page is read as a picture.</p>
        </div>
      )}
      {message && (
        <p role={stage === "failed" ? "alert" : "status"} className={stage === "failed" ? "mt-3 text-caption text-danger-text" : "mt-3 text-caption text-success-text"}>
          {stage === "failed" ? <ErrorLine prefix="Not added: " message={message} /> : message}
        </p>
      )}
    </div>
  );
}
