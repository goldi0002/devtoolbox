import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import FaqAccordion from '../components/ui/FaqAccordion'
import { PASSWORD_GENERATOR_META as meta } from '../tools/meta/password-generator'
import { buildSEOConfig } from '../utils/seo'
import { getAllAvailableTools, categoryLabels } from '../tools/registry'
import { blogPosts } from '../data/blog'

// Mirrors how ToolPage builds its FAQ list: the tool's own FAQs plus one shared privacy answer.
const faqs = [
  ...(meta.guide?.faqs ?? []),
  {
    question: `Is ${meta.name} private and free to use?`,
    answer: `Yes. ${meta.name} runs entirely in your browser.`,
  },
]

const config = buildSEOConfig({
  title: meta.seo?.title,
  description: meta.seo?.description,
  slug: meta.slug,
  category: meta.category,
  categoryLabel: categoryLabels[meta.category],
  keywords: meta.keywords,
  faqs,
  features: meta.about?.features ?? [],
  steps: meta.guide?.steps ?? [],
  toolName: meta.name,
  applicationCategory: meta.seo?.applicationCategory,
})

const byType = (type: string) => config.schemas.filter((s) => s['@type'] === type)

describe('Password Generator structured data', () => {
  it('serialises to valid JSON that round-trips', () => {
    const parsed = JSON.parse(config.jsonLdString)
    expect(parsed).toBeTruthy()
    expect(JSON.stringify(parsed).length).toBeGreaterThan(500)
  })

  it('describes a free security web application without invented ratings', () => {
    const [app] = byType('WebApplication') as Record<string, unknown>[]
    expect(app).toBeDefined()
    expect(app.applicationCategory).toBe('SecurityApplication')
    expect(app.url).toBe('https://www.toolbox4devs.com/password-generator')
    expect((app.offers as Record<string, unknown>).price).toBe('0')
    expect(app).not.toHaveProperty('aggregateRating')
    expect(config.jsonLdString).not.toContain('AggregateRating')
    expect(config.jsonLdString).not.toContain('"Review"')
  })

  it('FAQPage has at least 8 questions and each is visible in the rendered FAQ', () => {
    const [faqPage] = byType('FAQPage') as Record<string, unknown>[]
    const entities = faqPage.mainEntity as { name: string; acceptedAnswer: { text: string } }[]
    expect(entities.length).toBeGreaterThanOrEqual(8)
    const html = renderToStaticMarkup(createElement(FaqAccordion, { items: faqs }))
    for (const q of entities) {
      const escaped = q.name.replace(/&/g, '&amp;').replace(/'/g, '&#x27;')
      expect(html, q.name).toContain(escaped)
      expect(q.acceptedAnswer.text.length).toBeGreaterThan(20)
    }
    expect(new Set(entities.map((q) => q.name)).size).toBe(entities.length)
  })

  it('HowTo mirrors the visible guide steps', () => {
    const [howTo] = byType('HowTo') as Record<string, unknown>[]
    const steps = howTo.step as { name: string; text: string }[]
    expect(steps.map((s) => s.name)).toEqual(meta.guide!.steps!.map((s) => s.name))
  })

  it('BreadcrumbList ends at the tool page', () => {
    const [crumbs] = byType('BreadcrumbList') as Record<string, unknown>[]
    const items = crumbs.itemListElement as { name: string; item: string }[]
    expect(items[0].name).toBe('Home')
    expect(items.at(-1)?.name).toBe('Password Generator')
    expect(items.at(-1)?.item).toBe('https://www.toolbox4devs.com/password-generator')
  })

  it('leaves other tools on the default application category', () => {
    const other = buildSEOConfig({ title: 'Some tool for developers', slug: 'json-formatter', toolName: 'JSON Formatter' })
    const app = other.schemas.find((s) => s['@type'] === 'WebApplication')
    expect(app?.applicationCategory).toBe('DeveloperApplication')
  })
})

describe('Password Generator page content', () => {
  it('opens the about text with a 40-60 word answer to "What is a strong password?"', () => {
    const definition = meta.about!.summary.split(/(?<=\.)\s/).slice(0, 3).join(' ')
    const words = definition.split(/\s+/).filter(Boolean).length
    expect(meta.about!.summary.startsWith('A strong password is')).toBe(true)
    expect(words).toBeGreaterThanOrEqual(40)
    expect(words).toBeLessThanOrEqual(60)
  })

  it('internal links in guide sections point at real pages', () => {
    const toolSlugs = new Set(getAllAvailableTools().map((t) => t.slug))
    const postSlugs = new Set(blogPosts.map((p) => p.slug))
    const text = (meta.guide!.sections ?? []).flatMap((s) => s.paragraphs).join('\n')
    const targets = [...text.matchAll(/\]\(\/([^)#?\s]*)\)/g)].map((m) => m[1])
    expect(targets.length).toBeGreaterThanOrEqual(2)
    for (const t of targets) {
      const ok = t.startsWith('blog/') ? postSlugs.has(t.slice(5)) : toolSlugs.has(t)
      expect(ok, t).toBe(true)
    }
  })

  it('has question-style section headings', () => {
    const headings = (meta.guide!.sections ?? []).map((s) => s.heading)
    expect(headings).toContain('How long should a password be?')
    expect(headings.filter((h) => h.endsWith('?')).length).toBeGreaterThanOrEqual(4)
  })
})
