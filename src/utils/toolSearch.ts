import type { NavTool } from '../tools/tool-meta'

/**
 * Splits a search query into lowercase non-empty tokens.
 */
export function tokenizeQuery(query: string): string[] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean)
}

function toolSearchBlob(tool: NavTool): string {
  return [
    tool.name,
    tool.slug.replace(/-/g, ' '),
    tool.slug,
    tool.tag,
    tool.category.replace(/-tools$/, '').replace(/-/g, ' '),
    tool.description,
    ...tool.keywords,
  ]
    .join(' ')
    .toLowerCase()
}

/**
 * Returns true if every token in `query` matches somewhere in the tool's
 * name, slug, tag, category, description, or keywords.
 */
export function matchesToolQuery(tool: NavTool, query: string): boolean {
  const tokens = tokenizeQuery(query)
  if (tokens.length === 0) return true
  const haystack = toolSearchBlob(tool)
  return tokens.every(tok => haystack.includes(tok))
}

/**
 * Scores a tool against `query` for relevance sorting. Higher is better.
 * Returns 0 when the query does not match.
 */
export function scoreToolQuery(
  tool: NavTool,
  query: string,
  boosts: { favorite?: boolean; recent?: boolean } = {},
): number {
  const q = query.trim().toLowerCase()
  const boost = (boosts.favorite ? 4 : 0) + (boosts.recent ? 3 : 0)
  if (!q) return 1 + boost

  if (!matchesToolQuery(tool, q)) return 0

  const name = tool.name.toLowerCase()
  const slug = tool.slug.toLowerCase()
  const tokens = tokenizeQuery(q)

  let score = 1 + boost
  if (name === q || slug === q) score += 60
  else if (name.startsWith(q)) score += 35
  else if (slug.startsWith(q)) score += 28
  else if (name.includes(q)) score += 20
  else if (tokens.every(tok => name.includes(tok))) score += 16
  else if (tool.keywords.some(k => k.toLowerCase() === q)) score += 18
  else if (tool.keywords.some(k => k.toLowerCase().includes(q))) score += 10
  return score
}

/**
 * Copies text to the clipboard safely, falling back to execCommand when the
 * async Clipboard API is unavailable or denied. Returns true only on success.
 */
export async function copyToClipboardSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // fall through to execCommand fallback
    }
  }
  if (typeof document === 'undefined') return false
  const el = document.createElement('textarea')
  el.value = text
  el.setAttribute('readonly', '')
  el.style.position = 'fixed'
  el.style.opacity = '0'
  document.body.appendChild(el)
  el.select()
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    document.body.removeChild(el)
  }
}
