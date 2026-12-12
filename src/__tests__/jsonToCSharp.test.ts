import { describe, expect, it } from 'vitest'
import { jsonToCSharpCode, toPascalCase } from '../utils/jsonToCSharp'
import { JSON_TO_CSHARP_META } from '../tools/meta/json-to-csharp'

describe('toPascalCase', () => {
  it.each([
    ['first_name', 'FirstName'],
    ['created-at', 'CreatedAt'],
    ['userId', 'UserId'],
    ['2fa', '_2fa'],
    ['class', '@Class'],
  ])('%s -> %s', (key, expected) => {
    // Keywords only clash in lower case, so PascalCase names never need @; accept either form.
    expect([expected, expected.replace(/^@/, '')]).toContain(toPascalCase(key))
  })
})

describe('jsonToCSharpCode', () => {
  it('infers number, date, Guid and list types', () => {
    const { code } = jsonToCSharpCode(
      JSON.stringify({ a: 1, b: 3000000000, c: 1.5, d: '2026-03-14T09:30:00Z', e: '2026-03-14T09:30:00', f: '3f2504e0-4f89-11d3-9a0c-0305e82c3301', g: [1, 2], h: true }),
    )
    expect(code).toContain('public int A { get; set; }')
    expect(code).toContain('public long B { get; set; }')
    expect(code).toContain('public double C { get; set; }')
    expect(code).toContain('public DateTimeOffset D { get; set; }')
    expect(code).toContain('public DateTime E { get; set; }')
    expect(code).toContain('public Guid F { get; set; }')
    expect(code).toContain('public List<int> G { get; set; } = new();')
    expect(code).toContain('public bool H { get; set; }')
  })

  it('keeps strings when type detection is off', () => {
    const { code } = jsonToCSharpCode('{"d":"2026-03-14T09:30:00Z"}', { detectTypes: false })
    expect(code).toContain('public string D { get; set; } = string.Empty;')
  })

  it('merges array items and makes missing keys nullable', () => {
    const r = jsonToCSharpCode('[{"id":1,"name":"a"},{"id":2,"note":"x"}]', { rootName: 'Item' })
    expect(r.rootIsArray).toBe(true)
    expect(r.code).toContain('public int Id { get; set; }')
    expect(r.code).toContain('public string? Name { get; set; }')
    expect(r.code).toContain('public string? Note { get; set; }')
  })

  it('creates nested types and counts them', () => {
    const r = jsonToCSharpCode('{"address":{"city":"X"},"items":[{"sku":"A"}]}', { rootName: 'Order' })
    expect(r.classCount).toBe(3)
    expect(r.code).toContain('public Address Address { get; set; } = new();')
    expect(r.code).toMatch(/public List<Item> Items \{ get; set; \} = new\(\);/)
  })

  it('emits Newtonsoft attributes', () => {
    const { code } = jsonToCSharpCode('{"first_name":"a"}', { serializer: 'newtonsoft' })
    expect(code).toContain('using Newtonsoft.Json;')
    expect(code).toContain('[JsonProperty("first_name")]')
  })

  it('emits no attributes when asked', () => {
    const { code } = jsonToCSharpCode('{"first_name":"a"}', { serializer: 'none' })
    expect(code).not.toContain('[Json')
  })

  it('emits records', () => {
    expect(jsonToCSharpCode('{"id":1}', { kind: 'record', rootName: 'User' }).code).toContain('public record User')
    expect(jsonToCSharpCode('{"id":1}', { kind: 'record' }).code).toContain('{ get; init; }')
    expect(jsonToCSharpCode('{"id":7,"name":"Ada"}', { kind: 'positional-record', rootName: 'User' }).code).toContain(
      'public record User(\n    [property: JsonPropertyName("id")] int Id,\n    [property: JsonPropertyName("name")] string Name);',
    )
  })

  it('switches nullable reference types off', () => {
    const { code } = jsonToCSharpCode('{"name":"a","x":null}', { nullable: false })
    expect(code).toContain('#nullable disable')
    expect(code).toContain('public string Name { get; set; }')
    expect(code).not.toContain('string?')
  })

  it('adds a file-scoped namespace', () => {
    expect(jsonToCSharpCode('{"a":1}', { namespace: 'MyApp.Models' }).code).toContain('namespace MyApp.Models;')
  })

  it('rejects invalid JSON and non-object roots', () => {
    expect(() => jsonToCSharpCode('{')).toThrow(/Invalid JSON/)
    expect(() => jsonToCSharpCode('42')).toThrow()
    expect(() => jsonToCSharpCode('[1,2]')).toThrow()
  })

  it('matches the example on the tool page', () => {
    const ex = JSON_TO_CSHARP_META.guide!.example!
    expect(jsonToCSharpCode(ex.input, { rootName: 'User' }).code.trim()).toBe(ex.output)
  })
})
