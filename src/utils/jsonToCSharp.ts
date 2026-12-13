/**
 * JSON to C# classes or records, with nullable reference types and
 * System.Text.Json or Newtonsoft.Json attributes. Pure functions.
 */

export type CSharpKind = 'class' | 'record' | 'positional-record'
export type CSharpSerializer = 'system-text-json' | 'newtonsoft' | 'none'

export interface CSharpOptions {
  rootName: string
  kind: CSharpKind
  serializer: CSharpSerializer
  /** Emit nullable reference types (`string?`) and initializers for non-null references. */
  nullable: boolean
  /** Map ISO 8601 strings to DateTime/DateTimeOffset and GUID strings to Guid. */
  detectTypes: boolean
  /** File-scoped namespace; empty for none. */
  namespace: string
}

export const DEFAULT_CSHARP_OPTIONS: CSharpOptions = {
  rootName: 'Root',
  kind: 'class',
  serializer: 'system-text-json',
  nullable: true,
  detectTypes: true,
  namespace: '',
}

export interface CSharpResult {
  code: string
  classCount: number
  /** Set when the JSON root is an array: deserialize into List<RootName>. */
  rootIsArray: boolean
}

// ── Type inference ──────────────────────────────────────────────────────────

type Shape =
  | { kind: 'null' }
  | { kind: 'bool' }
  | { kind: 'int' }
  | { kind: 'long' }
  | { kind: 'double' }
  | { kind: 'string'; format?: 'datetime' | 'datetimeoffset' | 'guid' }
  | { kind: 'array'; item: Shape | null }
  | { kind: 'object'; props: Map<string, { shape: Shape; seen: number }>; count: number }
  | { kind: 'mixed' }

const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/
const DATETIME_OFFSET_RE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i

function shapeOf(value: unknown, detect: boolean): Shape {
  if (value === null) return { kind: 'null' }
  if (typeof value === 'boolean') return { kind: 'bool' }
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) return { kind: 'double' }
    return Math.abs(value) <= 2147483647 ? { kind: 'int' } : { kind: 'long' }
  }
  if (typeof value === 'string') {
    if (detect) {
      if (GUID_RE.test(value)) return { kind: 'string', format: 'guid' }
      if (DATETIME_OFFSET_RE.test(value)) return { kind: 'string', format: 'datetimeoffset' }
      if (DATETIME_RE.test(value)) return { kind: 'string', format: 'datetime' }
    }
    return { kind: 'string' }
  }
  if (Array.isArray(value)) {
    let item: Shape | null = null
    for (const v of value) item = item ? merge(item, shapeOf(v, detect)) : shapeOf(v, detect)
    return { kind: 'array', item }
  }
  const props = new Map<string, { shape: Shape; seen: number }>()
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) props.set(k, { shape: shapeOf(v, detect), seen: 1 })
  return { kind: 'object', props, count: 1 }
}

/** Combines two observations of the same position (array items, repeated keys). */
function merge(a: Shape, b: Shape): Shape {
  const merged = mergeKinds(a, b)
  return (NULLABLE.has(a) || NULLABLE.has(b)) && !NULLABLE.has(merged) ? withNull(merged) : merged
}

function mergeKinds(a: Shape, b: Shape): Shape {
  if (a.kind === 'null') return b.kind === 'null' ? a : withNull(b)
  if (b.kind === 'null') return withNull(a)
  if (a.kind === 'mixed' || b.kind === 'mixed') return { kind: 'mixed' }
  const numeric = ['int', 'long', 'double']
  if (numeric.includes(a.kind) && numeric.includes(b.kind)) {
    if (a.kind === 'double' || b.kind === 'double') return { kind: 'double' }
    if (a.kind === 'long' || b.kind === 'long') return { kind: 'long' }
    return { kind: 'int' }
  }
  if (a.kind === 'string' && b.kind === 'string') return a.format === b.format ? a : { kind: 'string' }
  if (a.kind === 'bool' && b.kind === 'bool') return a
  if (a.kind === 'array' && b.kind === 'array') {
    if (!a.item) return b
    if (!b.item) return a
    return { kind: 'array', item: merge(a.item, b.item) }
  }
  if (a.kind === 'object' && b.kind === 'object') {
    const props = new Map<string, { shape: Shape; seen: number }>()
    for (const [k, v] of a.props) props.set(k, { ...v })
    for (const [k, v] of b.props) {
      const prev = props.get(k)
      props.set(k, prev ? { shape: merge(prev.shape, v.shape), seen: prev.seen + v.seen } : { ...v })
    }
    return { kind: 'object', props, count: a.count + b.count }
  }
  return { kind: 'mixed' }
}

const NULLABLE = new WeakSet<Shape>()
function withNull(s: Shape): Shape {
  const copy = { ...s } as Shape
  NULLABLE.add(copy)
  return copy
}

// ── Names ───────────────────────────────────────────────────────────────────

const CSHARP_KEYWORDS = new Set(
  'abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while'.split(' '),
)

/** Turns any JSON key into a PascalCase C# identifier. */
export function toPascalCase(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
  let name = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('')
  if (!name) name = 'Value'
  if (/^\d/.test(name)) name = `_${name}`
  if (CSHARP_KEYWORDS.has(name)) name = `@${name}`
  return name
}

function singularize(name: string): string {
  if (/ies$/i.test(name) && name.length > 4) return name.slice(0, -3) + 'y'
  if (/(ss|us|is)$/i.test(name)) return name
  if (/(sh|ch|x|z)es$/i.test(name)) return name.slice(0, -2)
  if (/s$/i.test(name) && name.length > 3) return name.slice(0, -1)
  return `${name}Item`
}

// ── Emit ────────────────────────────────────────────────────────────────────

interface ClassDef {
  name: string
  props: { jsonName: string; propName: string; type: string; isReference: boolean; nullable: boolean }[]
}

const quote = (s: string) => JSON.stringify(s)

export function jsonToCSharpCode(json: string, options: Partial<CSharpOptions> = {}): CSharpResult {
  const opts = { ...DEFAULT_CSHARP_OPTIONS, ...options }
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch (e) {
    throw new Error(`Invalid JSON: ${(e as Error).message}`)
  }
  const rootIsArray = Array.isArray(data)
  let rootShape = shapeOf(data, opts.detectTypes)
  if (rootShape.kind === 'array') {
    if (!rootShape.item || rootShape.item.kind !== 'object') throw new Error('The root array must contain objects')
    rootShape = rootShape.item
  }
  if (rootShape.kind !== 'object') throw new Error('The JSON root must be an object or an array of objects')

  const classes: ClassDef[] = []
  const usedNames = new Set<string>()
  const uniqueName = (base: string) => {
    let name = base
    for (let i = 2; usedNames.has(name); i++) name = `${base}${i}`
    usedNames.add(name)
    return name
  }
  let usesDates = false

  const typeFor = (shape: Shape, hint: string): { type: string; isReference: boolean } => {
    switch (shape.kind) {
      case 'null':
      case 'mixed':
        return { type: 'object', isReference: true }
      case 'bool':
        return { type: 'bool', isReference: false }
      case 'int':
        return { type: 'int', isReference: false }
      case 'long':
        return { type: 'long', isReference: false }
      case 'double':
        return { type: 'double', isReference: false }
      case 'string':
        if (shape.format === 'guid') return { type: 'Guid', isReference: false }
        if (shape.format === 'datetime') {
          usesDates = true
          return { type: 'DateTime', isReference: false }
        }
        if (shape.format === 'datetimeoffset') {
          usesDates = true
          return { type: 'DateTimeOffset', isReference: false }
        }
        return { type: 'string', isReference: true }
      case 'array': {
        if (!shape.item) return { type: 'List<object>', isReference: true }
        const inner = typeFor(shape.item, singularize(hint))
        // int? (Nullable<T>) is needed whatever the setting; string? only with nullable reference types.
        const innerType = NULLABLE.has(shape.item) && (opts.nullable || !inner.isReference) ? `${inner.type}?` : inner.type
        return { type: `List<${innerType}>`, isReference: true }
      }
      case 'object':
        return { type: emitClass(shape, hint), isReference: true }
    }
  }

  const emitClass = (shape: Extract<Shape, { kind: 'object' }>, baseName: string): string => {
    const name = uniqueName(baseName)
    const def: ClassDef = { name, props: [] }
    classes.push(def)
    const usedProps = new Set<string>()
    for (const [jsonName, { shape: propShape, seen }] of shape.props) {
      let propName = toPascalCase(jsonName)
      // A member can't share its enclosing type's name.
      if (propName === name) propName = `${propName}Value`
      const base = propName
      for (let i = 2; usedProps.has(propName); i++) propName = `${base}${i}`
      usedProps.add(propName)
      const { type, isReference } = typeFor(propShape, toPascalCase(jsonName).replace(/^@/, ''))
      const nullable = propShape.kind === 'null' || propShape.kind === 'mixed' || NULLABLE.has(propShape) || seen < shape.count
      def.props.push({ jsonName, propName, type, isReference, nullable })
    }
    return name
  }

  emitClass(rootShape, toPascalCase(opts.rootName || 'Root').replace(/^@/, '') || 'Root')

  const attr = (jsonName: string, positional: boolean) => {
    const target = positional ? 'property: ' : ''
    if (opts.serializer === 'system-text-json') return `[${target}JsonPropertyName(${quote(jsonName)})]`
    if (opts.serializer === 'newtonsoft') return `[${target}JsonProperty(${quote(jsonName)})]`
    return ''
  }

  const propType = (p: ClassDef['props'][number]) => {
    if (!p.nullable) return p.type
    if (p.isReference) return opts.nullable ? `${p.type}?` : p.type
    return `${p.type}?`
  }

  const initializer = (p: ClassDef['props'][number]) => {
    if (!opts.nullable || p.nullable || !p.isReference) return ''
    if (p.type === 'string') return ' = string.Empty;'
    if (p.type === 'object') return ' = default!;'
    return ' = new();'
  }

  const blocks = classes.map(c => {
    if (opts.kind === 'positional-record') {
      const params = c.props.map(p => {
        const a = attr(p.jsonName, true)
        return `    ${a ? `${a} ` : ''}${propType(p)} ${p.propName}`
      })
      return params.length ? `public record ${c.name}(\n${params.join(',\n')});` : `public record ${c.name}();`
    }
    const accessor = opts.kind === 'record' ? 'init' : 'set'
    const keyword = opts.kind === 'record' ? 'record' : 'class'
    const body = c.props
      .map(p => {
        const a = attr(p.jsonName, false)
        return `${a ? `    ${a}\n` : ''}    public ${propType(p)} ${p.propName} { get; ${accessor}; }${initializer(p)}`
      })
      .join('\n\n')
    return `public ${keyword} ${c.name}\n{\n${body}\n}`
  })

  const usings = new Set<string>()
  const allTypes = classes.flatMap(c => c.props.map(p => p.type)).join(' ')
  if (usesDates || /\bGuid\b/.test(allTypes)) usings.add('using System;')
  if (/List</.test(allTypes)) usings.add('using System.Collections.Generic;')
  if (opts.serializer === 'system-text-json') usings.add('using System.Text.Json.Serialization;')
  if (opts.serializer === 'newtonsoft') usings.add('using Newtonsoft.Json;')

  const header: string[] = []
  if (usings.size) header.push([...usings].join('\n'))
  header.push(opts.nullable ? '#nullable enable' : '#nullable disable')
  if (opts.namespace.trim()) header.push(`namespace ${opts.namespace.trim()};`)

  const code = `${header.join('\n\n')}${header.length ? '\n\n' : ''}${blocks.join('\n\n')}\n`
  return { code, classCount: classes.length, rootIsArray }
}
