import { useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import { SAMPLE_HEX, getHarmonies } from '../../../utils/color'
import {
  contrastAgainst,
  formatColor,
  getTintShadeScale,
  parseColorInput,
  pushRecent,
  readableText,
} from '../../../utils/colorExtras'

const CARD = 'rounded-xl bg-surface shadow-soft'
const LABEL = 'text-[11px] font-semibold uppercase tracking-wider text-dim'
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'
const CHECKER =
  'repeating-conic-gradient(#d4d4d4 0% 25%, #ffffff 0% 50%) 50% / 16px 16px'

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

export default function ColorConverter() {
  const [input, setInput] = useState(SAMPLE_HEX)
  const [recent, setRecent] = useState<string[]>([])
  const color = useMemo(() => parseColorInput(input), [input])
  const harmonies = useMemo(() => getHarmonies(color.rgb), [color.rgb])
  const formats = useMemo(() => formatColor(color), [color])
  const contrast = useMemo(() => contrastAgainst(color.rgb), [color.rgb])
  const scale = useMemo(() => getTintShadeScale(color.rgb), [color.rgb])
  const hasText = input.trim().length > 0

  const commit = (value: string) => {
    setInput(value)
    const parsed = parseColorInput(value)
    if (!parsed.error) setRecent(r => pushRecent(r, parsed.hex))
  }
  const remember = () => {
    if (hasText && !color.error) setRecent(r => pushRecent(r, color.hex))
  }

  const alphaText = color.alpha < 1 ? ` at ${Math.round(color.alpha * 100)}% opacity` : ''
  const summary = color.error
    ? 'Showing the default color while the input is invalid.'
    : `${color.hex}${alphaText}. rgb(${color.rgb.r}, ${color.rgb.g}, ${color.rgb.b}), hsl(${color.hsl.h}, ${color.hsl.s}%, ${color.hsl.l}%).`

  return (
    <ToolLayout
      title="Color Converter"
      description="Convert HEX, RGB, HSL, HWB and OKLCH values instantly with a live preview"
      tag="web"
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-4">
          <div className={`${CARD} overflow-hidden`}>
            <div className="relative h-36 sm:h-44" style={{ background: CHECKER }}>
              <div
                className="absolute inset-0"
                style={{ backgroundColor: color.hex, opacity: color.alpha }}
                role="img"
                aria-label={`Color preview ${color.hex}`}
                data-testid="color-preview"
              />
            </div>
            <div className="space-y-3 p-4">
              <div className="flex items-end gap-3">
                <div className="min-w-0 flex-1">
                  <label htmlFor="color-input" className={`${LABEL} mb-1.5 block`}>Color input</label>
                  <input
                    id="color-input"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onBlur={remember}
                    onKeyDown={e => { if (e.key === 'Enter') remember() }}
                    className="input-base w-full font-mono"
                    placeholder="#7c3aed"
                    spellCheck={false}
                    autoComplete="off"
                    aria-invalid={color.error ? true : undefined}
                    aria-describedby={color.error ? 'color-input-error' : 'color-input-help'}
                  />
                </div>
                <div className="shrink-0">
                  <label htmlFor="color-picker" className="sr-only">Color picker</label>
                  <input
                    id="color-picker"
                    type="color"
                    value={color.hex.toLowerCase()}
                    onChange={e => commit(e.target.value.toUpperCase())}
                    className={`h-10 w-12 cursor-pointer rounded border border-border bg-bg p-0.5 ${FOCUS}`}
                  />
                </div>
              </div>

              {color.error ? (
                <div id="color-input-error" role="alert" className="rounded-lg border border-border bg-bg p-3 text-xs text-dim">
                  <p className="font-semibold text-bright">{color.error}</p>
                  <p className="mt-1">Accepted formats: <span className="font-mono">#7c3aed</span>, <span className="font-mono">#abc</span>, <span className="font-mono">#7c3aed80</span>, <span className="font-mono">rgb(124, 58, 237)</span>, <span className="font-mono">hsl(262, 83%, 58%)</span>, <span className="font-mono">hwb(262 23% 7%)</span>, <span className="font-mono">rebeccapurple</span></p>
                </div>
              ) : (
                <p id="color-input-help" className="text-[11px] font-mono text-dim">
                  Examples: #0EA5E9 · rgb(14,165,233) · hsl(199, 89%, 48%) · tomato
                </p>
              )}

              <p aria-live="polite" className="text-xs text-dim break-words">{summary}</p>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => commit(SAMPLE_HEX)} className="btn-primary">Load sample</button>
                <button type="button" onClick={() => setInput('')} className="btn-ghost">Clear</button>
              </div>
            </div>
          </div>

          <div className={`${CARD} p-4`}>
            <h2 className="text-sm font-semibold text-bright">Contrast (WCAG)</h2>
            <p className="mb-3 text-xs text-dim">How readable text is on {color.hex}.</p>
            <ul className="space-y-2">
              {contrast.map(c => (
                <li key={c.against} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span
                    className="flex h-9 w-16 shrink-0 items-center justify-center rounded border border-border"
                    style={{ backgroundColor: color.hex }}
                    aria-hidden="true"
                  >
                    <span className="h-3 w-8 rounded-sm" style={{ backgroundColor: c.against === 'white' ? '#FFFFFF' : '#000000' }} />
                  </span>
                  <span className="w-28 text-xs text-dim">
                    <span className="font-mono text-bright">{c.ratio.toFixed(2)}:1</span> on {c.against}
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <Chip pass={c.aaNormal} label="AA" />
                    <Chip pass={c.aaaNormal} label="AAA" />
                    <Chip pass={c.aaLarge} label="AA large" />
                    <Chip pass={c.aaaLarge} label="AAA large" />
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {recent.length > 0 && (
            <div className={`${CARD} p-4`}>
              <h2 className="mb-2 text-sm font-semibold text-bright">Recent colors</h2>
              <ul className="flex flex-wrap gap-2">
                {recent.map(hex => (
                  <li key={hex}>
                    <button
                      type="button"
                      onClick={() => setInput(hex)}
                      aria-label={`Use recent color ${hex}`}
                      title={hex}
                      className={`h-8 w-8 rounded-full border border-border ${FOCUS}`}
                      style={{ backgroundColor: hex }}
                    />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className={`${CARD} p-4`}>
            <h2 className="mb-2 text-sm font-semibold text-bright">Formats</h2>
            <ul className="divide-y divide-border/60">
              {formats.map(f => (
                <li key={f.key} className="flex items-center gap-3 py-1.5">
                  <span className="w-16 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-dim">{f.label}</span>
                  <span className="min-w-0 flex-1 break-all font-mono text-sm text-bright" data-testid={`format-${f.key}`}>{f.value}</span>
                  <CopyButton
                    text={f.value}
                    aria-label={`Copy ${f.label}`}
                    className="!text-dim"
                  />
                </li>
              ))}
            </ul>
          </div>

          <div className={`${CARD} p-4`}>
            <h2 className="text-sm font-semibold text-bright">Tints and shades</h2>
            <p className="mb-3 text-xs text-dim">Mixed with white and black. Click a step to use it.</p>
            <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-9">
              {scale.map(step => (
                <li key={step.label}>
                  <button
                    type="button"
                    onClick={() => commit(step.hex)}
                    aria-label={`Use ${step.label} color ${step.hex}`}
                    aria-current={step.isBase ? 'true' : undefined}
                    title={`${step.label} ${step.hex}`}
                    className={`flex h-14 w-full items-end justify-center rounded border pb-1 font-mono text-[10px] ${FOCUS} ${
                      step.isBase ? 'border-2 border-accent' : 'border-border'
                    }`}
                    style={{ backgroundColor: step.hex, color: readableText(parseColorInput(step.hex).rgb) }}
                  >
                    {step.hex.slice(1)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <section aria-labelledby="color-harmonies-heading" className={`${CARD} space-y-3 p-4`}>
            <div>
              <h2 id="color-harmonies-heading" className="text-sm font-semibold text-bright">Color harmonies</h2>
              <p className="text-xs text-dim">Hue shifts of {color.hex} in HSL. Click a swatch to use it as the color.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {harmonies.map(harmony => (
                <div key={harmony.kind}>
                  <div className={`${LABEL} mb-2`}>{harmony.title}</div>
                  <div className="flex flex-wrap gap-2">
                    {harmony.swatches.map(swatch => (
                      <button
                        key={swatch.label}
                        type="button"
                        onClick={() => commit(swatch.hex)}
                        aria-label={`Use ${harmony.title.toLowerCase()} color ${swatch.hex} (${swatch.label})`}
                        title={`${swatch.hex} (${swatch.label})`}
                        className={`flex items-center gap-2 rounded border border-border bg-bg px-2 py-1.5 transition-colors hover:border-accent ${FOCUS}`}
                      >
                        <span className="h-6 w-6 rounded border border-border/60" style={{ backgroundColor: swatch.hex }} aria-hidden="true" />
                        <span className="font-mono text-xs text-bright">{swatch.hex}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </ToolLayout>
  )
}
