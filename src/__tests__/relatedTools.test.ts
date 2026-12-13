import { describe, expect, it } from 'vitest'
import { getRelatedTools } from '../utils/relatedTools'
import { tools } from '../tools/registry'

const t = (slug: string, category: string, keywords: string[] = [], status?: string) => ({ slug, category, keywords, status })

describe('getRelatedTools', () => {
  it('returns same-category tools, most shared keywords first, never the tool itself', () => {
    const self = t('a', 'x', ['json', 'format'])
    const all = [self, t('b', 'x', ['yaml']), t('c', 'x', ['json', 'format']), t('d', 'x', ['json']), t('e', 'y', ['json', 'format'])]
    expect(getRelatedTools(self, all).map(r => r.slug)).toEqual(['c', 'd', 'b'])
  })

  it('caps the list at max', () => {
    const self = t('a', 'x')
    const all = [self, ...Array.from({ length: 10 }, (_, i) => t(`t${i}`, 'x'))]
    expect(getRelatedTools(self, all, 6)).toHaveLength(6)
  })

  it('tops up from other categories by shared keywords only when the category is too small', () => {
    const self = t('a', 'x', ['hash'])
    const all = [self, t('b', 'x'), t('c', 'y', ['hash']), t('d', 'y', ['unrelated'])]
    expect(getRelatedTools(self, all).map(r => r.slug)).toEqual(['b', 'c'])
  })

  it('skips coming-soon tools', () => {
    const self = t('a', 'x')
    const all = [self, t('b', 'x', [], 'coming-soon'), t('c', 'x'), t('d', 'x'), t('e', 'x')]
    expect(getRelatedTools(self, all).map(r => r.slug)).toEqual(['c', 'd', 'e'])
  })

  it('gives every registered tool 3 to 6 related tools from its own category', () => {
    for (const tool of tools) {
      const related = getRelatedTools(tool, tools)
      expect(related.length, tool.slug).toBeGreaterThanOrEqual(3)
      expect(related.length, tool.slug).toBeLessThanOrEqual(6)
      expect(related.every(r => r.category === tool.category), tool.slug).toBe(true)
    }
  })
})
