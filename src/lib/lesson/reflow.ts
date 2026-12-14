/**
 * Turns text extracted from a PDF page (hard line breaks every ~80 characters, page markers, stray headers) into
 * readable blocks: headings, paragraphs and list items. Pure, so it runs on the server and in tests.
 */

export type TextBlock = { type: "heading" | "paragraph" | "item"; text: string };

const ENDS_SENTENCE = /[.!?:;"”]$/;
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

const SHORT = new Set(["a", "i", "an", "as", "at", "be", "by", "do", "go", "he", "if", "in", "is", "it", "me", "my", "no", "of", "on", "or", "so", "to", "up", "us", "we"]);
const known = (w: string) => VOCAB.has(w) || SHORT.has(w);

/** Letter swaps OCR commonly makes, tried on unknown words; a swap is kept only if it yields a known word. */
const SWAPS: Array<[RegExp, string]> = [
  // OCR draws "w" as two slashes and a quote: \\' or \'
  [/\\\\'|\\'|vv/g, "w"],
  [/rn/g, "m"],
  [/cl/g, "d"],
  [/1/g, "l"],
  [/0/g, "o"],
  [/5/g, "s"],
  [/l/g, "i"],
  [/ii/g, "u"],
  [/[~\-]+/g, "v"],
];

function repairWord(token: string): string {
  const core = token.match(/^([^A-Za-z0-9\\]*)(.*?)([^A-Za-z0-9]*)$/);
  if (!core) return token;
  const [, lead, word, tail] = core as unknown as [string, string, string, string];
  const lower = word.toLowerCase();
  if (word.length < 3 || known(lower) || /^\d+([.,]\d+)?$/.test(word)) return token;
  for (const [from, to] of SWAPS) {
    const fixed = lower.replace(from, to);
    if (fixed !== lower && known(fixed)) return lead + (/^[A-Z]/.test(word) ? fixed[0]!.toUpperCase() + fixed.slice(1) : fixed) + tail;
  }
  // Run-together words ("Therealcauseoftheeconomicproblem"): split into known words when the whole token splits.
  if (/^[a-z]{12,}$/i.test(word)) {
    const best: Array<string[] | null> = Array(lower.length + 1).fill(null);
    best[0] = [];
    for (let i = 1; i <= lower.length; i += 1) {
      for (let j = Math.max(0, i - 18); j < i; j += 1) {
        const piece = lower.slice(j, i);
        if (best[j] && known(piece) && (!best[i] || best[j]!.length + 1 < best[i]!.length)) best[i] = [...best[j]!, piece];
      }
    }
    const parts = best[lower.length];
    if (parts && parts.length > 1) {
      const joined = parts.join(" ");
      return lead + (/^[A-Z]/.test(word) ? joined[0]!.toUpperCase() + joined.slice(1) : joined) + tail;
    }
  }
  return token;
}

/** Repairs OCR word errors in a line, leaving maths and known words alone. */
export function repairLine(line: string) {
  if (/[=+×÷√]/.test(line)) return line;
  return line
    .replace(/^(\(D|\(\)|0|©|\*)\s+(?=[A-Z])/, "")
    .split(" ")
    .map(repairWord)
    .join(" ");
}

const BOILERPLATE = /(taken from cambridge|cambridge international exam|cambfklge|ucles|©|all rights reserved|photocopying)/i;

export function reflow(raw: string): TextBlock[] {
  const lines = raw
    .replace(/^\[p\d+\]$/gm, "")
    .split(/\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    // Drop running headers and footers: page numbers, copyright lines, URLs.
    .filter((l) => l && !/^\d{1,4}$/.test(l) && !/^(©|copyright\b|www\.|https?:)/i.test(l))
    // Short lines of OCR gibberish go; attribution boilerplate goes; the rest gets OCR word repair.
    // Attribution lines go; an attribution run into real text is cut off at its comma.
    .filter((l) => !/^(taken from|ucles|©|all rights reserved)/i.test(l))
    .map((l) => (BOILERPLATE.test(l) ? l.replace(/^.*?(cambridge international|cambfklge)[^,]*,\s*/i, "") : l))
    .filter((l) => l && !BOILERPLATE.test(l))
    .map(repairLine)
    .filter((l) => l.length > 40 || !isNoise(l));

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
  // A paragraph with bullets run into it ("... cost • demonstrate ...") becomes separate items.
  const split: TextBlock[] = [];
  for (const block of blocks) {
    const parts = block.text.split(/\s+[•●▪]\s+/);
    if (parts.length > 1) {
      if (parts[0]!.trim()) split.push({ type: block.type, text: parts[0]!.trim() });
      for (const part of parts.slice(1)) split.push({ type: "item", text: part.trim() });
    } else split.push(block);
  }
  return split.filter((b) => b.text.length > 1);
}
