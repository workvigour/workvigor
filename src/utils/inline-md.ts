/** Convert inline Markdown bold (`**text**`) to `<strong>` before raw HTML injection. */
export function inlineBold(input: string | undefined | null): string {
  if (!input || !input.includes('**')) return input ?? '';
  return input.replace(/\*\*(?=\S)([^*<>]+?)(?<=\S)\*\*/g, '<strong>$1</strong>');
}

const BULLET = /^\s{0,3}[-*]\s+(\S.*)$/;

/**
 * Render the small Markdown subset used by page YAML copy (bullets + bold) as HTML.
 * Everything else is passed through untouched so existing inline HTML keeps working.
 */
export function renderMarkdown(input: string | undefined | null): string {
  if (!input) return '';
  if (!input.includes('**') && !/^\s{0,3}[-*]\s+/m.test(input)) return input;

  const lines = input.split('\n');
  const out: string[] = [];
  let bullets: string[] = [];

  const flush = () => {
    if (!bullets.length) return;
    out.push(`<ul>${bullets.map((b) => `<li>${inlineBold(b)}</li>`).join('')}</ul>`);
    bullets = [];
  };

  for (const line of lines) {
    const m = line.match(BULLET);
    if (m) {
      bullets.push(m[1]);
      continue;
    }
    flush();
    out.push(inlineBold(line));
  }
  flush();
  return out.join('\n');
}
