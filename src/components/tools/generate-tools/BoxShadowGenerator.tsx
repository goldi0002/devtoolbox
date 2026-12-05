import { useRef, useState, type KeyboardEvent } from 'react'
import ToolLayout from '../../ToolLayout'
import SectionPanel from '../../ui/SectionPanel'
import CopyButton from '../../CopyButton'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import {
  DEFAULT_LAYER,
  MAX_LAYERS,
  SHADOW_LIMITS,
  SHADOW_PRESETS,
  buildBoxShadow,
  buildShadowVariable,
  buildTailwindShadowClass,
  formatBoxShadowCss,
  hexToRgb,
  toHex6,
  validateLayer,
  type ShadowLayer,
} from '../../../utils/boxShadow'

interface LayerDraft {
  id: number
  layer: ShadowLayer
}

let layerCounter = 0
const nextId = () => ++layerCounter

function toDrafts(layers: ShadowLayer[]): LayerDraft[] {
  return layers.map(layer => ({ id: nextId(), layer }))
}

function clampTo(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

interface NumberControlProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}

/** A slider and a number box bound to the same value. The number box keeps its typed text until blur, so "-" can be typed. */
function NumberControl({ label, value, min, max, step = 1, unit = 'px', onChange }: NumberControlProps) {
  const [draft, setDraft] = useState<string | null>(null)

  const handleType = (text: string) => {
    setDraft(text)
    if (text.trim() === '') return
    const parsed = Number(text)
    if (Number.isFinite(parsed)) onChange(clampTo(parsed, min, max))
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-dim font-mono">{label}</span>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            aria-label={`${label} value`}
            value={draft ?? value}
            min={min}
            max={max}
            step={step}
            onChange={e => handleType(e.target.value)}
            onBlur={() => setDraft(null)}
            className="input-base w-20 text-right font-mono"
          />
          <span className="text-xs text-dim font-mono w-4">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-[var(--color-accent)]"
      />
    </div>
  )
}

interface LayerEditorProps {
  index: number
  count: number
  layer: ShadowLayer
  onChange: (patch: Partial<ShadowLayer>) => void
  onMove: (delta: -1 | 1) => void
  onRemove: () => void
}

function LayerEditor({ index, count, layer, onChange, onMove, onRemove }: LayerEditorProps) {
  const name = `Layer ${index + 1}`
  const errors = validateLayer(layer)
  const pickerValue = toHex6(layer.color) ?? '#000000'
  const colorIsValid = hexToRgb(layer.color) !== null

  return (
    <div role="group" aria-label={name} className="border border-border rounded-md p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{name}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn-ghost"
            aria-label={`Move ${name} up`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUp size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn-ghost"
            aria-label={`Move ${name} down`}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            <ArrowDown size={14} aria-hidden="true" />
          </button>
          <button type="button" className="btn-ghost" aria-label={`Remove ${name}`} onClick={onRemove}>
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <NumberControl
          label="X offset"
          value={layer.x}
          min={SHADOW_LIMITS.offset.min}
          max={SHADOW_LIMITS.offset.max}
          onChange={x => onChange({ x })}
        />
        <NumberControl
          label="Y offset"
          value={layer.y}
          min={SHADOW_LIMITS.offset.min}
          max={SHADOW_LIMITS.offset.max}
          onChange={y => onChange({ y })}
        />
        <NumberControl
          label="Blur"
          value={layer.blur}
          min={SHADOW_LIMITS.blur.min}
          max={SHADOW_LIMITS.blur.max}
          onChange={blur => onChange({ blur })}
        />
        <NumberControl
          label="Spread"
          value={layer.spread}
          min={SHADOW_LIMITS.spread.min}
          max={SHADOW_LIMITS.spread.max}
          onChange={spread => onChange({ spread })}
        />
        <NumberControl
          label="Opacity"
          value={layer.opacity}
          min={SHADOW_LIMITS.opacity.min}
          max={SHADOW_LIMITS.opacity.max}
          unit="%"
          onChange={opacity => onChange({ opacity })}
        />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5">
          <span className="block text-xs text-dim font-mono">Colour</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Colour picker"
              value={pickerValue}
              onChange={e => onChange({ color: e.target.value })}
              className="h-9 w-12 p-0.5 border border-border rounded"
            />
            <input
              type="text"
              aria-label="Colour hex"
              aria-invalid={!colorIsValid}
              value={layer.color}
              spellCheck={false}
              onChange={e => onChange({ color: e.target.value })}
              className="input-base w-28 font-mono"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 cursor-pointer text-xs text-dim">
          <input
            type="checkbox"
            checked={layer.inset}
            onChange={e => onChange({ inset: e.target.checked })}
            className="accent-[var(--color-accent)]"
          />
          Inset
        </label>
      </div>

      {errors.map(message => (
        <p key={message} role="alert" className="text-xs text-red-700 dark:text-red-400">
          {name}: {message}
        </p>
      ))}
    </div>
  )
}

type OutputTab = 'css' | 'tailwind' | 'variable'

const OUTPUT_TABS: ReadonlyArray<{ id: OutputTab; label: string }> = [
  { id: 'css', label: 'CSS' },
  { id: 'tailwind', label: 'Tailwind' },
  { id: 'variable', label: 'CSS variable' },
]

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CARD = 'rounded-xl bg-surface shadow-soft'

export default function BoxShadowGenerator() {
  const [drafts, setDrafts] = useState<LayerDraft[]>(() => toDrafts(SHADOW_PRESETS[1].layers))
  const [canvasColor, setCanvasColor] = useState('#f1f5f9')
  const [boxColor, setBoxColor] = useState('#ffffff')
  const [activePreset, setActivePreset] = useState<string | null>('elevated')
  const [tab, setTab] = useState<OutputTab>('css')
  const [status, setStatus] = useState('')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const layers = drafts.map(d => d.layer)
  const hasErrors = layers.some(layer => validateLayer(layer).length > 0)
  const previewShadow = hasErrors ? 'none' : buildBoxShadow(layers) || 'none'
  const outputs: Record<OutputTab, string> = hasErrors
    ? { css: '', tailwind: '', variable: '' }
    : {
        css: formatBoxShadowCss(layers),
        tailwind: buildTailwindShadowClass(layers),
        variable: buildShadowVariable(layers),
      }
  const activeOutput = outputs[tab]

  const edit = (updater: (prev: LayerDraft[]) => LayerDraft[]) => {
    setActivePreset(null)
    setDrafts(updater)
  }

  const updateLayer = (id: number, patch: Partial<ShadowLayer>) =>
    edit(prev => prev.map(d => (d.id === id ? { ...d, layer: { ...d.layer, ...patch } } : d)))

  const moveLayer = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= drafts.length) return
    edit(prev => {
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
    setStatus(`Layer moved ${delta < 0 ? 'up' : 'down'}. It is now layer ${target + 1} of ${drafts.length}.`)
  }

  const removeLayer = (id: number) => {
    edit(prev => prev.filter(d => d.id !== id))
    const left = drafts.length - 1
    setStatus(`Layer removed. ${left} ${left === 1 ? 'layer' : 'layers'} left.`)
  }

  const addLayer = () => {
    if (drafts.length >= MAX_LAYERS) return
    edit(prev => [...prev, { id: nextId(), layer: { ...DEFAULT_LAYER } }])
    setStatus(`Layer added. ${drafts.length + 1} of ${MAX_LAYERS} layers.`)
  }

  const applyPreset = (preset: (typeof SHADOW_PRESETS)[number]) => {
    setDrafts(toDrafts(preset.layers))
    setActivePreset(preset.id)
    // Presets with their own surface (neumorphic, glow) set the preview colours; the others keep yours.
    if (preset.canvas) setCanvasColor(preset.canvas)
    if (preset.box) setBoxColor(preset.box)
    setStatus(
      `${preset.label} preset applied. ${preset.layers.length} ${preset.layers.length === 1 ? 'layer' : 'layers'}.`,
    )
  }

  const onTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const index = OUTPUT_TABS.findIndex(t => t.id === tab)
    let next = index
    if (e.key === 'ArrowRight') next = (index + 1) % OUTPUT_TABS.length
    else if (e.key === 'ArrowLeft') next = (index - 1 + OUTPUT_TABS.length) % OUTPUT_TABS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = OUTPUT_TABS.length - 1
    else return
    e.preventDefault()
    setTab(OUTPUT_TABS[next].id)
    tabRefs.current[next]?.focus()
  }

  const summary = hasErrors
    ? 'Fix the highlighted layer(s) to generate CSS.'
    : `${drafts.length} ${drafts.length === 1 ? 'layer' : 'layers'}${drafts.some(d => d.layer.inset) ? ', includes inset' : ''}.`

  const previewBox = (testId: string, className: string) => (
    <div data-testid={testId} className={className} style={{ background: boxColor, boxShadow: previewShadow }} />
  )

  return (
    <ToolLayout
      title="Box Shadow Generator"
      description="Build layered CSS box-shadow values with a live preview and copy the CSS"
      tag="css"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Presets">
            <span className="mr-1 text-xs font-mono text-dim">Presets:</span>
            {SHADOW_PRESETS.map(preset => (
              <button
                key={preset.id}
                type="button"
                className={`btn-ghost ${activePreset === preset.id ? 'border-accent text-bright' : ''}`}
                aria-pressed={activePreset === preset.id}
                title={preset.description}
                onClick={() => applyPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-dim">
            <label className="flex items-center gap-2">
              Canvas
              <input
                type="color"
                aria-label="Canvas colour"
                value={canvasColor}
                onChange={e => setCanvasColor(e.target.value)}
                className="h-8 w-10 rounded border border-border p-0.5"
              />
            </label>
            <label className="flex items-center gap-2">
              Box
              <input
                type="color"
                aria-label="Box colour"
                value={boxColor}
                onChange={e => setBoxColor(e.target.value)}
                className="h-8 w-10 rounded border border-border p-0.5"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {/* Compact preview, sticky under the toolbar on small screens. */}
          <div
            role="img"
            aria-label="Shadow preview"
            className="sticky top-[60px] z-20 flex h-28 items-center justify-center rounded-xl border border-border lg:hidden"
            style={{ background: canvasColor }}
          >
            {previewBox('shadow-preview-mobile', 'h-14 w-24 rounded-lg')}
          </div>

          <SectionPanel title={`Layers (${drafts.length} of ${MAX_LAYERS})`}>
            <div className="space-y-3">
              {drafts.map((draft, index) => (
                <LayerEditor
                  key={draft.id}
                  index={index}
                  count={drafts.length}
                  layer={draft.layer}
                  onChange={patch => updateLayer(draft.id, patch)}
                  onMove={delta => moveLayer(index, delta)}
                  onRemove={() => removeLayer(draft.id)}
                />
              ))}
              {drafts.length === 0 && <p className="text-sm text-dim">No layers. The shadow is set to none.</p>}
              <button type="button" className="btn-primary" onClick={addLayer} disabled={drafts.length >= MAX_LAYERS}>
                <Plus size={14} aria-hidden="true" className="mr-1 inline" />
                Add layer
              </button>
            </div>
          </SectionPanel>

          <div className="space-y-4 lg:sticky lg:top-[68px]">
            <div className={`${CARD} hidden overflow-hidden lg:block`}>
              <div className="border-b border-border/70 px-4 py-2.5">
                <h2 className="text-sm font-semibold text-bright">Preview</h2>
              </div>
              <div
                role="img"
                aria-label="Shadow preview"
                className="flex min-h-[260px] items-center justify-center p-10"
                style={{ background: canvasColor }}
              >
                {previewBox('shadow-preview', 'h-28 w-40 rounded-xl')}
              </div>
            </div>

            <div className={`${CARD} overflow-hidden`}>
              <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5">
                <h2 className="text-sm font-semibold text-bright">Output</h2>
                <CopyButton text={activeOutput} disabled={!activeOutput} />
              </div>
              <div className="space-y-3 p-4">
                <div
                  role="tablist"
                  aria-label="Output format"
                  onKeyDown={onTabKeyDown}
                  className="inline-flex w-full rounded-lg border border-border bg-bg p-0.5 sm:w-auto"
                >
                  {OUTPUT_TABS.map((t, i) => {
                    const active = t.id === tab
                    return (
                      <button
                        key={t.id}
                        ref={el => {
                          tabRefs.current[i] = el
                        }}
                        type="button"
                        role="tab"
                        id={`shadow-tab-${t.id}`}
                        aria-selected={active}
                        aria-controls="shadow-output-panel"
                        tabIndex={active ? 0 : -1}
                        onClick={() => setTab(t.id)}
                        className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:flex-none ${FOCUS} ${
                          active ? 'bg-accent text-accent-fg' : 'text-dim hover:text-bright'
                        }`}
                      >
                        {t.label}
                      </button>
                    )
                  })}
                </div>
                <div
                  role="tabpanel"
                  id="shadow-output-panel"
                  aria-labelledby={`shadow-tab-${tab}`}
                  className="rounded-lg border border-border bg-bg"
                >
                  <pre
                    data-testid="shadow-output"
                    className="whitespace-pre-wrap break-all p-3 font-mono text-sm text-bright"
                  >
                    {hasErrors ? 'Fix the highlighted layer(s) to generate CSS.' : activeOutput}
                  </pre>
                </div>
                <p aria-live="polite" data-testid="shadow-status" className="break-words text-xs text-dim">
                  {status || summary}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}
