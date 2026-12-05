import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowLeftRight, Check, Dices, Plus, Rows3, X } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import {
  DEFAULT_GRADIENT,
  GRADIENT_PRESETS,
  GRADIENT_TYPE_LABELS,
  MAX_STOPS,
  MIN_STOPS,
  QUICK_ANGLES,
  RADIAL_SHAPE_LABELS,
  buildBackgroundDeclaration,
  buildCssVariable,
  buildGradientValue,
  buildTailwindClass,
  clampAngle,
  clampPercent,
  createStopBetween,
  directionKeyword,
  distributeStops,
  gradientTextContrast,
  nudgePosition,
  normalizeHexColor,
  randomizeStopColors,
  removeStopAt,
  reverseStops,
  validateStops,
  type ColorStop,
  type GradientConfig,
  type GradientType,
  type RadialShape,
} from '../../../utils/cssGradient'

/** A stop in the editor. The id is only a React key, so it never reaches the CSS. */
interface EditableStop extends ColorStop {
  id: number
}

interface EditorState {
  type: GradientType
  angle: number
  shape: RadialShape
  x: number
  y: number
  stops: EditableStop[]
}

type OutputTab = 'css' | 'tailwind' | 'variable'

const GRADIENT_TYPES = Object.keys(GRADIENT_TYPE_LABELS) as GradientType[]
const RADIAL_SHAPES = Object.keys(RADIAL_SHAPE_LABELS) as RadialShape[]
const OUTPUT_TABS: ReadonlyArray<{ id: OutputTab; label: string }> = [
  { id: 'css', label: 'CSS' },
  { id: 'tailwind', label: 'Tailwind' },
  { id: 'variable', label: 'CSS variable' },
]

const CARD = 'rounded-xl bg-surface shadow-soft'
const LABEL = 'text-[11px] font-semibold uppercase tracking-wider text-dim'
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
/** Keeps a focused control clear of the sticky mobile preview. */
const SCROLL = 'scroll-mt-36 lg:scroll-mt-20'
const INPUT = `input-base w-full font-mono ${SCROLL}`
const ICON_BTN = `inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-dim transition-colors hover:border-accent hover:text-bright disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS} ${SCROLL}`
const NO_OUTPUT = 'Add at least two valid color stops to see the CSS.'

/** Reads a number typed into a field. Returns null while the field holds text that is not a number. */
function parseNumber(raw: string): number | null {
  const parsed = parseFloat(raw)
  return Number.isNaN(parsed) ? null : parsed
}

/** A keyboard-accessible segmented control (radio group with arrow-key navigation). */
function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const index = options.findIndex(o => o.value === value)
    let next = index
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (index + 1) % options.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (index - 1 + options.length) % options.length
    else return
    e.preventDefault()
    onChange(options[next].value)
    refs.current[next]?.focus()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="inline-flex w-full rounded-lg border border-border bg-bg p-0.5 sm:w-auto"
    >
      {options.map((option, i) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            ref={el => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={`flex-1 rounded-md px-4 py-1.5 text-sm font-medium transition-colors sm:flex-none ${FOCUS} ${SCROLL} ${
              active ? 'bg-accent text-accent-fg' : 'text-dim hover:text-bright'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function Chip({ pass, label }: { pass: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-mono ${
        pass ? 'border-accent/50 text-bright' : 'border-border text-dim'
      }`}
    >
      {pass ? <Check className="h-3 w-3" aria-hidden="true" /> : <X className="h-3 w-3" aria-hidden="true" />}
      <span>{label}</span>
      <span className="sr-only">{pass ? 'pass' : 'fail'}</span>
    </span>
  )
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-2.5 py-0.5 text-[11px] font-mono">
      <span className="text-dim">{label}</span>
      <span className="text-bright">{value}</span>
    </span>
  )
}

export default function CssGradientGenerator() {
  const [state, setState] = useState<EditorState>(() => toEditorState(DEFAULT_GRADIENT, 0))
  const [tab, setTab] = useState<OutputTab>('css')
  const [notice, setNotice] = useState('')
  const lastId = useRef(DEFAULT_GRADIENT.stops.length)
  const barRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const newId = () => {
    lastId.current += 1
    return lastId.current
  }

  const config: GradientConfig = useMemo(
    () => ({
      type: state.type,
      angle: state.angle,
      shape: state.shape,
      x: state.x,
      y: state.y,
      stops: state.stops.map(({ color, position }) => ({ color, position })),
    }),
    [state],
  )

  const gradientValue = buildGradientValue(config)
  const barValue = buildGradientValue({ ...config, type: 'linear', angle: 90 })
  const outputs: Record<OutputTab, string | null> = {
    css: buildBackgroundDeclaration(config),
    tailwind: buildTailwindClass(gradientValue),
    variable: buildCssVariable(gradientValue),
  }
  const stopMessages = validateStops(config.stops)
  const contrast = useMemo(() => gradientTextContrast(config.stops), [config.stops])
  const isLinear = state.type === 'linear'
  const showAngle = isLinear || state.type === 'conic'
  const showShape = state.type === 'radial'
  const showCenter = state.type === 'radial' || state.type === 'conic'
  const atMinStops = state.stops.length <= MIN_STOPS
  const atMaxStops = state.stops.length >= MAX_STOPS
  const keyword = isLinear ? directionKeyword(state.angle) : null
  const angleText = `${Math.round(state.angle * 100) / 100}deg`
  const summary = gradientValue
    ? `${GRADIENT_TYPE_LABELS[state.type]} gradient with ${state.stops.length} stops${showAngle ? `, ${angleText}${keyword ? ` (${keyword})` : ''}` : ''}.`
    : 'No gradient yet. Add at least two valid color stops.'
  const status = notice || summary

  const update = (patch: Partial<Omit<EditorState, 'stops'>>) => {
    setNotice('')
    setState(prev => ({ ...prev, ...patch }))
  }

  const setAngle = (raw: string) => {
    const parsed = parseNumber(raw)
    if (parsed !== null) update({ angle: clampAngle(parsed) })
  }

  const setCenter = (axis: 'x' | 'y', raw: string) => {
    const parsed = parseNumber(raw)
    if (parsed === null) return
    const clamped = clampPercent(parsed)
    update(axis === 'x' ? { x: clamped } : { y: clamped })
  }

  const updateStop = (id: number, patch: Partial<ColorStop>) => {
    setNotice('')
    setState(prev => ({
      ...prev,
      stops: prev.stops.map(stop => (stop.id === id ? { ...stop, ...patch } : stop)),
    }))
  }

  const addStop = () => {
    const id = newId()
    setNotice(`Stop ${state.stops.length + 1} added.`)
    setState(prev =>
      prev.stops.length >= MAX_STOPS
        ? prev
        : { ...prev, stops: [...prev.stops, { id, ...createStopBetween(prev.stops) }] },
    )
  }

  const removeStop = (index: number) => {
    setNotice(`Stop ${index + 1} removed.`)
    setState(prev => ({ ...prev, stops: removeStopAt(prev.stops, index) }))
  }

  const applyPreset = (name: string, preset: GradientConfig) => {
    const ids = preset.stops.map(() => newId())
    setNotice(`Preset ${name} applied.`)
    setState({
      type: preset.type,
      angle: clampAngle(preset.angle),
      shape: preset.shape,
      x: clampPercent(preset.x),
      y: clampPercent(preset.y),
      stops: preset.stops.map((stop, i) => ({ ...stop, id: ids[i] })),
    })
  }

  const reverse = () => {
    setNotice('Stops reversed.')
    setState(prev => ({ ...prev, stops: reverseStops(prev.stops) }))
  }
  const distribute = () => {
    setNotice('Stops spaced evenly.')
    setState(prev => ({ ...prev, stops: distributeStops(prev.stops) }))
  }
  const randomise = () => {
    setNotice('Colors randomised.')
    setState(prev => ({ ...prev, stops: randomizeStopColors(prev.stops, Math.random) }))
  }

  const positionFromPointer = (clientX: number): number | null => {
    const rect = barRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return null
    return Math.round(clampPercent(((clientX - rect.left) / rect.width) * 100) * 100) / 100
  }
  const onMarkerPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.focus()
  }
  const onMarkerPointerMove = (id: number, e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const next = positionFromPointer(e.clientX)
    if (next !== null) updateStop(id, { position: next })
  }
  const onMarkerKeyDown = (stop: EditableStop, e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1
    let next: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = nudgePosition(stop.position, step)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = nudgePosition(stop.position, -step)
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = 100
    if (next === null) return
    e.preventDefault()
    updateStop(stop.id, { position: next })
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

  const activeOutput = outputs[tab]
  const previewStyle = gradientValue ? { background: gradientValue } : undefined
  const emptyPreview = (
    <span className="px-4 text-center text-xs text-dim">Fix the stop colors to see the gradient.</span>
  )

  return (
    <ToolLayout
      title="CSS Gradient Generator"
      description="Build linear, radial and conic CSS gradients with color stops, a live preview and copy-ready CSS"
      tag="web"
    >
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Compact preview, sticky under the toolbar on small screens. */}
        <div
          role="img"
          aria-label="Gradient preview"
          data-testid="gradient-preview-mobile"
          className="sticky top-[60px] z-20 flex h-20 items-center justify-center rounded-xl border border-border bg-muted shadow-soft lg:hidden"
          style={previewStyle}
        >
          {gradientValue ? null : emptyPreview}
        </div>

        <div className="space-y-4">
          <section aria-labelledby="gradient-settings-heading" className={`${CARD} space-y-4 p-4`}>
            <h2 id="gradient-settings-heading" className="text-sm font-semibold text-bright">
              Gradient
            </h2>
            <Segmented
              label="Gradient type"
              options={GRADIENT_TYPES.map(type => ({ value: type, label: GRADIENT_TYPE_LABELS[type] }))}
              value={state.type}
              onChange={type => update({ type })}
            />

            {showAngle && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <div
                  aria-hidden="true"
                  className="relative h-14 w-14 shrink-0 rounded-full border border-border bg-bg"
                >
                  <div className="absolute inset-0" style={{ transform: `rotate(${state.angle}deg)` }}>
                    <div className="mx-auto mt-1.5 h-[22px] w-0.5 rounded bg-accent" />
                  </div>
                  <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" />
                </div>
                <div className="min-w-[10rem] flex-1 space-y-2">
                  <div className="flex items-end gap-3">
                    <div className="w-28 shrink-0">
                      <label htmlFor="gradient-angle" className={`${LABEL} mb-1.5 block`}>
                        Angle (degrees)
                      </label>
                      <input
                        id="gradient-angle"
                        type="number"
                        min={0}
                        max={360}
                        step="any"
                        value={state.angle}
                        onChange={e => setAngle(e.target.value)}
                        className={INPUT}
                      />
                    </div>
                    <input
                      type="range"
                      aria-label="Angle slider"
                      min={0}
                      max={360}
                      step={1}
                      value={state.angle}
                      onChange={e => setAngle(e.target.value)}
                      className={`mb-2.5 w-full min-w-0 accent-accent ${FOCUS} ${SCROLL}`}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick angles">
                    {QUICK_ANGLES.map(angle => (
                      <button
                        key={angle}
                        type="button"
                        aria-label={`Set angle to ${angle} degrees`}
                        aria-pressed={state.angle === angle}
                        onClick={() => update({ angle })}
                        className={`rounded-full border px-2.5 py-1 font-mono text-[11px] ${FOCUS} ${SCROLL} ${
                          state.angle === angle
                            ? 'border-accent bg-accent/10 text-bright'
                            : 'border-border text-dim hover:border-accent hover:text-bright'
                        }`}
                      >
                        {angle}°
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {isLinear && (
              <p className="text-xs text-dim">
                {keyword ? (
                  <>
                    Direction: <span className="font-mono text-bright">{keyword}</span>
                  </>
                ) : (
                  'Direction: custom angle'
                )}
              </p>
            )}
            {state.type === 'conic' && <p className="text-xs text-dim">For conic gradients the angle is the start angle.</p>}

            {showShape && (
              <div className="space-y-1.5">
                <span className={LABEL}>Shape</span>
                <div>
                  <Segmented
                    label="Shape"
                    options={RADIAL_SHAPES.map(shape => ({ value: shape, label: RADIAL_SHAPE_LABELS[shape] }))}
                    value={state.shape}
                    onChange={shape => update({ shape })}
                  />
                </div>
              </div>
            )}

            {showCenter && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="gradient-center-x" className={`${LABEL} mb-1.5 block`}>
                    Center X (%)
                  </label>
                  <input
                    id="gradient-center-x"
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={state.x}
                    onChange={e => setCenter('x', e.target.value)}
                    className={INPUT}
                  />
                </div>
                <div>
                  <label htmlFor="gradient-center-y" className={`${LABEL} mb-1.5 block`}>
                    Center Y (%)
                  </label>
                  <input
                    id="gradient-center-y"
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={state.y}
                    onChange={e => setCenter('y', e.target.value)}
                    className={INPUT}
                  />
                </div>
              </div>
            )}
          </section>

          <section aria-labelledby="gradient-stops-heading" className={`${CARD} space-y-3 p-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="gradient-stops-heading" className="text-sm font-semibold text-bright">
                Color stops
              </h2>
              <span className="text-xs font-mono text-dim">
                {state.stops.length} of {MAX_STOPS}
              </span>
            </div>

            <div className="px-3 pb-1 pt-2">
              <div
                ref={barRef}
                className="relative h-6 rounded-md border border-border bg-muted"
                style={barValue ? { background: barValue } : undefined}
                data-testid="gradient-stop-bar"
              >
                {state.stops.map((stop, index) => {
                  const color = normalizeHexColor(stop.color)
                  return (
                    <div
                      key={stop.id}
                      role="slider"
                      tabIndex={0}
                      aria-label={`Stop ${index + 1} marker`}
                      aria-orientation="horizontal"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(clampPercent(stop.position) * 100) / 100}
                      aria-valuetext={`${Math.round(clampPercent(stop.position) * 100) / 100}%`}
                      onPointerDown={onMarkerPointerDown}
                      onPointerMove={e => onMarkerPointerMove(stop.id, e)}
                      onKeyDown={e => onMarkerKeyDown(stop, e)}
                      className={`absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full border-2 border-white shadow-md ring-1 ring-black/40 active:cursor-grabbing ${FOCUS} ${SCROLL}`}
                      style={{ left: `${clampPercent(stop.position)}%`, backgroundColor: color ?? '#808080' }}
                    />
                  )
                })}
              </div>
            </div>
            <p className="text-xs text-dim">Drag a marker, or focus it and use the arrow keys (Shift for 10%).</p>

            <ul className="space-y-2">
              {state.stops.map((stop, index) => {
                const number = index + 1
                const normalized = normalizeHexColor(stop.color)
                const invalid = normalized === null
                return (
                  <li key={stop.id} className="flex items-center gap-2">
                    <span className="w-4 shrink-0 text-center font-mono text-[11px] text-dim" aria-hidden="true">
                      {number}
                    </span>
                    <input
                      id={`stop-${stop.id}-picker`}
                      type="color"
                      aria-label={`Stop ${number} color picker`}
                      value={normalized ?? '#000000'}
                      onChange={e => updateStop(stop.id, { color: e.target.value })}
                      className={`h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-border bg-bg p-0.5 ${FOCUS} ${SCROLL}`}
                    />
                    <input
                      id={`stop-${stop.id}-hex`}
                      type="text"
                      aria-label={`Stop ${number} hex color`}
                      aria-invalid={invalid}
                      aria-describedby={invalid ? `stop-${stop.id}-error` : undefined}
                      value={stop.color}
                      onChange={e => updateStop(stop.id, { color: e.target.value })}
                      spellCheck={false}
                      autoComplete="off"
                      placeholder="#6366f1"
                      className={`input-base font-mono ${SCROLL} min-w-0 flex-1 ${invalid ? '!border-amber-500' : ''}`}
                    />
                    <input
                      id={`stop-${stop.id}-position`}
                      type="number"
                      aria-label={`Stop ${number} position (%)`}
                      min={0}
                      max={100}
                      step="any"
                      value={stop.position}
                      onChange={e => {
                        const parsed = parseNumber(e.target.value)
                        if (parsed !== null) updateStop(stop.id, { position: clampPercent(parsed) })
                      }}
                      className={`input-base font-mono ${SCROLL} w-[4.5rem] shrink-0 sm:w-20`}
                    />
                    <span className="-ml-1 shrink-0 text-xs text-dim" aria-hidden="true">
                      %
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove stop ${number}`}
                      disabled={atMinStops}
                      onClick={() => removeStop(index)}
                      className={ICON_BTN}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {invalid && (
                      <span id={`stop-${stop.id}-error`} className="sr-only">
                        Not a valid hex color.
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addStop}
                disabled={atMaxStops}
                className={`btn-primary inline-flex items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-40 ${SCROLL}`}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add color stop
              </button>
              <button type="button" onClick={reverse} className={`btn-ghost inline-flex items-center gap-1.5 ${SCROLL}`}>
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                Reverse
              </button>
              <button type="button" onClick={distribute} className={`btn-ghost inline-flex items-center gap-1.5 ${SCROLL}`}>
                <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
                Distribute evenly
              </button>
              <button type="button" onClick={randomise} className={`btn-ghost inline-flex items-center gap-1.5 ${SCROLL}`}>
                <Dices className="h-3.5 w-3.5" aria-hidden="true" />
                Randomise
              </button>
            </div>
            <p className="text-xs text-dim">Stops are sorted by position in the CSS output.</p>

            {stopMessages.length > 0 && (
              <div role="status" className="space-y-1 rounded-lg border border-amber-500/40 bg-bg p-3">
                {stopMessages.map(message => (
                  <p key={message} className="text-xs font-mono text-bright">
                    {message}
                  </p>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="gradient-presets-heading" className={`${CARD} space-y-3 p-4`}>
            <h2 id="gradient-presets-heading" className="text-sm font-semibold text-bright">
              Presets
            </h2>
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5">
              {GRADIENT_PRESETS.map(preset => (
                <li key={preset.id}>
                  <button
                    type="button"
                    aria-label={preset.name}
                    title={preset.name}
                    onClick={() => applyPreset(preset.name, preset.config)}
                    className={`group block w-full text-left ${FOCUS} ${SCROLL} rounded-lg`}
                  >
                    <span
                      aria-hidden="true"
                      className="block h-12 w-full rounded-lg border border-border transition-transform group-hover:scale-[1.03]"
                      style={{ background: buildGradientValue(preset.config) ?? undefined }}
                    />
                    <span aria-hidden="true" className="mt-1 block truncate text-[11px] text-dim">
                      {preset.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-4 lg:sticky lg:top-[68px]">
          <div className={`${CARD} hidden overflow-hidden lg:block`}>
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5">
              <h2 className="text-sm font-semibold text-bright">Preview</h2>
              <div className="flex flex-wrap justify-end gap-1.5">
                <StatChip label="type" value={GRADIENT_TYPE_LABELS[state.type].toLowerCase()} />
                <StatChip label="stops" value={String(state.stops.length)} />
                {showAngle && <StatChip label="angle" value={angleText} />}
              </div>
            </div>
            <div
              role="img"
              aria-label="Gradient preview"
              data-testid="gradient-preview"
              className="flex h-56 w-full items-center justify-center bg-muted xl:h-64"
              style={previewStyle}
            >
              {gradientValue ? null : emptyPreview}
            </div>
          </div>

          <div className={`${CARD} overflow-hidden`}>
            <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5">
              <h2 className="text-sm font-semibold text-bright">Output</h2>
              <CopyButton text={activeOutput ?? ''} disabled={!activeOutput} />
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
                      id={`gradient-tab-${t.id}`}
                      aria-selected={active}
                      aria-controls="gradient-output-panel"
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
                id="gradient-output-panel"
                aria-labelledby={`gradient-tab-${tab}`}
                className="rounded-lg border border-border bg-bg"
              >
                <pre
                  data-testid={tab === 'css' ? 'gradient-css-output' : `gradient-${tab}-output`}
                  className="whitespace-pre-wrap break-all p-3 font-mono text-sm text-bright"
                >
                  {activeOutput ?? NO_OUTPUT}
                </pre>
              </div>
              <p aria-live="polite" data-testid="gradient-status" className="break-words text-xs text-dim">
                {status}
              </p>
            </div>
          </div>

          <div className={`${CARD} p-4`}>
            <h2 className="text-sm font-semibold text-bright">Contrast of text on this gradient</h2>
            <p className="mb-3 text-xs text-dim">Worst case along the gradient, sampled between the stops.</p>
            {contrast ? (
              <ul className="space-y-2">
                {(
                  [
                    ['white', contrast.white, '#ffffff'],
                    ['black', contrast.black, '#000000'],
                  ] as const
                ).map(([name, ratio, textColor]) => (
                  <li key={name} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-16 shrink-0 items-center justify-center rounded border border-border text-sm font-bold"
                      style={{ background: gradientValue ?? undefined, color: textColor }}
                    >
                      Aa
                    </span>
                    <span className="w-32 text-xs text-dim">
                      <span className="font-mono text-bright">{ratio.toFixed(2)}:1</span> {name} text
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      <Chip pass={ratio >= 4.5} label="AA" />
                      <Chip pass={ratio >= 7} label="AAA" />
                      <Chip pass={ratio >= 3} label="AA large" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-dim">Add two valid stops to check contrast.</p>
            )}
          </div>
        </div>
      </div>
    </ToolLayout>
  )
}

/** Turns a gradient config into editor state, giving each stop a fresh React key. */
function toEditorState(config: GradientConfig, startId: number): EditorState {
  return {
    type: config.type,
    angle: config.angle,
    shape: config.shape,
    x: config.x,
    y: config.y,
    stops: config.stops.map((stop, i) => ({ ...stop, id: startId + i + 1 })),
  }
}
