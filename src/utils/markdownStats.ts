/** Pure helpers for the Markdown Preview page: document statistics and the download file name. */

export interface MarkdownStats {
  lines: number
  words: number
  characters: number
  /** Whole minutes, never below 1 for a non-empty document and 0 for an empty one. */
  readingMinutes: number
}

const WORDS_PER_MINUTE = 200

export function markdownStats(text: string): MarkdownStats {
  const trimmed = text.trim()
  const words = trimmed ? trimmed.split(/\s+/).length : 0
  return {
    lines: text ? text.split(/\r?\n/).length : 0,
    words,
    characters: text.length,
    readingMinutes: words === 0 ? 0 : Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
  }
}

/** Human text for the reading time stat chip. */
export function formatReadingTime(minutes: number): string {
  if (minutes <= 0) return '0 min'
  return `${minutes} min`
}

/** File name for the downloaded HTML: a slug of the document title, or `document`. */
export function htmlDownloadName(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
  return `${slug || 'document'}.html`
}
