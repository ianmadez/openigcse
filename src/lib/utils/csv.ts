/**
 * A small RFC 4180 CSV reader and writer: quoted fields, doubled quotes, commas and line breaks
 * inside quotes, CRLF, a leading byte-order mark, and semicolon or tab files from spreadsheets set
 * to other locales. Pure, no dependencies.
 */

export function parseCsv(text: string): string[][] {
  // A reply pasted from an AI assistant often arrives inside a ``` code fence; drop the fence lines.
  const source = text.replace(/^﻿/, "").replace(/^\s*```[^\n]*$/gm, "");
  const delimiter = detectDelimiter(source);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!;

    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"' && field === "") {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ""));
}

function detectDelimiter(text: string) {
  const header = text.slice(0, text.search(/\r?\n/) === -1 ? text.length : text.search(/\r?\n/));
  const counts = [",", ";", "\t"].map((delimiter) => [delimiter, header.split(delimiter).length] as const);
  return counts.sort((a, b) => b[1] - a[1])[0]![0];
}

/** Header names normalised: "Option A" and "option_a" both read as "option_a". */
export function headerKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * An assistant's reply rarely is only the file: there is a sentence before it and often one after.
 * Keeps what runs from the header line to the end of its code block. A fence inside a quoted value
 * (a program in an answer) is part of the file, so only one outside quotes ends it.
 */
function fromHeader(text: string, required: string[]) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => {
    const keys = line.split(",").map(headerKey);
    return required.every((key) => keys.includes(key));
  });
  if (start < 0) return { text, skipped: 0 };

  let quoted = false;
  let end = start;
  for (; end < lines.length; end += 1) {
    if (!quoted && /^\s*```/.test(lines[end]!)) break;
    if ((lines[end]!.split('"').length - 1) % 2 === 1) quoted = !quoted;
  }
  return { text: lines.slice(start, end).join("\n"), skipped: start };
}

/**
 * Rows as records keyed by normalised header, each with its line number for error messages. With
 * `required` headers, anything around the file (chat, a code fence) is ignored.
 */
export function csvRecords(text: string, required: string[] = []): Array<{ line: number; values: Record<string, string>; cells: string[] }> {
  const file = required.length ? fromHeader(text, required) : { text, skipped: 0 };
  const rows = parseCsv(file.text);
  const [header, ...body] = rows;
  if (!header) return [];
  const keys = header.map(headerKey);
  return body.map((cells, index) => ({
    line: file.skipped + index + 2,
    cells: cells.map((cell) => cell.trim()),
    values: Object.fromEntries(keys.map((key, position) => [key, (cells[position] ?? "").trim()])),
  }));
}

function escape(value: string) {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCsv(rows: string[][]) {
  return rows.map((row) => row.map(escape).join(",")).join("\r\n") + "\r\n";
}
