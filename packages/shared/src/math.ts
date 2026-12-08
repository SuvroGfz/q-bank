/**
 * Within a text segment known to be outside $...$ delimiters,
 * wrap bare LaTeX expressions in inline math delimiters.
 */
function wrapBareLatexInSegment(text: string): string {
  let result = text;

  // 1) Wrap \command sequences with optional {}-groups and sub/superscripts.
  result = result.replace(
    /\\[a-zA-Z]+(?:\{(?:[^{}]|\{[^{}]*\})*\})*(?:[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9]))*(?:\{(?:[^{}]|\{[^{}]*\})*\})*(?:[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9]))*/g,
    (match) => `$${match}$`
  );

  // 2) Wrap bare subscript/superscript on a single letter: v_{BA}, P^2, x^{2+n}
  result = result.replace(
    /(?<!\$)([a-zA-Z])([_^])(\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9])(?:[_^](\{(?:[^{}]|\{[^{}]*\})*\}|[a-zA-Z0-9]))*(?!\$)/g,
    (match) => `$${match}$`
  );

  // 3) Clean up accidental $$ between adjacent inline wraps while preserving display math $$ on newlines.
  result = result.replace(/\$\$(?!\n)/g, '$ $');

  return result;
}

/**
 * Wraps bare LaTeX commands that appear outside of existing $...$ or $$...$$ blocks.
 */
export function wrapBareLaTeX(text: string): string {
  const segments: { text: string; isMath: boolean }[] = [];
  let i = 0;

  while (i < text.length) {
    if (text[i] === '$' && i + 1 < text.length && text[i + 1] === '$') {
      const end = text.indexOf('$$', i + 2);
      if (end !== -1) {
        segments.push({ text: text.slice(i, end + 2), isMath: true });
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '$') {
      const end = text.indexOf('$', i + 1);
      if (end !== -1) {
        segments.push({ text: text.slice(i, end + 1), isMath: true });
        i = end + 1;
        continue;
      }
    }
    const nextDollar = text.indexOf('$', i);
    if (nextDollar === -1) {
      segments.push({ text: text.slice(i), isMath: false });
      break;
    } else {
      segments.push({ text: text.slice(i, nextDollar), isMath: false });
      i = nextDollar;
    }
  }

  return segments
    .map((seg) => (seg.isMath ? seg.text : wrapBareLatexInSegment(seg.text)))
    .join('');
}

/**
 * Pre-processes markdown text to ensure LaTeX math syntax renders with optimal spacing:
 * 1. Wraps bare LaTeX commands (outside existing $...$ blocks) in inline math delimiters.
 * 2. Automatically converts \frac to \dfrac for better readability.
 * 3. Ensures display math blocks ($$...$$) have blank lines around them.
 */
export function normalizeMathText(text: string): string {
  if (!text) return '';

  let processed = wrapBareLaTeX(text);
  processed = processed.replace(/\\frac(?=\{)/g, '\\dfrac');

  const parts = processed.split(/(\$\$)/);
  if (parts.length > 1) {
    let insideMath = false;
    const result: string[] = [];
    for (const part of parts) {
      if (part === '$$') {
        if (!insideMath) {
          const last = result.length > 0 ? result[result.length - 1] : '';
          if (last && !last.endsWith('\n\n')) {
            result.push(last.endsWith('\n') ? '\n' : '\n\n');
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
