import { useMemo, useState } from 'react'
import { Plus, Trash2, RotateCcw } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import {
  GRID_PRESETS,
  buildGridCss,
  buildGridHtml,
  buildGridTailwind,
  clampGridInt,
  normalizeArea,
  type GridArea,
  type GridConfig,
} from '../../../utils/cssGridGenerator'

type OutputMode = 'css-html' | 'css' | 'tailwind'

const AREA_COLORS = [
  'bg-accent/15 border-accent/40 text-bright',
  'bg-emerald-500/15 border-emerald-500/40 text-bright',
  'bg-amber-500/15 border-amber-500/40 text-bright',
  'bg-sky-500/15 border-sky-500/40 text-bright',
  'bg-rose-500/15 border-rose-500/40 text-bright',
  'bg-violet-500/15 border-violet-500/40 text-bright',
]

export default function CssGridGenerator() {
  const [config, setConfig] = useState<GridConfig>(GRID_PRESETS[0].config)
  const [selectedId, setSelectedId] = useState<string>(GRID_PRESETS[0].config.areas[0].id)
  const [outputMode, setOutputMode] = useState<OutputMode>('css-html')

  const selectedArea = useMemo(
    () => config.areas.find(a => a.id === selectedId) ?? config.areas[0] ?? null,
    [config.areas, selectedId],
  )

  const cssCode = useMemo(() => buildGridCss(config), [config])
  const htmlCode = useMemo(() => buildGridHtml(config), [config])
  const tailwindCode = useMemo(() => buildGridTailwind(config), [config])

  const activeOutput =
    outputMode === 'css'
      ? cssCode
      : outputMode === 'tailwind'
        ? tailwindCode
        : `${htmlCode}\n\n<style>\n${cssCode}\n</style>`

  const applyPreset = (presetId: string) => {
    const preset = GRID_PRESETS.find(p => p.id === presetId)
    if (!preset) return
    setConfig({
      ...preset.config,
      areas: preset.config.areas.map(a => ({ ...a })),
    })
    setSelectedId(preset.config.areas[0]?.id ?? '')
  }

  const updateGridSize = (patch: Partial<Pick<GridConfig, 'columns' | 'rows' | 'colGap' | 'rowGap' | 'rowHeight'>>) => {
    setConfig(prev => {
      const columns = clampGridInt(patch.columns ?? prev.columns, 1, 12, prev.columns)
      const rows = clampGridInt(patch.rows ?? prev.rows, 1, 8, prev.rows)
      return {
        ...prev,
        columns,
        rows,
        colGap: clampGridInt(patch.colGap ?? prev.colGap, 0, 64, prev.colGap),
        rowGap: clampGridInt(patch.rowGap ?? prev.rowGap, 0, 64, prev.rowGap),
        rowHeight: clampGridInt(patch.rowHeight ?? prev.rowHeight, 40, 240, prev.rowHeight),
        areas: prev.areas.map(area => normalizeArea(area, columns, rows)),
      }
    })
  }

  const updateArea = (id: string, patch: Partial<GridArea>) => {
    setConfig(prev => ({
      ...prev,
      areas: prev.areas.map(area => {
        if (area.id !== id) return area
        return normalizeArea({ ...area, ...patch }, prev.columns, prev.rows)
      }),
    }))
  }

  const addArea = () => {
    const nextNum = config.areas.length + 1
    const newArea: GridArea = {
      id: `area-${Date.now()}`,
      label: `Area ${nextNum}`,
      colStart: 1,
      colSpan: 1,
      rowStart: 1,
      rowSpan: 1,
    }
    setConfig(prev => ({ ...prev, areas: [...prev.areas, newArea] }))
    setSelectedId(newArea.id)
  }

  const removeArea = (id: string) => {
    setConfig(prev => {
      if (prev.areas.length <= 1) return prev
      const areas = prev.areas.filter(a => a.id !== id)
      if (selectedId === id) setSelectedId(areas[0]?.id ?? '')
      return { ...prev, areas }
    })
  }

  return (
    <ToolLayout
      title="CSS Grid Generator"
      description="Design CSS Grid layouts visually with presets, custom gaps, and spanning areas. Copy clean CSS, HTML, or Tailwind markup."
      tag="css"
    >
      <div className="space-y-6">
        {/* Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-subtle">Presets</span>
          {GRID_PRESETS.map(preset => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              title={preset.description}
              className="rounded-md bg-surface px-3 py-1.5 text-xs font-medium text-bright shadow-soft transition-colors hover:bg-border/60"
            >
              {preset.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyPreset(GRID_PRESETS[0].id)}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-dim transition-colors hover:text-bright"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>

        {/* Grid track controls */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div>
            <label htmlFor="grid-cols" className="mb-1 block text-xs text-dim">Columns (1–12)</label>
            <input
              id="grid-cols"
              type="number"
              min={1}
              max={12}
              value={config.columns}
              onChange={e => updateGridSize({ columns: Number(e.target.value) })}
              className="input-base tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="grid-rows" className="mb-1 block text-xs text-dim">Rows (1–8)</label>
            <input
              id="grid-rows"
              type="number"
              min={1}
              max={8}
              value={config.rows}
              onChange={e => updateGridSize({ rows: Number(e.target.value) })}
              className="input-base tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="grid-col-gap" className="mb-1 block text-xs text-dim">Col Gap (px)</label>
            <input
              id="grid-col-gap"
              type="number"
              min={0}
              max={64}
              value={config.colGap}
              onChange={e => updateGridSize({ colGap: Number(e.target.value) })}
              className="input-base tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="grid-row-gap" className="mb-1 block text-xs text-dim">Row Gap (px)</label>
            <input
              id="grid-row-gap"
              type="number"
              min={0}
              max={64}
              value={config.rowGap}
              onChange={e => updateGridSize({ rowGap: Number(e.target.value) })}
              className="input-base tabular-nums"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="grid-row-height" className="mb-1 block text-xs text-dim">Row Height (px)</label>
            <input
              id="grid-row-height"
              type="number"
              min={40}
              max={240}
              value={config.rowHeight}
              onChange={e => updateGridSize({ rowHeight: Number(e.target.value) })}
              className="input-base tabular-nums"
            />
          </div>
        </div>

        {/* Live Grid Preview */}
        <div className="rounded-xl border border-border bg-surface p-4 shadow-soft">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-dim">Live preview · Click any area to edit</span>
            <button
              type="button"
              onClick={addArea}
              className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent transition-opacity hover:opacity-85"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add area
            </button>
          </div>
          <div
            className="grid rounded-lg border border-dashed border-border bg-bg p-3"
            style={{
              gridTemplateColumns: `repeat(${config.columns}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${config.rows}, minmax(${Math.min(config.rowHeight, 120)}px, auto))`,
              columnGap: `${config.colGap}px`,
              rowGap: `${config.rowGap}px`,
            }}
          >
            {config.areas.map((raw, idx) => {
              const area = normalizeArea(raw, config.columns, config.rows)
              const active = selectedArea?.id === area.id
              const colorClass = AREA_COLORS[idx % AREA_COLORS.length]
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setSelectedId(area.id)}
                  className={`flex min-w-0 flex-col items-center justify-center rounded-lg border px-2 py-3 text-center transition-all ${colorClass} ${
                    active ? 'ring-2 ring-accent ring-offset-1 ring-offset-bg' : 'hover:opacity-90'
                  }`}
                  style={{
                    gridColumn: `${area.colStart} / span ${area.colSpan}`,
                    gridRow: `${area.rowStart} / span ${area.rowSpan}`,
                  }}
                >
                  <span className="truncate text-xs font-semibold">{area.label}</span>
                  <span className="mt-0.5 text-[10px] font-mono text-dim tabular-nums">
                    c{area.colStart}×{area.colSpan} · r{area.rowStart}×{area.rowSpan}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Selected Area Editor */}
        {selectedArea && (
          <div className="rounded-xl border border-border bg-surface p-4 shadow-soft">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-bright">Editing: {selectedArea.label}</span>
              <button
                type="button"
                onClick={() => removeArea(selectedArea.id)}
                disabled={config.areas.length <= 1}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="area-label" className="mb-1 block text-xs text-dim">Label</label>
                <input
                  id="area-label"
                  type="text"
                  value={selectedArea.label}
                  onChange={e => updateArea(selectedArea.id, { label: e.target.value })}
                  className="input-base font-sans"
                />
              </div>
              <div>
                <label htmlFor="area-col-start" className="mb-1 block text-xs text-dim">Col Start</label>
                <input
                  id="area-col-start"
                  type="number"
                  min={1}
                  max={config.columns}
                  value={selectedArea.colStart}
                  onChange={e => updateArea(selectedArea.id, { colStart: Number(e.target.value) })}
                  className="input-base tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="area-col-span" className="mb-1 block text-xs text-dim">Col Span</label>
                <input
                  id="area-col-span"
                  type="number"
                  min={1}
                  max={config.columns - selectedArea.colStart + 1}
                  value={selectedArea.colSpan}
                  onChange={e => updateArea(selectedArea.id, { colSpan: Number(e.target.value) })}
                  className="input-base tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="area-row-start" className="mb-1 block text-xs text-dim">Row Start</label>
                <input
                  id="area-row-start"
                  type="number"
                  min={1}
                  max={config.rows}
                  value={selectedArea.rowStart}
                  onChange={e => updateArea(selectedArea.id, { rowStart: Number(e.target.value) })}
                  className="input-base tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="area-row-span" className="mb-1 block text-xs text-dim">Row Span</label>
                <input
                  id="area-row-span"
                  type="number"
                  min={1}
                  max={config.rows - selectedArea.rowStart + 1}
                  value={selectedArea.rowSpan}
                  onChange={e => updateArea(selectedArea.id, { rowSpan: Number(e.target.value) })}
                  className="input-base tabular-nums"
                />
              </div>
            </div>
          </div>
        )}

        {/* Code Output */}
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div className="inline-flex gap-0.5 rounded-lg bg-border/50 p-0.5" role="tablist" aria-label="Output format">
              {([
                ['css-html', 'CSS + HTML'],
                ['css', 'CSS only'],
                ['tailwind', 'Tailwind'],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={outputMode === mode}
                  onClick={() => setOutputMode(mode)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    outputMode === mode ? 'bg-surface text-bright shadow-soft' : 'text-dim hover:text-bright'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <CopyButton text={activeOutput} size="sm" label="Copy code" />
          </div>
          <pre className="max-h-96 overflow-x-auto bg-bg p-4 font-mono text-xs leading-relaxed text-bright">
            {activeOutput}
          </pre>
        </div>
      </div>
    </ToolLayout>
  )
}
