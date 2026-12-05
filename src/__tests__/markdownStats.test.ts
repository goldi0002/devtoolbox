import { describe, expect, it } from 'vitest'
import { formatReadingTime, htmlDownloadName, markdownStats } from '../utils/markdownStats'

describe('markdownStats', () => {
  it('returns zeros for an empty document', () => {
    expect(markdownStats('')).toEqual({ lines: 0, words: 0, characters: 0, readingMinutes: 0 })
  })

  it('counts lines, words and characters', () => {
    const s = markdownStats('# Title\r\n\r\nHello brave   world')
    expect(s.lines).toBe(3)
    expect(s.words).toBe(5)
    expect(s.characters).toBe(30)
  })

  it('rounds reading time at 200 wpm with a one minute floor', () => {
    expect(markdownStats('one two').readingMinutes).toBe(1)
    expect(markdownStats(Array(450).fill('w').join(' ')).readingMinutes).toBe(2)
  })

  it('treats whitespace only as zero words and zero minutes', () => {
    expect(markdownStats('  \n ').words).toBe(0)
    expect(markdownStats('  \n ').readingMinutes).toBe(0)
  })
})

describe('formatReadingTime', () => {
  it('formats minutes', () => {
    expect(formatReadingTime(0)).toBe('0 min')
    expect(formatReadingTime(3)).toBe('3 min')
  })
})

describe('htmlDownloadName', () => {
  it('slugifies the title', () => {
    expect(htmlDownloadName('Héllo, World! 2026')).toBe('hello-world-2026.html')
  })
  it('falls back to document', () => {
    expect(htmlDownloadName('')).toBe('document.html')
    expect(htmlDownloadName('???')).toBe('document.html')
  })
  it('limits the length', () => {
    expect(htmlDownloadName('a'.repeat(200)).length).toBeLessThanOrEqual(65)
  })
})
