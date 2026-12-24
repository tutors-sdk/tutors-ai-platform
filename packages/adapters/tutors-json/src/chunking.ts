/** Text longer than this is split at headings, then paragraphs. */
export const MAX_CHUNK_CHARS = 1500;

/** Markdown in parts small enough to cite, none of them empty. */
export function split(markdown: string): string[] {
  return markdown
    .split(/\n(?=#{1,3} )/)
    .flatMap((section) => (section.length <= MAX_CHUNK_CHARS ? [section] : paragraphs(section)))
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

function paragraphs(section: string): string[] {
  const out: string[] = [];
  let current = '';
  for (const para of section.split(/\n{2,}/)) {
    if (current !== '' && current.length + para.length + 2 > MAX_CHUNK_CHARS) {
      out.push(current);
      current = '';
    }
    current += (current === '' ? '' : '\n\n') + para;
  }
  return [...out, current].flatMap((part) =>
    Array.from({ length: Math.ceil(part.length / MAX_CHUNK_CHARS) }, (_, i) => part.slice(i * MAX_CHUNK_CHARS, (i + 1) * MAX_CHUNK_CHARS)),
  );
}
