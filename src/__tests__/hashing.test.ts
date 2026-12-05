import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import HashGenerator from '../components/tools/crypto-tools/SHA256'
import {
  compareExpected,
  digestAll,
  digestsToText,
  formatBytes,
  formatDigest,
  formatDuration,
  hexToBase64,
  normalizeExpected,
} from '../utils/hashing'

const HELLO_256 = '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824'
const enc = (s: string) => new TextEncoder().encode(s)

describe('digestAll', () => {
  it('computes known digests of "hello"', async () => {
    const d = await digestAll(enc('hello'))
    expect(d['SHA-1']).toBe('aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d')
    expect(d['SHA-256']).toBe(HELLO_256)
    expect(d['SHA-384']).toHaveLength(96)
    expect(d['SHA-512']).toHaveLength(128)
  })
  it('hashes empty ArrayBuffers', async () => {
    const d = await digestAll(new ArrayBuffer(0))
    expect(d['SHA-256']).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })
})

describe('formatting', () => {
  it('formats digests', () => {
    expect(formatDigest('abcdef', 'HEX')).toBe('ABCDEF')
    expect(formatDigest('ABCDEF', 'hex')).toBe('abcdef')
    expect(formatDigest(HELLO_256, 'base64')).toBe('LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=')
    expect(hexToBase64('00ff')).toBe('AP8=')
  })
  it('formats sizes and durations', () => {
    expect(formatBytes(5)).toBe('5 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB')
    expect(formatDuration(0.2)).toBe('<1 ms')
    expect(formatDuration(12.4)).toBe('12 ms')
    expect(formatDuration(1500)).toBe('1.50 s')
  })
  it('joins digests for copy all', async () => {
    const text = digestsToText(await digestAll(enc('hello')), 'hex')
    expect(text.split('\n')).toHaveLength(4)
    expect(text).toContain(`SHA-256: ${HELLO_256}`)
  })
})

describe('normalizeExpected', () => {
  it('strips prefixes, 0x, colons and filenames', () => {
    expect(normalizeExpected(`  sha256:${HELLO_256}\n`)).toBe(HELLO_256)
    expect(normalizeExpected('0xABCD')).toBe('ABCD')
    expect(normalizeExpected('AA:BB:cc')).toBe('AABBcc')
    expect(normalizeExpected(`${HELLO_256}  hello.txt`)).toBe(HELLO_256)
  })
})

describe('compareExpected', () => {
  it('reports empty, match (any case or Base64) and mismatch', async () => {
    const d = await digestAll(enc('hello'))
    expect(compareExpected('  ', d)).toEqual({ status: 'empty' })
    expect(compareExpected(HELLO_256.toUpperCase(), d)).toEqual({ status: 'match', algorithm: 'SHA-256' })
    expect(compareExpected('LPJNul+wow4m6DsqxbninhsWHlwfp0JecwQzYpOLmCQ=', d)).toEqual({ status: 'match', algorithm: 'SHA-256' })
    expect(compareExpected(d['SHA-1'], d)).toEqual({ status: 'match', algorithm: 'SHA-1' })
    expect(compareExpected('0'.repeat(64), d)).toMatchObject({ status: 'mismatch', likely: 'SHA-256' })
    expect(compareExpected('nonsense', d)).toMatchObject({ status: 'mismatch', likely: null })
    expect(compareExpected(HELLO_256, null).status).toBe('mismatch')
  })
})

describe('HashGenerator markup', () => {
  it('server-renders the empty state without digests', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(HashGenerator)))
    expect(html).toContain('Hash an example')
    expect(html).toContain('aria-live="polite"')
    expect(html).not.toContain(HELLO_256)
  })
})
