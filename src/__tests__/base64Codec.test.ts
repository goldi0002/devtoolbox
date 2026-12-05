import { describe, expect, it } from 'vitest'
import {
  bytesToBase64,
  bytesToUtf8,
  convertBase64,
  encodeText,
  formatBytes,
  formatSizeChange,
  looksLikeBase64,
  parseBase64,
  sniffFileKind,
} from '../utils/base64Codec'

const STD = { urlSafe: false, padding: true }

describe('encodeText', () => {
  it('encodes ASCII', () => expect(encodeText('Hello, World!', STD)).toBe('SGVsbG8sIFdvcmxkIQ=='))
  it('uses the URL-safe alphabet and can drop padding', () => {
    expect(encodeText('>>>???', { urlSafe: true, padding: true })).toBe('Pj4-Pz8_')
    expect(encodeText('a', { urlSafe: true, padding: false })).toBe('YQ')
    expect(encodeText('a', STD)).toBe('YQ==')
  })
  it('handles large inputs', () => {
    const big = new Uint8Array(200000).fill(65)
    expect(bytesToBase64(big, STD).length).toBe(Math.ceil(200000 / 3) * 4)
  })
})

describe('parseBase64', () => {
  const decode = (s: string) => {
    const r = parseBase64(s)
    return r.ok ? bytesToUtf8(r.bytes) : null
  }
  it('round-trips UTF-8 with emoji and accents', () => {
    const text = 'Héllo wörld 🚀 日本語'
    for (const urlSafe of [false, true]) {
      for (const padding of [false, true]) {
        expect(decode(encodeText(text, { urlSafe, padding }))).toBe(text)
      }
    }
  })
  it('accepts whitespace and data URIs', () => {
    expect(decode('SGVs\nbG8=')).toBe('Hello')
    const r = parseBase64('data:text/plain;base64,SGk=')
    expect(r.ok && r.mime).toBe('text/plain')
    expect(decode('data:text/plain;base64,SGk=')).toBe('Hi')
  })
  it('points at an illegal character', () => {
    const r = parseBase64('SGVs%G8=')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.message).toContain('"%" at position 5')
  })
  it('rejects bad lengths, misplaced and excess padding, mixed alphabets', () => {
    const msg = (s: string) => {
      const r = parseBase64(s)
      return r.ok ? '' : r.message
    }
    expect(msg('SGVsb')).toMatch(/Invalid length/)
    expect(msg('SG=Vs')).toMatch(/Padding/)
    expect(msg('SGVsbG8===')).toMatch(/Too much padding/)
    expect(msg('SGVsbA=')).toMatch(/multiple of 4/)
    expect(msg('a+b-')).toMatch(/Mixed/)
    expect(msg('   ')).toMatch(/Nothing/)
  })
})

describe('bytesToUtf8', () => {
  it('returns null for invalid UTF-8 and binary control bytes', () => {
    expect(bytesToUtf8(new Uint8Array([0xff, 0xfe]))).toBeNull()
    expect(bytesToUtf8(new Uint8Array([0x00, 0x01]))).toBeNull()
    expect(bytesToUtf8(new Uint8Array([0x68, 0x69, 0x0a]))).toBe('hi\n')
  })
})

describe('looksLikeBase64', () => {
  it('detects payloads but not prose', () => {
    expect(looksLikeBase64('SGVsbG8sIFdvcmxkIQ==')).toBe(true)
    expect(looksLikeBase64('Hello, World!')).toBe(false)
    expect(looksLikeBase64('short')).toBe(false)
  })
})

describe('helpers', () => {
  it('sniffs file kinds', () => {
    expect(sniffFileKind(new Uint8Array([0x89, 0x50, 0x4e, 0x47])).ext).toBe('png')
    expect(sniffFileKind(new Uint8Array([1, 2, 3])).ext).toBe('bin')
  })
  it('formats sizes', () => {
    expect(formatBytes(12)).toBe('12 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatSizeChange(3, 4)).toBe('+33%')
    expect(formatSizeChange(4, 3)).toBe('-25%')
    expect(formatSizeChange(0, 0)).toBe('0%')
  })
})

describe('convertBase64', () => {
  const options = { urlSafe: false, padding: true }
  it('round-trips text', () => {
    const enc = convertBase64({ mode: 'encode', text: 'héllo 🚀', options, dataUri: false })
    expect(enc.kind).toBe('ok')
    if (enc.kind !== 'ok') return
    expect(convertBase64({ mode: 'decode', text: enc.output, options, dataUri: false })).toMatchObject({ kind: 'ok', output: 'héllo 🚀' })
  })
  it('wraps a Data URI', () => {
    expect(convertBase64({ mode: 'encode', text: 'Hi', options, dataUri: true })).toMatchObject({ kind: 'ok', output: 'data:text/plain;base64,SGk=' })
  })
  it('reports empty and invalid input', () => {
    expect(convertBase64({ mode: 'decode', text: '  ', options, dataUri: false }).kind).toBe('empty')
    expect(convertBase64({ mode: 'decode', text: '%%%', options, dataUri: false }).kind).toBe('error')
  })
  it('flags binary payloads', () => {
    const r = convertBase64({ mode: 'decode', text: 'iVBORw0KGgo=', options, dataUri: false })
    expect(r.kind === 'ok' && r.binary?.file.ext).toBe('png')
  })
  it('encodes file bytes', () => {
    expect(convertBase64({ mode: 'encode', text: '', fileBytes: new Uint8Array([0xff, 0xfe]), options, dataUri: false })).toMatchObject({ kind: 'ok', output: '//4=' })
  })
})
