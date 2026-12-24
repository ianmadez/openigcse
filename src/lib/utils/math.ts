/**
 * Question text carries maths as LaTeX between $ signs. People paste it in other ways too (\( \),
 * or no marks at all), and a $ is also just money. These put any text into the one form the screens
 * draw, so nobody is ever shown \frac{2}{3}.
 */

/** LaTeX commands that mean maths even when nothing marks them. A list, so C:\temp is left alone. */
const COMMANDS =
  "frac|dfrac|tfrac|sqrt|times|div|pm|mp|cdot|leqslant|geqslant|leq|geq|le|ge|neq|ne|approx|equiv|propto|sim|circ|degree|infty|angle|triangle|parallel|perp|cup|cap|in|notin|subseteq|subset|emptyset|varnothing|xi|mathbb|mathrm|text|overline|underline|vec|overrightarrow|binom|rightarrow|Rightarrow|rightleftharpoons|to|sum|int|log|ln|sin|cos|tan|left|right|dot|therefore|because|ldots|cdots|dots|quad|pi|theta|alpha|beta|gamma|Delta|delta|lambda|mu|sigma|omega|Omega|rho|phi";
const GROUP = String.raw`\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}`;
const ATOM = String.raw`(?:\\(?:${COMMANDS})(?![a-zA-Z])(?:\[[^\]]*\])?(?:${GROUP})*|\\[%,;!{}]|\d+(?:[.,]\d+)*|(?<![a-zA-Z])[a-zA-Z](?![a-zA-Z])|[-+=<>()|/^_]|${GROUP})`;
const RUN = new RegExp(`${ATOM}(?:[ \\t]*${ATOM})*`, "g");
const HAS_COMMAND = new RegExp(String.raw`\\(?:${COMMANDS})(?![a-zA-Z])`);
const HAS_POWER = /[\da-zA-Z)]\^(?:\{|-?\d|[a-zA-Z])/;

/** Wraps maths nobody marked: "5 + 3 \times 2" and "10^3", but not the words around them. */
function markBare(text: string) {
  if (!HAS_COMMAND.test(text) && !HAS_POWER.test(text)) return text;
  return text
    .split(/(`[^`]*`)/)
    .map((piece, index) =>
      index % 2 === 1
        ? piece
        : piece.replace(RUN, (run) => {
            if (!HAS_COMMAND.test(run) && !HAS_POWER.test(run)) return run;
            // "a \frac{1}{2} share": the leading a is a word, not a letter in the sum.
            const word = /^(?:[aAI][ \t]+(?=[\\\d]))?/.exec(run)![0];
            return `${word}$${run.slice(word.length)}$`;
          }),
    )
    .join("");
}

/** "$5 and $10" is money: words between the signs, or nothing that could end a sum. */
function isMoney(inside: string) {
  if (!/^\d/.test(inside)) return false;
  if (/[\s\-–,/(]$/.test(inside)) return true;
  return /(?<![-+=×*/^(<>,]) [a-zA-Z]{2,}|^\d[\d.,]*[a-zA-Z]{4,}/.test(inside.replace(/\\text\{[^}]*\}/g, "").replace(/\\[a-zA-Z]+/g, ""));
}

type Segment = { math: boolean; text: string };

function segments(source: string): Segment[] {
  const text = source.replace(/\\\[([\s\S]+?)\\\]/g, (_, inside: string) => `$$${inside}$$`).replace(/\\\(([\s\S]+?)\\\)/g, (_, inside: string) => `$${inside.trim()}$`);
  const found: Segment[] = [];
  let plain = "";
  const flush = () => {
    if (plain) found.push({ math: false, text: plain });
    plain = "";
  };

  for (let at = 0; at < text.length; ) {
    if (text[at] === "\\" && text[at + 1] === "$") {
      plain += "\\$";
      at += 2;
      continue;
    }
    if (text[at] !== "$") {
      plain += text[at];
      at += 1;
      continue;
    }
    const match = /^\$\$[\s\S]+?\$\$|^\$(?:\\[\s\S]|[^$\\])+\$/.exec(text.slice(at));
    const inside = match?.[0].replace(/^\$+|\$+$/g, "") ?? "";
    if (!match || (!match[0].startsWith("$$") && isMoney(inside))) {
      plain += "\\$";
      at += 1;
      continue;
    }
    flush();
    found.push({ math: true, text: match[0] });
    at += match[0].length;
  }
  flush();
  return found;
}

/** The same text with every sum between $ signs and every price's $ escaped. Safe to run twice. */
export function normaliseMath(source: string) {
  return segments(source)
    .map((segment) => (segment.math ? segment.text : markBare(segment.text)))
    .join("");
}

/** One line for a list: shortened between words, never in the middle of a sum. Show it with MathText. */
export function mathPreview(source: string, max = 140) {
  let left = max;
  let out = "";
  for (const segment of segments(normaliseMath(source.replace(/^\s*(?:#+|>)\s+/gm, "").replace(/\s+/g, " ").trim()))) {
    const text = segment.math ? segment.text : segment.text.replace(/\*\*|`/g, "");
    if (text.length > left) {
      const cut = segment.math ? "" : text.slice(0, Math.max(0, left - 3)).replace(/\s*\S*$/, "");
      return `${(out + cut).trimEnd()}...`;
    }
    out += text;
    left -= text.length;
  }
  return out;
}

/** Text that sits inside a line must not turn into a list or a heading: "16." or "- 5" stays as typed. */
export function escapeBlocks(text: string) {
  return text.replace(/^([ \t]*)([-+*>]|#+)(?=\s|$)/gm, "$1\\$2").replace(/^([ \t]*\d+)([.)])(?=\s|$)/gm, "$1\\$2");
}

const OWN_LINE = /^\s*(?:[-+*]\s|\d+[.)]\s|#{1,6}\s|[>|]|```)/;

/**
 * Markdown runs lines together and drops the spaces that indent them, which ruins code, data and
 * dialogue set out line by line. This keeps both, and leaves lists, tables and set-out sums alone.
 */
export function keepLines(text: string) {
  let inBlock = false;
  let afterMarker = false;
  const lines = text.split("\n").map((line) => {
    const fences = (line.match(/\$\$|```/g) ?? []).length;
    const touched = inBlock || fences > 0;
    if (fences % 2 === 1) inBlock = !inBlock;
    if (!line.trim()) afterMarker = false;
    const marker = !touched && OWN_LINE.test(line);
    const plain = !touched && !marker && !afterMarker && line.trim() !== "";
    if (marker) afterMarker = true;
    return { plain, line: plain ? line.trimEnd().replace(/^[ \t]+/, (gap) => "\u00a0".repeat(gap.replace(/\t/g, "    ").length)) : line };
  });
  return lines.map(({ plain, line }, index) => (plain && lines[index + 1]?.plain ? `${line}\\` : line)).join("\n");
}
