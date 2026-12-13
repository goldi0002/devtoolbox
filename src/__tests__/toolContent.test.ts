import { describe, expect, it } from 'vitest'
import { tools } from '../tools/registry'
import type { ToolMeta } from '../tools/tool-meta'
import { blogSlugs } from '../data/blog'
import { analyzeCron } from '../utils/cronParser'
import { jsonToCSharp, jsonToTypeScript } from '../utils/modelGenerator'
import { detectInput } from '../utils/timestamp'

const words = (s?: string) => (s ?? '').split(/\s+/).filter(Boolean).length

/** Words of text written for this one tool (the shared privacy text is not counted). */
function uniqueWordCount(tool: ToolMeta): number {
  const { about, guide = {} } = tool
  return (
    words(about.summary) +
    words(about.useCases.join(' ')) +
    words(about.features.join(' ')) +
    words(about.tip) +
    words(about.notes?.join(' ')) +
    (guide.steps ?? []).reduce((n, s) => n + words(s.name) + words(s.text), 0) +
    (guide.faqs ?? []).reduce((n, f) => n + words(f.question) + words(f.answer), 0) +
    (guide.example ? words(guide.example.title) + words(guide.example.input) + words(guide.example.output) : 0) +
    (guide.sections ?? []).reduce((n, s) => n + words(s.heading) + words(s.paragraphs.join(' ')), 0)
  )
}

const internalRoutes = new Set([
  ...tools.map(t => `/${t.slug}`),
  '/tools', '/blog', '/recipes', '/about', '/privacy', '/pipeline',
  ...Array.from(new Set(tools.map(t => `/tools/${t.category}`))),
  ...blogSlugs.map(slug => `/blog/${slug}`),
])

const tableRows = (slug: string, heading: RegExp) => {
  const tool = tools.find(t => t.slug === slug)!
  const section = tool.guide!.sections!.find(s => heading.test(s.heading))!
  return section.table!.rows
}

describe('tool page content', () => {
  it.each(tools.map(t => [t.slug, t] as const))('%s has how-to steps, an example and FAQs', (_slug, tool) => {
    expect(tool.guide?.steps?.length ?? 0).toBeGreaterThanOrEqual(3)
    expect(tool.guide?.steps?.length ?? 0).toBeLessThanOrEqual(5)
    expect(tool.guide?.faqs?.length ?? 0).toBeGreaterThanOrEqual(3)
    expect(tool.guide?.example?.input).toBeTruthy()
    expect(tool.guide?.example?.output).toBeTruthy()
  })

  it.each(tools.map(t => [t.slug, t] as const))('%s has at least 300 words of its own content', (_slug, tool) => {
    expect(uniqueWordCount(tool)).toBeGreaterThanOrEqual(300)
  })

  it('links in guide sections point to pages that exist', () => {
    for (const tool of tools) {
      for (const section of tool.guide?.sections ?? []) {
        for (const p of section.paragraphs) {
          for (const [, url] of p.replace(/`[^`]+`/g, "").matchAll(/\]\(([^)\s]+)\)/g)) {
            expect(url.startsWith('/'), `${tool.slug}: ${url} must be an internal link`).toBe(true)
            expect(internalRoutes.has(url.split('#')[0]), `${tool.slug}: ${url} does not exist`).toBe(true)
          }
        }
      }
    }
  })

  // The reference tables state facts about the tools; check them against the code.
  it('timestamp table dates match what the converter detects', () => {
    for (const [ts, utc] of tableRows('timestamp-converter', /seconds or milliseconds/)) {
      const { date } = detectInput(ts)
      expect(date!.toISOString().replace('T', ' ').slice(0, 19), ts).toBe(utc)
    }
  })

  it('hex table rows agree in hex, decimal and binary', () => {
    for (const [hex, dec, bin] of tableRows('hex-converter', /hex to decimal/)) {
      expect(parseInt(hex, 16), hex).toBe(Number(dec))
      expect(parseInt(bin, 2), hex).toBe(Number(dec))
    }
  })

  it('every expression in the common cron table is valid for the parser', () => {
    for (const [, expr] of tableRows('cron-generator', /Common cron/)) {
      expect(analyzeCron(expr).isValid, expr).toBe(true)
    }
  })

  it('JSON to Model type table matches the generator', () => {
    const json = JSON.stringify({ s: 'Ada', i: 42, d: 9.99, b: true, n: null, a: ['a'], e: [] })
    const cs = jsonToCSharp(json)
    const ts = jsonToTypeScript(json)
    const rows = tableRows('json-model', /mapped to TypeScript/)
    const expected: Record<string, [string, string]> = {
      '"Ada"': ['s', 's'], '42': ['i', 'i'], '9.99': ['d', 'd'], 'true': ['b', 'b'], '["a", "b"]': ['a', 'a'], '[]': ['e', 'e'],
    }
    for (const [value, tsType, csType] of rows) {
      const key = expected[value]?.[0]
      if (!key) continue
      expect(ts, value).toContain(`${key}: ${tsType};`)
      expect(cs, value).toContain(`public ${csType} ${key.toUpperCase()} {`)
    }
    expect(cs).toContain('public object? N {')
  })

  it('every pattern in the common regex table matches its example and rejects the counter-example', () => {
    for (const [purpose, pattern, good, bad] of tableRows('regex', /Common regex patterns/)) {
      const re = new RegExp(pattern, /i flag/.test(purpose) ? 'i' : '')
      expect(re.test(good), `${purpose} should match ${good}`).toBe(true)
      expect(re.test(bad), `${purpose} should not match ${bad}`).toBe(false)
    }
  })
})
