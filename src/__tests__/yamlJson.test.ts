import { describe, expect, it } from 'vitest'
import YAML from 'yaml'
import {
  DEFAULT_OPTIONS,
  EXAMPLES,
  convertYamlJson,
  dataStats,
  describeError,
  describeValue,
  fileExtension,
  formatBytes,
  hasYaml11BooleanWords,
  ioStats,
  isExampleText,
  sortObjectKeys,
  type YamlJsonResult,
} from '../utils/yamlJson'

function ok(result: YamlJsonResult) {
  if (result.ok !== true) throw new Error(`expected ok, got ${JSON.stringify(result)}`)
  return result
}
function err(result: YamlJsonResult) {
  if (result.ok !== false) throw new Error('expected an error')
  return result.error
}

describe('YAML to JSON', () => {
  it('converts and counts', () => {
    const r = ok(convertYamlJson('yaml-to-json', 'a: 1\nb:\n  - x\n  - y: 2\n', DEFAULT_OPTIONS))
    expect(JSON.parse(r.output)).toEqual({ a: 1, b: ['x', { y: 2 }] })
    expect(r.summary).toBe('mapping with 2 top-level keys')
    expect(r.stats).toEqual({ keys: 3, depth: 3 })
    expect(r.notes[0]).toContain('YAML 1.2')
  })

  it('keeps the previous output format for a single document', () => {
    const text = 'name: api\nreplicas: 3\nports:\n  - 80\n  - 443'
    const r = ok(convertYamlJson('yaml-to-json', text, DEFAULT_OPTIONS))
    expect(r.output).toBe(JSON.stringify(YAML.parse(text), null, 2))
  })

  it('treats yes/no/on/off as strings (YAML 1.2)', () => {
    const r = ok(convertYamlJson('yaml-to-json', 'a: yes\nb: on\nc: true', DEFAULT_OPTIONS))
    expect(JSON.parse(r.output)).toEqual({ a: 'yes', b: 'on', c: true })
  })

  it('writes multiple documents as an array', () => {
    const r = ok(convertYamlJson('yaml-to-json', '---\na: 1\n---\nb: 2\n', DEFAULT_OPTIONS))
    expect(JSON.parse(r.output)).toEqual([{ a: 1 }, { b: 2 }])
    expect(r.documents).toBe(2)
    expect(r.summary).toBe('2 documents')
  })

  it('sorts keys and honours indentation', () => {
    const r = ok(convertYamlJson('yaml-to-json', 'b: 1\na: {d: 1, c: 2}', { ...DEFAULT_OPTIONS, sortKeys: true, indent: 4 }))
    expect(r.output).toBe('{\n    "a": {\n        "c": 2,\n        "d": 1\n    },\n    "b": 1\n}')
  })

  it('reports empty input', () => {
    expect(convertYamlJson('yaml-to-json', '  \n', DEFAULT_OPTIONS)).toEqual({ ok: 'empty' })
  })

  it('locates tab indentation with a hint and excerpt', () => {
    const e = err(convertYamlJson('yaml-to-json', 'a:\n\tb: 1', DEFAULT_OPTIONS))
    expect(e.line).toBe(2)
    expect(e.column).toBe(1)
    expect(e.hint).toMatch(/tab/i)
    expect(e.excerpt).toBe('→b: 1')
    expect(describeError(e, 'YAML')).toMatch(/^Invalid YAML at line 2, column 1:/)
  })

  it('explains duplicate keys and bad indentation', () => {
    expect(err(convertYamlJson('yaml-to-json', 'a: 1\na: 2', DEFAULT_OPTIONS)).hint).toMatch(/twice/)
    const bad = err(convertYamlJson('yaml-to-json', 'a:\n  b: 1\n c: 2', DEFAULT_OPTIONS))
    expect(bad.line).toBe(3)
    expect(bad.hint).toMatch(/same column/)
  })

  it('does not throw on an unresolved alias', () => {
    const e = err(convertYamlJson('yaml-to-json', 'a: &x 1\nb: *y', DEFAULT_OPTIONS))
    expect(e.message.length).toBeGreaterThan(0)
  })
})

describe('JSON to YAML', () => {
  it('matches YAML.stringify for the default options', () => {
    const value = { a: 1, b: [true, null], c: { d: 'x' } }
    const r = ok(convertYamlJson('json-to-yaml', JSON.stringify(value), DEFAULT_OPTIONS))
    expect(r.output).toBe(YAML.stringify(value, { indent: 2 }))
    expect(YAML.parse(r.output)).toEqual(value)
  })

  it('alphabetizes keys (it used to be ignored in this direction)', () => {
    const r = ok(convertYamlJson('json-to-yaml', '{"b":1,"a":{"z":1,"y":2}}', { ...DEFAULT_OPTIONS, sortKeys: true }))
    expect(r.output).toBe('a:\n  y: 2\n  z: 1\nb: 1\n')
  })

  it('supports flow style and quoting and round-trips', () => {
    const json = '{"name":"ada","n":[1,2],"flag":"yes"}'
    const flow = ok(convertYamlJson('json-to-yaml', json, { ...DEFAULT_OPTIONS, style: 'flow' }))
    expect(flow.output).toContain('{ name')
    expect(YAML.parse(flow.output)).toEqual(JSON.parse(json))
    const quoted = ok(convertYamlJson('json-to-yaml', json, { ...DEFAULT_OPTIONS, quoteStrings: true }))
    expect(quoted.output).toContain('name: "ada"')
    expect(quoted.output).toContain('flag: "yes"')
    expect(YAML.parse(quoted.output)).toEqual(JSON.parse(json))
  })

  it('warns about unquoted yes/no strings', () => {
    const r = ok(convertYamlJson('json-to-yaml', '{"a":"no"}', DEFAULT_OPTIONS))
    expect(r.notes.join(' ')).toMatch(/YAML 1\.1/)
    expect(ok(convertYamlJson('json-to-yaml', '{"a":"no"}', { ...DEFAULT_OPTIONS, quoteStrings: true })).notes).toEqual([])
  })

  it('reports JSON errors with line and column', () => {
    const e = err(convertYamlJson('json-to-yaml', '{\n  "a": 1,\n}', DEFAULT_OPTIONS))
    expect(e.line).toBe(3)
    expect(e.hint).toMatch(/trailing comma/)
  })

  it('round-trips every example', () => {
    for (const ex of EXAMPLES) {
      const first = ok(convertYamlJson(ex.direction, ex.text, DEFAULT_OPTIONS))
      const back = ok(convertYamlJson(ex.direction === 'yaml-to-json' ? 'json-to-yaml' : 'yaml-to-json', first.output, DEFAULT_OPTIONS))
      const a = ex.direction === 'yaml-to-json' ? YAML.parse(ex.text) : JSON.parse(ex.text)
      const b = ex.direction === 'yaml-to-json' ? YAML.parse(back.output) : JSON.parse(back.output)
      expect(b).toEqual(a)
    }
  })
})

describe('helpers', () => {
  it('computes stats and descriptions', () => {
    expect(dataStats('x')).toEqual({ keys: 0, depth: 0 })
    expect(dataStats([[1]])).toEqual({ keys: 0, depth: 2 })
    expect(describeValue([1, 2])).toBe('sequence of 2 items')
    expect(describeValue({ a: 1 })).toBe('mapping with 1 top-level key')
    expect(describeValue(null)).toBe('empty document (null)')
  })
  it('sorts nested keys without reordering arrays', () => {
    expect(JSON.stringify(sortObjectKeys({ b: [{ z: 1, a: 2 }, 1], a: 1 }))).toBe('{"a":1,"b":[{"a":2,"z":1},1]}')
  })
  it('measures sizes in bytes and lines', () => {
    expect(ioStats('é\n', 'abc')).toEqual({ inputBytes: 3, outputBytes: 3, inputLines: 1, outputLines: 1 })
    expect(formatBytes(2048)).toBe('2.0 KB')
  })
  it('detects 1.1 boolean words, extension and examples', () => {
    expect(hasYaml11BooleanWords('a: yes')).toBe(true)
    expect(hasYaml11BooleanWords('a: yesterday')).toBe(false)
    expect(fileExtension('yaml-to-json')).toBe('json')
    expect(fileExtension('json-to-yaml')).toBe('yaml')
    expect(isExampleText(EXAMPLES[0].text)).toBe(true)
    expect(isExampleText('x')).toBe(false)
  })
})
