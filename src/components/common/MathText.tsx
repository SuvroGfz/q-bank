import React from 'react';
import Markdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { cn } from '../../lib/utils';

export interface MathTextProps {
  children: string;
  className?: string;
  asInline?: boolean;
}

/**
 * Wraps bare LaTeX commands that appear outside of existing $...$ or $$...$$ blocks.
 *
 * Detects patterns like:
 *   \vec{v}_{BA}  →  $\vec{v}_{BA}$
 *   \alpha        →  $\alpha$
 *   v_{BA}        →  $v_{BA}$
 *   x^{2}         →  $x^{2}$
 *   \frac{a}{b}   →  $\frac{a}{b}$
 *
 * Does NOT touch anything already inside $ delimiters.
 */
function wrapBareLaTeX(text: string): string {
  // Split the text into segments: math regions ($...$, $$...$$) and non-math regions.
  const segments: { text: string; isMath: boolean }[] = [];
  let i = 0;

  while (i < text.length) {
    // Check for $$ (display math)
    if (text[i] === '$' && i + 1 < text.length && text[i + 1] === '$') {
      const end = text.indexOf('$$', i + 2);
      if (end !== -1) {
        segments.push({ text: text.slice(i, end + 2), isMath: true });
        i = end + 2;
        continue;
      }
    }
    // Check for $ (inline math)
    if (text[i] === '$') {
      const end = text.indexOf('$', i + 1);
      if (end !== -1) {
        segments.push({ text: text.slice(i, end + 1), isMath: true });
        i = end + 1;
        continue;
      }
    }
    // Find the next $ delimiter
    const nextDollar = text.indexOf('$', i);
    if (nextDollar === -1) {
      segments.push({ text: text.slice(i), isMath: false });
      break;
    } else {
      segments.push({ text: text.slice(i, nextDollar), isMath: false });
      i = nextDollar;
    }
  }

  // Process only non-math segments
  return segments
    .map((seg) => {
      if (seg.isMath) return seg.text;
      return wrapBareLatexInSegment(seg.text);
    })
    .join('');
}

/**
 * Within a text segment known to be outside $...$ delimiters,
 * wrap bare LaTeX expressions in inline math delimiters.
 */
function wrapBareLatexInSegment(text: string): string {
  let result = text;

  // 1) Wrap \command sequences with optional {}-groups and sub/superscripts.
  //    Matches: \vec{v}_{BA}, \overrightarrow{AB}, \frac{a}{b}, \sqrt{x}, \alpha, \theta
  //    The pattern greedily consumes {}-groups and _/^ chains after the command.
  result = result.replace(
    /\\[a-zA-Z]+(?:\{(?:[^{}]|\{[^{}]*\})*\})*(?:[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9]))*(?:\{(?:[^{}]|\{[^{}]*\})*\})*(?:[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9]))*/g,
    (match) => `$${match}$`
  );

  // 2) Wrap bare subscript/superscript on a single letter: v_{BA}, P^2, x^{2+n}
  //    Only when not already inside $ from step 1.
  result = result.replace(
    /(?<!\$)([a-zA-Z])([_^])(\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9])(?:[_^](\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9]))*(?!\$)/g,
    (match) => `$${match}$`
  );

  // 3) Clean up accidental $$ between adjacent inline wraps: ...$$ $... → ...$ $...
  //    But preserve intentional $$ on their own line (display math).
  result = result.replace(/\$\$(?!\n)/g, '$ $');

  return result;
}

/**
 * Pre-processes markdown text to ensure LaTeX math syntax renders with optimal spacing:
 * 1. Wraps bare LaTeX commands (outside existing $...$ blocks) in inline math delimiters.
 * 2. Automatically converts inline \frac to \dfrac for better readability.
 * 3. Ensures display math blocks ($$...$$) have blank lines around them for block-level typesetting.
 */
function normalizeMathText(text: string): string {
  if (!text) return '';

  let processed = text;

  // Step 0: Auto-wrap bare LaTeX commands that appear outside $...$ delimiters.
  processed = wrapBareLaTeX(processed);

  // Convert \frac to \dfrac inside math expressions
  processed = processed.replace(/\\frac(?=\{)/g, '\\dfrac');

  // Ensure $$ display math blocks have blank lines before and after so remark-math treats them as block-level.
  const parts = processed.split(/(\$\$)/);
  if (parts.length > 1) {
    let insideMath = false;
    const result: string[] = [];
    for (const part of parts) {
      if (part === '$$') {
        if (!insideMath) {
          const last = result.length > 0 ? result[result.length - 1] : '';
          if (last && !last.endsWith('\n\n')) {
            if (last.endsWith('\n')) {
              result.push('\n');
            } else {
              result.push('\n\n');
            }
          }
          result.push('$$');
        } else {
          result.push('$$');
          result.push('\n\n');
        }
        insideMath = !insideMath;
      } else {
        result.push(part);
      }
    }
    processed = result.join('');
  }

  return processed.trim();
}

/**
 * Renders text with Markdown formatting and KaTeX math support.
 * - Inline math: $x^2 + y^2 = r^2$
 * - Display math: $$\int_{0}^{\infty} e^{-x^2} dx = \frac{\sqrt{\pi}}{2}$$
 * - Bare LaTeX commands are auto-wrapped: \vec{v}_{BA} → $\vec{v}_{BA}$
 * - Enhanced with \dfrac upgrades and Tailwind border isolation.
 */
export const MathText: React.FC<MathTextProps> = ({
  children,
  className,
  asInline = false,
}) => {
  const content = React.useMemo(() => normalizeMathText(children), [children]);

  return (
    <div
      className={cn(
        'prose prose-sm dark:prose-invert max-w-none text-foreground leading-relaxed',
        'prose-p:my-2 prose-p:leading-relaxed',
        'prose-headings:font-bold prose-headings:text-foreground',
        'prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-xs',
        'prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5',
        asInline && 'inline-block prose-p:inline',
        className
      )}
    >
      <Markdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
        components={
          asInline
            ? {
                p: ({ children: c }) => <span>{c}</span>,
              }
            : undefined
        }
      >
        {content}
      </Markdown>
    </div>
  );
};
