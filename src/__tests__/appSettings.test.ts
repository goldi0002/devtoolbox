import { describe, expect, it } from 'vitest'
import { SAMPLE_APPSETTINGS, formatAppSettings, parseJsonc, toEnvironmentVariables, validateAppSettings } from '../utils/appSettings'
import { APPSETTINGS_VALIDATOR_META } from '../tools/meta/appsettings-validator'

const errors = (text: string) => validateAppSettings(text).findings.filter(f => f.severity === 'error')
const warnings = (text: string) => validateAppSettings(text).findings.filter(f => f.severity === 'warning')

describe('parseJsonc', () => {
  it('accepts comments and trailing commas', () => {
    const r = parseJsonc('{ // c\n "a": 1, /* b */ "b": [1,2,], }')
    expect(r.hasComments).toBe(true)
  })

  it('reports the position of a syntax error', () => {
    const report = validateAppSettings('{\n  "A": 1\n  "B": 2\n}')
    expect(report.ok).toBe(false)
    expect(report.findings[0].line).toBe(3)
    expect(report.findings[0].message).toMatch(/missing comma/)
  })
})

describe('validateAppSettings', () => {
  it('the sample loads and has the expected findings', () => {
    const r = validateAppSettings(SAMPLE_APPSETTINGS)
    expect(r.ok).toBe(true)
    expect(r.hasComments).toBe(true)
    expect(r.findings.some(f => f.severity === 'warning' && f.key === 'ConnectionStrings:Default')).toBe(true)
  })

  it('finds duplicate keys, also across case', () => {
    expect(errors('{"A":1,"a":2}')).toHaveLength(1)
    expect(errors('{"S":{"X":1},"s":{"X":2}}')[0].message).toMatch(/Duplicate key "S:X"/)
    expect(errors('{"S":{"X":1},"s":{"Y":2}}')).toHaveLength(0)
    expect(warnings('{"S":{"X":1},"s":{"Y":2}}')[0].message).toMatch(/same section/)
  })

  it('finds a duplicate between a key with a colon and a nested key', () => {
    expect(errors('{"A:B":1,"A":{"B":2}}')).toHaveLength(1)
  })

  it('checks log levels', () => {
    for (const ok of ['Information', 'information', 'Warning', 'None', '2']) {
      expect(errors(`{"Logging":{"LogLevel":{"Default":"${ok}"}}}`), ok).toHaveLength(0)
    }
    for (const bad of ['Info', 'Warn', 'Verbose']) {
      expect(errors(`{"Logging":{"LogLevel":{"Default":"${bad}"}}}`), bad).toHaveLength(1)
    }
    expect(errors('{"Logging":{"Console":{"LogLevel":{"Default":"Info"}}}}')).toHaveLength(1)
  })

  it('checks Kestrel endpoint URLs', () => {
    expect(errors('{"Kestrel":{"Endpoints":{"Http":{"Url":"localhost:5000"}}}}')).toHaveLength(1)
    expect(errors('{"Kestrel":{"Endpoints":{"Http":{"Url":"http://*:5000"}}}}')).toHaveLength(0)
  })

  it('warns about secrets but not empty placeholders', () => {
    expect(warnings('{"Jwt":{"Secret":"abc123"}}')).toHaveLength(1)
    expect(warnings('{"Stripe":{"ApiKey":"sk_live_x"}}')).toHaveLength(1)
    expect(warnings('{"Jwt":{"Secret":""}}')).toHaveLength(0)
  })

  it('flags a root that is not an object', () => {
    expect(validateAppSettings('[1,2]').ok).toBe(false)
  })
})

describe('output', () => {
  it('flattens like IConfiguration and writes environment variables', () => {
    const r = validateAppSettings('{"Logging":{"LogLevel":{"Default":"Information"}},"Hosts":["a","b"],"On":true,"N":null}')
    expect(r.entries.map(e => `${e.key}=${e.value}`)).toEqual(['Logging:LogLevel:Default=Information', 'Hosts:0=a', 'Hosts:1=b', 'On=True', 'N='])
    expect(toEnvironmentVariables(r.entries).split('\n')[0]).toBe('Logging__LogLevel__Default=Information')
  })

  it('formats with the chosen indent', () => {
    const r = validateAppSettings('{"a":{"b":1},}')
    expect(formatAppSettings(r.value!, 4)).toBe('{\n    "a": {\n        "b": 1\n    }\n}\n')
  })
})

describe('tool page content', () => {
  it('the example lists the findings the validator reports', () => {
    const ex = APPSETTINGS_VALIDATOR_META.guide!.example!
    const label = { error: 'Error', warning: 'Warning', info: 'Note' }
    const lines = validateAppSettings(ex.input).findings.map(f => `${label[f.severity]} (line ${f.line}): ${f.message}`)
    expect(lines.join('\n')).toBe(ex.output)
  })
})
