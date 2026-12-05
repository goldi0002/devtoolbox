import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { assessScanReliability, parseHexColor, type ScanReliabilityInput } from '../utils/qrScanReliability'
import QrScanHint from '../components/tools/generate-tools/QrScanHint'

const base: ScanReliabilityInput = {
  fgColor: '#000000',
  bgColor: '#ffffff',
  transparentBg: false,
  margin: 4,
  errorLevel: 'M',
  hasLogo: false,
  payloadLength: 30,
}

const ids = (o: Partial<ScanReliabilityInput>) => assessScanReliability({ ...base, ...o }).issues.map((i) => i.id)

describe('parseHexColor', () => {
  it('parses 3 and 6 digit hex', () => {
    expect(parseHexColor('#fff')).toEqual([255, 255, 255])
    expect(parseHexColor('1e90ff')).toEqual([30, 144, 255])
  })
  it('rejects junk', () => {
    expect(parseHexColor('red')).toBeNull()
    expect(parseHexColor('#12')).toBeNull()
  })
})

describe('assessScanReliability', () => {
  it('rates the defaults as good', () => {
    const r = assessScanReliability(base)
    expect(r.level).toBe('good')
    expect(r.issues).toEqual([])
    expect(r.contrast).toBeCloseTo(21, 0)
  })
  it('flags low contrast as poor', () => {
    const r = assessScanReliability({ ...base, fgColor: '#cccccc' })
    expect(r.level).toBe('poor')
    expect(r.issues[0].message).toMatch(/Low contrast/)
  })
  it('flags moderate contrast as a warning', () => {
    const r = assessScanReliability({ ...base, fgColor: '#8a8a8a' })
    expect(r.level).toBe('warn')
  })
  it('flags inverted codes', () => {
    expect(ids({ fgColor: '#ffffff', bgColor: '#000000' })).toContain('inverted')
  })
  it('flags small quiet zones', () => {
    expect(assessScanReliability({ ...base, margin: 1 }).level).toBe('poor')
    expect(assessScanReliability({ ...base, margin: 3 }).level).toBe('warn')
    expect(ids({ margin: 4 })).not.toContain('quiet-zone')
  })
  it('flags transparent backgrounds without a contrast value', () => {
    const r = assessScanReliability({ ...base, transparentBg: true, bgColor: 'nonsense' })
    expect(r.contrast).toBeNull()
    expect(r.level).toBe('warn')
  })
  it('handles invalid colours', () => {
    expect(ids({ fgColor: 'zzz' })).toContain('color-invalid')
  })
  it('notes long payloads, low ECC and logos as tips only', () => {
    expect(assessScanReliability({ ...base, payloadLength: 500 }).level).toBe('good')
    expect(assessScanReliability({ ...base, payloadLength: 2000 }).level).toBe('warn')
    expect(ids({ errorLevel: 'L' })).toContain('ecc-low')
    expect(ids({ hasLogo: true, errorLevel: 'L' })).toEqual(['logo'])
  })
})

describe('QrScanHint markup', () => {
  it('renders level, icon-free text label and issues', () => {
    const html = renderToStaticMarkup(createElement(QrScanHint, { result: assessScanReliability({ ...base, fgColor: '#dddddd' }) }))
    expect(html).toContain('data-level="poor"')
    expect(html).toContain('Scan reliability: likely to fail')
    expect(html).toContain('Low contrast')
    expect(html).toContain('aria-live="polite"')
  })
})
