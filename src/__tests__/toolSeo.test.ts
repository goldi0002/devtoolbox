import { describe, expect, it } from 'vitest'
import { tools } from '../tools/registry'
import { TOOL_DESCRIPTION_LENGTH, TOOL_TITLE_PATTERN, toolTitle } from '../utils/toolSeo'
import { buildSEOConfig } from '../utils/seo'

describe('tool page SEO', () => {
  it('gives every tool a title in the "<Name>: Free Online <phrase> | ToolBox4Devs" format', () => {
    for (const tool of tools) {
      expect(toolTitle(tool), tool.slug).toMatch(TOOL_TITLE_PATTERN)
      // buildSEOConfig must not append a second brand suffix.
      expect(buildSEOConfig({ title: toolTitle(tool) }).fullTitle, tool.slug).toBe(toolTitle(tool))
    }
  })

  it('gives every tool a unique title', () => {
    const titles = tools.map(toolTitle)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('gives every tool a unique meta description of 150 to 160 characters', () => {
    const seen = new Set<string>()
    for (const tool of tools) {
      const description = tool.seo?.description ?? ''
      expect(description.length, `${tool.slug}: "${description}"`).toBeGreaterThanOrEqual(TOOL_DESCRIPTION_LENGTH.min)
      expect(description.length, `${tool.slug}: "${description}"`).toBeLessThanOrEqual(TOOL_DESCRIPTION_LENGTH.max)
      expect(seen.has(description), tool.slug).toBe(false)
      seen.add(description)
    }
  })

  it('falls back to the title pattern for a tool without a written title', () => {
    expect(toolTitle({ name: 'Foo' })).toMatch(TOOL_TITLE_PATTERN)
  })
})
