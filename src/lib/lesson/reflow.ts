/**
 * Turns text extracted from a PDF page (hard line breaks every ~80 characters, page markers, stray headers) into
 * readable blocks: headings, paragraphs and list items. Pure, so it runs on the server and in tests.
 */

export type TextBlock = { type: "heading" | "paragraph" | "item"; text: string };

const ENDS_SENTENCE = /[.!?:;)\]"”]$/;
const BULLET = /^(?:[•●▪◦‣\-–—*]|\(?[a-z]\)|\(?[ivx]{1,4}\)|\d{1,2}[.)])\s+/i;

function isHeading(line: string, next: string | undefined) {
  if (line.length > 70 || line.length < 3) return false;
  if (ENDS_SENTENCE.test(line) || /[,]$/.test(line)) return false;
  if (!/^[A-Z0-9]/.test(line)) return false;
  // A heading is followed by body text, and is mostly capitalised words.
  const words = line.split(/\s+/);
  const capitalised = words.filter((w) => /^[A-Z0-9]/.test(w)).length;
  return Boolean(next) && (capitalised / words.length >= 0.6 || words.length <= 4);
}

import vocabList from "./vocab.json";

/** Words seen at least six times across the cleanly extracted (non-OCR) library books. */
const VOCAB = new Set<string>(vocabList as string[]);

/**
 * OCR of captions and diagrams produces lines like "Be reseler terse iis Aerieanra fore". A real line is mostly words
 * the library already uses; a noise line is mostly not, or is mostly symbols.
 */
export function isNoise(line: string) {
  if (/[=+×÷<>≤≥√π]/.test(line) && /\d|[a-z]/.test(line)) return false; // maths stays
  if (/[¥@§®©¢£€|~^`]/.test(line) && !/[.!?]$/.test(line)) return true; // OCR symbol junk
  const alnum = line.replace(/[^A-Za-z0-9]/g, "").length;
  if (line.length >= 3 && alnum / line.length < 0.5) return true;
  const words = line.toLowerCase().match(/[a-z]{3,}/g) ?? [];
  if (words.length === 0) return alnum < 3;
  const known = words.filter((w) => VOCAB.has(w)).length;
  return known / words.length < 0.6;
}

export function reflow(raw: string): TextBlock[] {
  const lines = raw
    .replace(/^\[p\d+\]$/gm, "")
    .split(/\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    // Drop running headers and footers: page numbers, copyright lines, URLs.
    .filter((l) => l && !/^\d{1,4}$/.test(l) && !/^(©|copyright\b|www\.|https?:)/i.test(l));

  const blocks: TextBlock[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const last = blocks[blocks.length - 1];

    if (BULLET.test(line)) {
      blocks.push({ type: "item", text: line.replace(BULLET, "") });
      continue;
    }
    // Numbered section titles ("1.2 Exponents", "Chapter 3 Cells") are always headings.
    if (/^((\d+\.)+\d*|chapter \d+|unit \d+|topic \d+)\s+[A-Z]/i.test(line) && line.length <= 80 && !ENDS_SENTENCE.test(line)) {
      blocks.push({ type: "heading", text: line });
      continue;
    }
    // Continue the previous paragraph or item when the break was only the PDF's line wrap.
    if (last && last.type !== "heading" && !ENDS_SENTENCE.test(last.text)) {
      last.text = last.text.endsWith("-") ? last.text.slice(0, -1) + line : `${last.text} ${line}`;
      continue;
    }
    if (isHeading(line, lines[i + 1])) {
      blocks.push({ type: "heading", text: line });
      continue;
    }
    blocks.push({ type: "paragraph", text: line });
  }
  return blocks.filter((b) => b.text.length > 1);
}
