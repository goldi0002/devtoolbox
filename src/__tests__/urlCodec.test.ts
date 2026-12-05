import { describe, expect, it } from 'vitest'
import {
  convertUrl,
  decodeUrlText,
  encodeUrlText,
  formatSignedPercent,
  looksDoubleEncoded,
  looksPercentEncoded,
  URL_EXAMPLES,
} from '../utils/urlCodec'

const ok = (r: ReturnType<typeof convertUrl>) => {
  if (r.kind !== 'ok') throw new Error(`expected ok, got ${r.kind}`)
  return r
}

describe('encodeUrlText', () => {
  it('matches encodeURIComponent and encodeURI', () => {
    const text = "a b&c=d/é?#[]@!$'()*+,;:~-_. 日本語 🚀 100%"
    expect(ok(encodeUrlText(text, 'component', false)).output).toBe(encodeURIComponent(text))
    expect(ok(encodeUrlText(text, 'full', false)).output).toBe(encodeURI(text))
  })
  it('uses + for spaces and escapes a literal + in form mode', () => {
    expect(ok(encodeUrlText('a b+c', 'component', true)).output).toBe('a+b%2Bc')
    expect(ok(encodeUrlText('a b+c', 'full', true)).output).toBe('a+b%2Bc')
  })
  it('counts escaped characters and byte sequences', () => {
    const r = ok(encodeUrlText('é a', 'component', false))
    expect(r.output).toBe('%C3%A9%20a')
    expect(r.changedChars).toBe(2)
    expect(r.percentSequences).toBe(3)
  })
  it('splits output into changed and unchanged segments', () => {
    const r = ok(encodeUrlText('a b', 'component', false))
    expect(r.segments).toEqual([
      { text: 'a', changed: false },
      { text: '%20', changed: true },
      { text: 'b', changed: false },
    ])
  })
  it('reports a lone surrogate instead of throwing', () => {
    const r = encodeUrlText('ok\uD800', 'component', false)
    expect(r.kind).toBe('error')
    if (r.kind === 'error') expect(r.offset).toBe(2)
  })
})

describe('decodeUrlText', () => {
  it('decodes UTF-8 escapes', () => {
    expect(ok(decodeUrlText('a%20b%26c%3Dd%2F%C3%A9', false)).output).toBe('a b&c=d/é')
    expect(ok(decodeUrlText('%F0%9F%9A%80', false)).output).toBe('🚀')
  })
  it('leaves + alone unless form decoding is on', () => {
    expect(ok(decodeUrlText('a+b', false)).output).toBe('a+b')
    expect(ok(decodeUrlText('a+b%2B', true)).output).toBe('a b+')
  })
  it('points at a truncated escape with its offset', () => {
    const r = decodeUrlText('%E0%A4%A', false)
    expect(r).toMatchObject({ kind: 'error', offset: 6, sequence: '%A' })
    if (r.kind === 'error') expect(r.message).toContain('offset 6')
    expect(decodeUrlText('100%', false)).toMatchObject({ kind: 'error', offset: 3, sequence: '%' })
    expect(decodeUrlText('a%zzb', false)).toMatchObject({ kind: 'error', offset: 1, sequence: '%zz' })
  })
  it('flags escapes that are not valid UTF-8', () => {
    expect(decodeUrlText('ok%E0%A4', false)).toMatchObject({ kind: 'error', title: 'Not valid UTF-8', offset: 2 })
    expect(decodeUrlText('%FF', false).kind).toBe('error')
  })
  it('tracks decoded segments and counts', () => {
    const r = ok(decodeUrlText('x%20y', false))
    expect(r.segments.map((s) => s.changed)).toEqual([false, true, false])
    expect(r.percentSequences).toBe(1)
    expect(r.changedChars).toBe(1)
  })
  it('round-trips with the encoder', () => {
    const text = 'Héllo wörld? a=b&c=d+e 日本語 🚀'
    for (const plus of [false, true]) {
      const enc = ok(encodeUrlText(text, 'component', plus)).output
      expect(ok(decodeUrlText(enc, plus)).output).toBe(text)
    }
  })
})

describe('helpers', () => {
  it('convertUrl treats empty text as empty', () => {
    expect(convertUrl({ mode: 'encode', text: '', scope: 'component', plusAsSpace: false }).kind).toBe('empty')
  })
  it('detects encoded text', () => {
    expect(looksPercentEncoded('a%20b')).toBe(true)
    expect(looksPercentEncoded('100%')).toBe(false)
    expect(looksDoubleEncoded('a%2520b')).toBe(true)
  })
  it('formats size change', () => {
    expect(formatSignedPercent(10, 15)).toBe('+50%')
    expect(formatSignedPercent(0, 0)).toBe('0%')
  })
  it('every example converts without error', () => {
    for (const ex of URL_EXAMPLES) expect(convertUrl(ex).kind).toBe('ok')
  })
})
