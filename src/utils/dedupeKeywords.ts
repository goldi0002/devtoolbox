/** Merge keyword lists, dropping case-insensitive duplicates while preserving first-seen order. */
export function dedupeKeywords(...lists: ReadonlyArray<readonly string[] | undefined>): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const list of lists) {
    for (const raw of list ?? []) {
      const k = raw.trim()
      const key = k.toLowerCase()
      if (!k || seen.has(key)) continue
      seen.add(key)
      out.push(k)
    }
  }
  return out
}
