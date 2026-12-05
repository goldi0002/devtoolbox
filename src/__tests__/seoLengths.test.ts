import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { getAllAvailableTools, categoryLabels } from '../tools/registry'
import { blogPosts } from '../data/blog'
import { DEV_RECIPES } from '../data/recipes'
import { buildSEOConfig } from '../utils/seo'
import {
  homeSeo,
  toolsIndexSeo,
  categorySeo,
  BLOG_INDEX_SEO,
  RECIPES_INDEX_SEO,
  aboutSeo,
  privacySeo,
  blogPostSeo,
} from '../data/pageSeo'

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

// Every other indexable page: the rendered <title> (after buildSEOConfig adds any
// suffix) must be at most 70 chars, and the meta description 120-160 chars.
const MAX_TITLE = 70
const MIN_DESC = 120
const MAX_DESC = 160

const toolCount = getAllAvailableTools().length
const categories = Array.from(new Set(getAllAvailableTools().map(t => t.category)))

const pages: Array<[string, string, string]> = [
  ['/', homeSeo(toolCount).title, homeSeo(toolCount).description],
  ['/tools', toolsIndexSeo(toolCount).title, toolsIndexSeo(toolCount).description],
  ...categories.map((c): [string, string, string] => {
    const seo = categorySeo(c, categoryLabels[c])
    return [`/tools/${c}`, seo.title, seo.description]
  }),
  ['/blog', BLOG_INDEX_SEO.title, BLOG_INDEX_SEO.description],
  ['/recipes', RECIPES_INDEX_SEO.title, RECIPES_INDEX_SEO.description],
  ['/about', aboutSeo(toolCount).title, aboutSeo(toolCount).description],
  ['/privacy', privacySeo(toolCount).title, privacySeo(toolCount).description],
  ...blogPosts.map((p): [string, string, string] => {
    const seo = blogPostSeo(p)
    return [`/blog/${p.slug}`, seo.title, seo.description]
  }),
  ...DEV_RECIPES.map((r): [string, string, string] => [`/recipes/${r.slug}`, r.metaTitle, r.metaDescription]),
]

describe('Page SEO strings stay within search-result limits', () => {
  it.each(pages)('%s', (_path, title, description) => {
    const { fullTitle, description: desc } = buildSEOConfig({ title, description })
    expect(fullTitle.length, `title: ${fullTitle}`).toBeLessThanOrEqual(MAX_TITLE)
    expect(desc.length, `description: ${desc}`).toBeGreaterThanOrEqual(MIN_DESC)
    expect(desc.length, `description: ${desc}`).toBeLessThanOrEqual(MAX_DESC)
  })

  it('covers every blog post and recipe', () => {
    expect(pages.filter(([p]) => p.startsWith('/blog/'))).toHaveLength(blogPosts.length)
    expect(pages.filter(([p]) => p.startsWith('/recipes/'))).toHaveLength(DEV_RECIPES.length)
  })

  it('index.html fallback title and description match the home page SEO', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8')
    const home = homeSeo(toolCount)
    expect(html).toContain(`<title>${home.title}</title>`)
    expect(html).toContain(`<meta name="description" content="${home.description}" />`)
  })
})
