import { useMemo, useState } from 'react'
import CodeInput from '../../CodeInput'
import CodeBlock from '../../CodeBlock'
import ToolLayout from '../../ToolLayout'
import SectionPanel from '../../ui/SectionPanel'
import ErrorBanner from '../../ui/ErrorBanner'
import { DEFAULT_CSHARP_OPTIONS, jsonToCSharpCode, type CSharpKind, type CSharpSerializer } from '../../../utils/jsonToCSharp'

const SAMPLE_JSON = `{
  "id": 1042,
  "orderNumber": "SO-2026-0042",
  "createdAt": "2026-03-14T09:30:00Z",
  "customerId": "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
  "total": 149.95,
  "isPaid": true,
  "notes": null,
  "shippingAddress": {
    "street": "1 Main St",
    "city": "Springfield",
    "postalCode": "12345"
  },
  "items": [
    { "sku": "KB-01", "quantity": 1, "unitPrice": 99.95 },
    { "sku": "MS-02", "quantity": 2, "unitPrice": 25.0, "discount": 0.1 }
  ],
  "tags": ["priority", "gift"]
}`

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

const KIND_OPTIONS: { value: CSharpKind; label: string }[] = [
  { value: 'class', label: 'Class' },
  { value: 'record', label: 'Record' },
  { value: 'positional-record', label: 'Positional record' },
]

const SERIALIZER_OPTIONS: { value: CSharpSerializer; label: string }[] = [
  { value: 'system-text-json', label: 'System.Text.Json' },
  { value: 'newtonsoft', label: 'Newtonsoft.Json' },
  { value: 'none', label: 'No attributes' },
]

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="min-w-0">
      <span id={`seg-${label}`} className="mb-1.5 block text-xs text-dim">
        {label}
      </span>
      <div role="group" aria-labelledby={`seg-${label}`} className="inline-flex flex-wrap rounded-md border border-border p-0.5">
        {options.map(o => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${FOCUS} ${
              value === o.value ? 'bg-accent text-accent-fg' : 'text-dim hover:text-bright'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

const identifier = (s: string) => s.replace(/[^A-Za-z0-9_]/g, '')
const namespaceName = (s: string) => s.replace(/[^A-Za-z0-9_.]/g, '')

export default function JsonToCSharp() {
  const [json, setJson] = useState(SAMPLE_JSON)
  const [rootName, setRootName] = useState('Order')
  const [namespace, setNamespace] = useState('')
  const [kind, setKind] = useState<CSharpKind>(DEFAULT_CSHARP_OPTIONS.kind)
  const [serializer, setSerializer] = useState<CSharpSerializer>(DEFAULT_CSHARP_OPTIONS.serializer)
  const [nullable, setNullable] = useState(true)
  const [detectTypes, setDetectTypes] = useState(true)

  const result = useMemo(() => {
    if (!json.trim()) return { code: '', error: '', note: '' }
    try {
      const r = jsonToCSharpCode(json, { rootName: rootName || 'Root', namespace, kind, serializer, nullable, detectTypes })
      const n = r.classCount
      const word = kind === 'class' ? (n === 1 ? 'class' : 'classes') : n === 1 ? 'record' : 'records'
      const arrayNote = r.rootIsArray ? ` The JSON root is an array: deserialize into List<${rootName || 'Root'}>.` : ''
      return { code: r.code, error: '', note: `${n} ${word} generated.${arrayNote}` }
    } catch (e) {
      return { code: '', error: (e as Error).message, note: '' }
    }
  }, [json, rootName, namespace, kind, serializer, nullable, detectTypes])

  return (
    <ToolLayout
      title="JSON to C# Class Generator"
      description="Paste JSON and get C# classes or records with nullable types and System.Text.Json or Newtonsoft.Json attributes"
      tag="json"
    >
      <div className="space-y-5">
        <SectionPanel title="Options" dot="bg-accent">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <label className="flex min-w-0 flex-col text-xs text-dim">
              <span className="mb-1.5">Root type name</span>
              <input
                type="text"
                value={rootName}
                onChange={e => setRootName(identifier(e.target.value))}
                placeholder="Root"
                spellCheck={false}
                autoComplete="off"
                className="input-base w-40 py-1.5 font-mono text-sm"
              />
            </label>
            <label className="flex min-w-0 flex-col text-xs text-dim">
              <span className="mb-1.5">Namespace (optional)</span>
              <input
                type="text"
                value={namespace}
                onChange={e => setNamespace(namespaceName(e.target.value))}
                placeholder="MyApp.Models"
                spellCheck={false}
                autoComplete="off"
                className="input-base w-48 py-1.5 font-mono text-sm"
              />
            </label>
            <Segmented label="Type" options={KIND_OPTIONS} value={kind} onChange={setKind} />
            <Segmented label="Attributes" options={SERIALIZER_OPTIONS} value={serializer} onChange={setSerializer} />
            <div className="flex flex-col gap-2 text-xs text-bright">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={nullable} onChange={e => setNullable(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--color-accent-rgb))]" />
                Nullable reference types
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={detectTypes} onChange={e => setDetectTypes(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--color-accent-rgb))]" />
                Detect DateTime, DateTimeOffset and Guid
              </label>
            </div>
          </div>
        </SectionPanel>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <span className="block text-xs text-dim">JSON input</span>
            <CodeInput
              value={json}
              onChange={setJson}
              language="json"
              label="JSON input"
              placeholder="Paste a JSON object or an array of objects…"
              sampleValue={SAMPLE_JSON}
              sampleLabel="Load sample"
              minHeight="360px"
            />
          </div>
          <div className="min-w-0 space-y-2">
            <span className="block text-xs text-dim" data-testid="csharp-summary">
              {result.note || 'Generated C#'}
            </span>
            {result.error ? (
              <ErrorBanner message={result.error} />
            ) : (
              <CodeBlock code={result.code} language="csharp" label={`${rootName || 'Root'}.cs`} minHeight="360px" maxHeight="640px" />
            )}
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
