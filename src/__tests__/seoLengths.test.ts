import { describe, it, expect } from 'vitest'
import { getAllAvailableTools } from '../tools/registry'

// seo.title is rendered as-is when longer than 40 chars (see buildSEOConfig in src/utils/seo.ts),
// so the raw string must already fit the 60-char search-result limit.
const tools = getAllAvailableTools().filter(t => t.seo)

describe('Tool SEO strings stay within search-result limits', () => {
  it.each(tools.map(t => [t.slug, t.seo!.title, t.seo!.description] as const))(
    '%s title is 30-60 chars and description is 70-160 chars',
    (_slug, title, description) => {
      expect(title?.length ?? 0, `title: ${title}`).toBeGreaterThanOrEqual(30)
      expect(title?.length ?? 0, `title: ${title}`).toBeLessThanOrEqual(60)
      expect(description?.length ?? 0, `description: ${description}`).toBeGreaterThanOrEqual(70)
      expect(description?.length ?? 0, `description: ${description}`).toBeLessThanOrEqual(160)
    },
  )
})
