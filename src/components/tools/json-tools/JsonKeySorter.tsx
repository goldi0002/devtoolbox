import { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import ErrorBanner from '../../ui/ErrorBanner'
import OutputPanel from '../../ui/OutputPanel'
import StatCard from '../../ui/StatCard'
import TextAreaField from '../../ui/TextAreaField'
import ToggleGroup from '../../ui/ToggleGroup'
import { sortJson, type DuplicateKeys, type SortIndent, type SortOrder } from '../../../utils/jsonSort'

const ORDERS = [
  { value: 'asc' as const, label: 'A → Z' },
  { value: 'desc' as const, label: 'Z → A' },
]
const INDENTS = [
  { value: '2' as const, label: '2 spaces' },
  { value: '4' as const, label: '4 spaces' },
  { value: 'tab' as const, label: 'Tab' },
  { value: '0' as const, label: 'Minified' },
]
const DUPLICATES = [
  { value: 'keep' as const, label: 'Keep duplicates' },
  { value: 'last' as const, label: 'Last one wins' },
]

const PRESETS: { label: string; input: string }[] = [
  {
    label: 'Config',
    input: `{
  "version": "1.0.0",
  "name": "demo",
  "scripts": { "test": "vitest", "build": "vite build", "Dev": "vite" },
  "keywords": ["json", "tools", "Sort", "alpha"]
}`,
  },
  {
    label: 'Big integers',
    input: '{"id": 9007199254740993, "ratio": 1.50, "big": 12345678901234567890, "a": [3, 1, 2]}',
  },
  { label: 'Duplicate keys', input: '{"b": 1, "a": 2, "b": 3}' },
]

const Check = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: string }) => (
  <label className="flex items-center gap-2 cursor-pointer text-xs font-mono text-dim">
    <input
      type="checkbox"
      checked={checked}
      onChange={e => onChange(e.target.checked)}
      className="accent-[var(--color-accent)]"
    />
    {children}
  </label>
)

export default function JsonKeySorter() {
  const [input, setInput] = useState(PRESETS[0].input)
  const [order, setOrder] = useState<SortOrder>('asc')
  const [caseInsensitive, setCaseInsensitive] = useState(false)
  const [recursive, setRecursive] = useState(true)
  const [sortPrimitiveArrays, setSortPrimitiveArrays] = useState(false)
  const [duplicates, setDuplicates] = useState<DuplicateKeys>('keep')
  const [indent, setIndent] = useState<'0' | '2' | '4' | 'tab'>('2')

  const result = useMemo(
    () =>
      sortJson(input, {
        order,
        caseInsensitive,
        recursive,
        sortPrimitiveArrays,
        duplicates,
        indent: (indent === 'tab' ? 'tab' : Number(indent)) as SortIndent,
      }),
    [input, order, caseInsensitive, recursive, sortPrimitiveArrays, duplicates, indent],
  )
  const empty = !input.trim()

  return (
    <ToolLayout
      title="JSON Key Sorter"
      description="Sort JSON object keys alphabetically without altering any value"
      tag="json"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex gap-2" role="group" aria-label="Sort order">
            <ToggleGroup options={ORDERS} value={order} onChange={setOrder} />
          </div>
          <div className="flex gap-2" role="group" aria-label="Indentation">
            <ToggleGroup options={INDENTS} value={indent} onChange={setIndent} />
          </div>
          <div className="flex gap-2" role="group" aria-label="Duplicate keys">
            <ToggleGroup options={DUPLICATES} value={duplicates} onChange={setDuplicates} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Check checked={caseInsensitive} onChange={setCaseInsensitive}>Ignore case</Check>
          <Check checked={recursive} onChange={setRecursive}>Sort nested objects</Check>
          <Check checked={sortPrimitiveArrays} onChange={setSortPrimitiveArrays}>Sort arrays of primitives</Check>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Example inputs">
          {PRESETS.map(preset => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setInput(preset.input)}
              className="text-xs font-mono px-2 py-1 border border-border rounded text-dim hover:text-bright"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TextAreaField
            label="JSON"
            value={input}
            onChange={setInput}
            className="textarea-base h-80 font-mono"
            placeholder='{"b": 1, "a": 2}'
          />
          <div className="space-y-2">
            <OutputPanel label="Sorted JSON" value={result.ok ? result.output : ''} language="json" heightClass="h-80" />
            {!empty && !result.ok && <ErrorBanner message={result.error} />}
          </div>
        </div>

        {result.ok && !empty && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <StatCard label="Objects sorted" value={result.objectsSorted} />
            <StatCard label="Duplicate keys" value={result.duplicateKeys} />
            <StatCard label="Integers beyond 2^53 (kept exactly)" value={result.unsafeIntegers} />
          </div>
        )}
      </div>
    </ToolLayout>
  )
}
