import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import UuidGenerator from '../components/tools/generate-tools/UuidGenerator'
import {
  DEFAULT_FORMAT,
  MAX_UUID_COUNT,
  clampUuidCount,
  formatUuid,
  formatUuidList,
  generateUuids,
  inspectUuid,
} from '../utils/uuidTool'

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const fixed = (size: number) => new Uint8Array(size).fill(0xff)

describe('clampUuidCount', () => {
  it('clamps to 1..1000 and handles junk', () => {
    expect(clampUuidCount(0)).toBe(1)
    expect(clampUuidCount(-5)).toBe(1)
    expect(clampUuidCount(5000)).toBe(MAX_UUID_COUNT)
    expect(clampUuidCount(Number.NaN)).toBe(1)
    expect(clampUuidCount(7.6)).toBe(8)
  })
})

describe('generateUuids', () => {
  it('makes unique v4 UUIDs with correct version and variant bits', () => {
    const ids = generateUuids('v4', 200)
    expect(ids).toHaveLength(200)
    expect(new Set(ids).size).toBe(200)
    ids.forEach(id => expect(id).toMatch(V4))
  })

  it('sets version/variant even for all-ones random input', () => {
    expect(generateUuids('v4', 1, { randomBytes: fixed })[0]).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff')
  })

  it('makes sorted v7 UUIDs that embed the timestamp', () => {
    const now = 1700000000123
    const ids = generateUuids('v7', 50, { nowMs: now })
    ids.forEach(id => expect(id).toMatch(V7))
    expect([...ids].sort()).toEqual(ids)
    const info = inspectUuid(ids[0])
    expect(info.timestampMs).toBe(now)
    expect(info.isoDate).toBe(new Date(now).toISOString())
  })

  it('makes nil and max UUIDs and caps the count', () => {
    expect(generateUuids('nil', 2)).toEqual(['00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000'])
    expect(generateUuids('max', 1)[0]).toBe('ffffffff-ffff-ffff-ffff-ffffffffffff')
    expect(generateUuids('v4', 99999)).toHaveLength(MAX_UUID_COUNT)
  })
})

describe('formatting', () => {
  const id = '3f2b8c1e-9d4a-4f6b-8a2e-5c7d9e1f0a3b'
  it('applies case, hyphens and wrappers', () => {
    expect(formatUuid(id, DEFAULT_FORMAT)).toBe(id)
    expect(formatUuid(id, { uppercase: true, hyphens: false, wrap: 'none' })).toBe('3F2B8C1E9D4A4F6B8A2E5C7D9E1F0A3B')
    expect(formatUuid(id, { ...DEFAULT_FORMAT, wrap: 'braces' })).toBe(`{${id}}`)
    expect(formatUuid(id, { ...DEFAULT_FORMAT, wrap: 'double' })).toBe(`"${id}"`)
    expect(formatUuid(id, { ...DEFAULT_FORMAT, wrap: 'single' })).toBe(`'${id}'`)
  })

  it('joins lists with each separator', () => {
    const list = [id, id]
    expect(formatUuidList([], DEFAULT_FORMAT, 'newline')).toBe('')
    expect(formatUuidList(list, DEFAULT_FORMAT, 'newline')).toBe(`${id}\n${id}`)
    expect(formatUuidList(list, DEFAULT_FORMAT, 'comma')).toBe(`${id}, ${id}`)
    expect(formatUuidList(list, DEFAULT_FORMAT, 'space')).toBe(`${id} ${id}`)
  })

  it('emits a valid JSON array and does not double-quote', () => {
    const out = formatUuidList([id], { ...DEFAULT_FORMAT, wrap: 'double' }, 'json')
    expect(JSON.parse(out)).toEqual([id])
  })
})

describe('inspectUuid', () => {
  it('rejects empty and malformed input', () => {
    expect(inspectUuid('').valid).toBe(false)
    expect(inspectUuid('not-a-uuid').error).toMatch(/Not a UUID/)
    expect(inspectUuid('3f2b8c1e-9d4a-4f6b-8a2e-5c7d9e1f0a3').valid).toBe(false)
  })

  it('reads a v4 UUID in several spellings', () => {
    for (const s of [
      '3F2B8C1E-9D4A-4F6B-8A2E-5C7D9E1F0A3B',
      '3f2b8c1e9d4a4f6b8a2e5c7d9e1f0a3b',
      '{3f2b8c1e-9d4a-4f6b-8a2e-5c7d9e1f0a3b}',
      '"3f2b8c1e-9d4a-4f6b-8a2e-5c7d9e1f0a3b"',
      'urn:uuid:3f2b8c1e-9d4a-4f6b-8a2e-5c7d9e1f0a3b',
    ]) {
      const r = inspectUuid(s)
      expect(r.valid).toBe(true)
      expect(r.version).toBe(4)
      expect(r.canonical).toBe('3f2b8c1e-9d4a-4f6b-8a2e-5c7d9e1f0a3b')
      expect(r.variantLabel).toContain('RFC 9562')
      expect(r.isoDate).toBeNull()
    }
  })

  it('decodes the v7 timestamp', () => {
    const r = inspectUuid('018f3b5e-7c1a-7b3e-9a2d-4f6c8e1b0a57')
    expect(r.version).toBe(7)
    expect(r.timestampMs).toBe(0x018f3b5e7c1a)
  })

  it('decodes the v1 timestamp (RFC 9562 test vector)', () => {
    const r = inspectUuid('c232ab00-9414-11ec-b3c8-9e6bdeced846')
    expect(r.version).toBe(1)
    expect(r.isoDate).toBe('2022-02-22T19:22:22.000Z')
  })

  it('decodes the v6 timestamp (RFC 9562 test vector)', () => {
    const r = inspectUuid('1ec9414c-232a-6b00-b3c8-9f6bdeced846')
    expect(r.version).toBe(6)
    expect(r.isoDate).toBe('2022-02-22T19:22:22.000Z')
  })

  it('recognises nil and max', () => {
    expect(inspectUuid('00000000-0000-0000-0000-000000000000').versionLabel).toMatch(/Nil/)
    expect(inspectUuid('FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF').versionLabel).toMatch(/Max/)
  })
})

describe('UuidGenerator markup', () => {
  it('renders an empty, deterministic first pass with labelled controls', () => {
    const render = () => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(UuidGenerator)))
    const html = render()
    expect(html).toBe(render())
    expect(html).toContain('No UUIDs yet')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('for="uuid-count"')
    expect(html).toContain('role="radiogroup"')
    expect(html).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-/)
  })
})
