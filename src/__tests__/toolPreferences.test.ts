import { describe, it, expect } from 'vitest'
import { sameList } from '../hooks/useToolPreferences'

describe('sameList', () => {
  it('matches lists with the same items in the same order', () => {
    expect(sameList([], [])).toBe(true)
    expect(sameList(['base64', 'uuid'], ['base64', 'uuid'])).toBe(true)
  })

  it('treats order, length and content changes as different', () => {
    expect(sameList(['base64', 'uuid'], ['uuid', 'base64'])).toBe(false)
    expect(sameList(['base64'], ['base64', 'uuid'])).toBe(false)
    expect(sameList(['base64'], ['uuid'])).toBe(false)
  })
})
