import "katex/dist/katex.min.css";

import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";

import { escapeBlocks, keepLines, normaliseMath } from "@/lib/utils/math";

/** Unwrapped inside a line. A deny list, because the drawn maths brings many tags of its own (roots are SVG). */
const BLOCKS = ["a", "img", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "pre", "blockquote", "hr"];

/**
 * Question text inside a line, a button or a label: sums are drawn as sums, never as LaTeX code.
 * Use it wherever a prompt, option, answer or explanation is shown. MathMarkdown is the block
 * version, for text with lists and paragraphs of its own.
 */
export function MathText({ children, className }: { children: string | null | undefined; className?: string }) {
  if (!children) return null;
  return (
    <span className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: "ignore" }]]}
        disallowedElements={BLOCKS}
        unwrapDisallowed
        components={{ p: ({ children: line }) => <span className="math-line">{line}</span> }}
      >
        {keepLines(escapeBlocks(normaliseMath(children)))}
      </ReactMarkdown>
    </span>
  );
}
