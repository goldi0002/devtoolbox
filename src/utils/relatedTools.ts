interface RelatableTool {
  slug: string
  category: string
  keywords: string[]
  status?: string
}

function sharedKeywordCount(a: RelatableTool, b: RelatableTool): number {
  const own = new Set(a.keywords.map(k => k.toLowerCase()))
  return b.keywords.reduce((n, k) => n + (own.has(k.toLowerCase()) ? 1 : 0), 0)
}

/**
 * Tools to link from a tool page's "Related tools" section: tools from the
 * same category, the ones sharing the most keywords first. Only when the
 * category has fewer than `min` other tools is the list topped up with
 * keyword-related tools from other categories. Coming-soon tools are skipped.
 */
export function getRelatedTools<T extends RelatableTool>(tool: RelatableTool, all: readonly T[], max = 6, min = 3): T[] {
  const candidates = all.filter(t => t.slug !== tool.slug && t.status !== 'coming-soon')
  const ranked = (list: T[]) =>
    list
      .map((t, index) => ({ t, index, score: sharedKeywordCount(tool, t) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)

  const sameCategory = ranked(candidates.filter(t => t.category === tool.category)).map(r => r.t)
  if (sameCategory.length >= min) return sameCategory.slice(0, max)

  const fill = ranked(candidates.filter(t => t.category !== tool.category))
    .filter(r => r.score > 0)
    .map(r => r.t)
  return [...sameCategory, ...fill].slice(0, Math.max(min, sameCategory.length))
}
