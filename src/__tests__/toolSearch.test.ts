import { describe, expect, it } from 'vitest'
import { matchesToolQuery, scoreToolQuery, tokenizeQuery } from '../utils/toolSearch'
import type { NavTool } from '../tools/tool-meta'

const sampleTools: NavTool[] = [
  {
    slug: 'json-formatter',
    name: 'JSON Formatter & Validator',
    description: 'Format and validate JSON payloads.',
    category: 'json-tools',
    tag: 'JSON',
    keywords: ['beautify json', 'pretty print'],
  },
  {
    slug: 'jwt',
    name: 'JWT Decoder',
    description: 'Decode JSON Web Tokens locally.',
    category: 'auth-tools',
    tag: 'auth',
    keywords: ['bearer token', 'claims'],
  },
  {
    slug: 'css-grid-generator',
    name: 'CSS Grid Generator',
    description: 'Build responsive CSS Grid layouts visually.',
    category: 'web-tools',
    tag: 'CSS',
    keywords: ['tailwind grid', 'holy grail'],
  },
]

describe('toolSearch', () => {
  it('tokenizes whitespace-delimited queries', () => {
    expect(tokenizeQuery('  JSON   Format ')).toEqual(['json', 'format'])
  })

  it('matches non-adjacent multi-word queries across fields and keywords', () => {
    expect(matchesToolQuery(sampleTools[1], 'decode jwt')).toBe(true)
    expect(matchesToolQuery(sampleTools[0], 'json pretty')).toBe(true)
    expect(matchesToolQuery(sampleTools[2], 'tailwind layout')).toBe(true)
    expect(matchesToolQuery(sampleTools[0], 'yaml parser')).toBe(false)
  })

  it('ranks exact and prefix name matches above keyword matches', () => {
    const exact = scoreToolQuery(sampleTools[1], 'jwt')
    const keyword = scoreToolQuery(sampleTools[0], 'json')
    const nonMatch = scoreToolQuery(sampleTools[2], 'jwt')
    expect(exact).toBeGreaterThan(nonMatch)
    expect(nonMatch).toBe(0)
    expect(keyword).toBeGreaterThan(scoreToolQuery(sampleTools[1], 'json'))
  })
})
