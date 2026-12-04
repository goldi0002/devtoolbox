import { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import ErrorBanner from '../../ui/ErrorBanner'
import OutputPanel from '../../ui/OutputPanel'
import TextAreaField from '../../ui/TextAreaField'
import TextInputField from '../../ui/TextInputField'
import ToggleGroup from '../../ui/ToggleGroup'
import { flattenJson, unflattenJson, type FlattenNotation, type JsonValue } from '../../../utils/jsonFlatten'

type Mode = 'flatten' | 'unflatten'

const MODES = [
  { value: 'flatten' as const, label: 'Flatten' },
  { value: 'unflatten' as const, label: 'Unflatten' },
]
const NOTATIONS = [
  { value: 'dot' as const, label: 'a.0.b' },
  { value: 'bracket' as const, label: 'a[0].b' },
]

const NESTED = `{
  "user": { "name": "Ada", "tags": ["admin", "ops"], "address": {} },
  "orders": [{ "id": 1, "items": [] }, { "id": 2, "items": ["pen"] }],
  "a.b": "key containing a dot"
}`
const FLAT = `{
  "user.name": "Ada",
  "user.tags.0": "admin",
  "user.tags.1": "ops",
  "user.address": {},
  "orders.0.id": 1,
  "orders.0.items": [],
  "orders.1.id": 2,
  "orders.1.items.0": "pen",
  "a\\\\.b": "key containing a dot"
}`

const PRESETS: { label: string; mode: Mode; input: string }[] = [
  { label: 'Nested object', mode: 'flatten', input: NESTED },
  { label: 'Flat paths', mode: 'unflatten', input: FLAT },
  { label: 'Pollution attempt', mode: 'unflatten', input: '{\n  "__proto__.isAdmin": true\n}' },
]

export default function JsonFlatten() {
  const [mode, setMode] = useState<Mode>('flatten')
  const [input, setInput] = useState(NESTED)
  const [notation, setNotation] = useState<FlattenNotation>('dot')
  const [delimiter, setDelimiter] = useState('.')
  const [preserveEmpty, setPreserveEmpty] = useState(true)

  const result = useMemo(() => {
    if (!input.trim()) return { output: '', error: '' }
    let parsed: JsonValue
    try {
      parsed = JSON.parse(input) as JsonValue
    } catch (err) {
      return { output: '', error: err instanceof Error ? err.message : 'Invalid JSON.' }
    }
    const options = { delimiter, notation, preserveEmpty }
    const r = mode === 'flatten' ? flattenJson(parsed, options) : unflattenJson(parsed, options)
    return r.ok ? { output: JSON.stringify(r.value, null, 2), error: '' } : { output: '', error: r.error }
  }, [input, mode, notation, delimiter, preserveEmpty])

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setMode(preset.mode)
    setInput(preset.input)
  }

  return (
    <ToolLayout
      title="JSON Flatten / Unflatten"
      description="Turn nested JSON into flat path keys and back, with safe escaping"
      tag="json"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex gap-2" role="group" aria-label="Direction">
            <ToggleGroup options={MODES} value={mode} onChange={setMode} />
          </div>
          <div className="flex gap-2" role="group" aria-label="Array notation">
            <ToggleGroup options={NOTATIONS} value={notation} onChange={setNotation} />
          </div>
          <TextInputField
            label="Delimiter"
            value={delimiter}
            onChange={setDelimiter}
            showClearButton={false}
            containerClassName="w-28"
            maxLength={8}
            autoComplete="off"
          />
          <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-dim pb-2">
            <input
              type="checkbox"
              checked={preserveEmpty}
              onChange={e => setPreserveEmpty(e.target.checked)}
              className="accent-[var(--color-accent)]"
            />
            Keep empty {'{}'} / []
          </label>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Example inputs">
          {PRESETS.map(preset => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="text-xs font-mono px-2 py-1 border border-border rounded text-dim hover:text-bright"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TextAreaField
            label={mode === 'flatten' ? 'Nested JSON' : 'Flat JSON (path keys)'}
            value={input}
            onChange={setInput}
            className="textarea-base h-80 font-mono"
            placeholder={mode === 'flatten' ? '{"a": {"b": 1}}' : '{"a.b": 1}'}
          />
          <div className="space-y-2">
            <OutputPanel
              label={mode === 'flatten' ? 'Flat JSON' : 'Nested JSON'}
              value={result.output}
              language="json"
              heightClass="h-80"
            />
            {result.error && <ErrorBanner message={result.error} />}
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
