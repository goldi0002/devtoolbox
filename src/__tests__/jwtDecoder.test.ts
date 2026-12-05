import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import JwtDecoder from '../components/tools/auth-tools/JwtDecoder'
import {
  SAMPLE_JWT,
  SAMPLE_SECRET,
  buildClaimRows,
  decodeJwt,
  formatRelative,
  formatUtc,
  getTokenStatus,
  lifetimePercent,
  summarizeStatus,
  verifyHmac,
} from '../utils/jwtDecoder'

const b64 = (o: unknown) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')

describe('decodeJwt', () => {
  it('decodes the sample token', () => {
    const r = decodeJwt(SAMPLE_JWT)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value.header).toEqual({ alg: 'HS256', typ: 'JWT' })
      expect(r.value.payload.sub).toBe('user_123')
    }
  })
  it('decodes UTF-8 payloads', () => {
    const r = decodeJwt(`${b64({ alg: 'none' })}.${b64({ name: 'Zoë 日本' })}.`)
    expect(r.ok && r.value.payload.name).toBe('Zoë 日本')
  })
  it('reports empty, segment count, base64, json and non-object errors', () => {
    expect(decodeJwt('  ')).toMatchObject({ ok: false, error: { code: 'empty' } })
    expect(decodeJwt('a.b')).toMatchObject({ ok: false, error: { code: 'segments' } })
    expect(decodeJwt('a.b.c.d')).toMatchObject({ ok: false, error: { code: 'segments' } })
    expect(decodeJwt('!!!.e30.x')).toMatchObject({ ok: false, error: { code: 'base64', part: 'header' } })
    expect(decodeJwt(`${b64('{nope')}.e30.x`)).toMatchObject({ ok: false, error: { code: 'json', part: 'header' } })
    expect(decodeJwt(`e30.${b64('[1]')}.x`)).toMatchObject({ ok: false, error: { code: 'not-object', part: 'payload' } })
    expect(decodeJwt('e30.e30.a+b')).toMatchObject({ ok: false, error: { code: 'base64', part: 'signature' } })
  })
})

describe('time helpers', () => {
  it('formats relative times', () => {
    expect(formatRelative(1000 + 7200, 1000)).toBe('in 2 h')
    expect(formatRelative(1000 - 3 * 86400, 1000)).toBe('3 days ago')
    expect(formatRelative(1000 + 90, 1000)).toBe('in 1 minute')
    expect(formatRelative(1002, 1000)).toBe('just now')
  })
  it('formats UTC dates', () => {
    expect(formatUtc(1700000000)).toBe('2023-11-14 22:13:20 UTC')
  })
  it('computes status', () => {
    expect(getTokenStatus({ exp: 100 }, 200)).toBe('expired')
    expect(getTokenStatus({ nbf: 300, exp: 400 }, 200)).toBe('not-yet-valid')
    expect(getTokenStatus({ nbf: 100, exp: 400 }, 200)).toBe('valid')
    expect(getTokenStatus({}, 200)).toBe('no-expiry')
    expect(summarizeStatus({ exp: 100 }, 100 + 3 * 86400).detail).toBe('Expired 3 days ago')
    expect(summarizeStatus({ exp: 200 + 7200 }, 200).detail).toBe('Expires in 2 h')
  })
  it('computes lifetime percent', () => {
    expect(lifetimePercent({ iat: 0, exp: 100 }, 50)).toBe(50)
    expect(lifetimePercent({ iat: 0, exp: 100 }, 500)).toBe(100)
    expect(lifetimePercent({ exp: 100 }, 50)).toBeNull()
  })
  it('builds claim rows without relative times before mount', () => {
    const rows = buildClaimRows({ alg: 'HS256', typ: 'JWT' }, { iss: 'me', aud: ['a', 'b'], exp: 100 }, null)
    expect(rows.map(r => r.key)).toEqual(['alg', 'typ', 'iss', 'aud', 'exp'])
    expect(rows.find(r => r.key === 'aud')?.value).toBe('a, b')
    expect(rows.find(r => r.key === 'exp')?.relative).toBeUndefined()
  })
})

describe('verifyHmac', () => {
  it('verifies the sample token and rejects a wrong secret', async () => {
    expect(await verifyHmac(SAMPLE_JWT, SAMPLE_SECRET, 'HS256')).toBe('valid')
    expect(await verifyHmac(SAMPLE_JWT, 'wrong', 'HS256')).toBe('invalid')
    expect(await verifyHmac(SAMPLE_JWT, '', 'HS256')).toBe('idle')
  })
  it('flags non-HMAC algorithms as unsupported', async () => {
    expect(await verifyHmac(SAMPLE_JWT, 'x', 'RS256')).toBe('unsupported')
  })
})

describe('JwtDecoder markup', () => {
  it('renders an empty state with a labelled input and the verification notice', () => {
    const html = renderToStaticMarkup(createElement(JwtDecoder))
    expect(html).toContain('Paste JWT Token')
    expect(html).toContain('Load sample token')
    expect(html).toContain('Decoding is not verification')
  })
})
