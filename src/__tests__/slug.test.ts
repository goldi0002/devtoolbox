import { describe, expect, it } from 'vitest'
import { buildSlug } from '../utils/slug'

describe('buildSlug', () => {
  it('drops straight and curly apostrophes', () => {
    expect(buildSlug("Hello World It's 2026", 'kebab', true)).toBe('hello-world-its-2026')
    expect(buildSlug('Hello World It\u2019s 2026', 'kebab', true)).toBe('hello-world-its-2026')
    expect(buildSlug("Don't stop", 'snake', true)).toBe('dont_stop')
  })
  it('keeps other punctuation as separators', () => {
    expect(buildSlug('a.b, c/d', 'kebab', true)).toBe('a-b-c-d')
    expect(buildSlug('Tom & Jerry', 'kebab', true)).toBe('tom-and-jerry')
  })
  it('handles diacritics, numbers and edge separators', () => {
    expect(buildSlug('Café 42!', 'kebab', true)).toBe('cafe-42')
    expect(buildSlug('Café 42!', 'kebab', false)).toBe('cafe')
    expect(buildSlug("  '' ", 'kebab', true)).toBe('')
  })
})
