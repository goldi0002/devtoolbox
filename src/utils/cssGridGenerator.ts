export interface GridArea {
  id: string
  label: string
  colStart: number
  colSpan: number
  rowStart: number
  rowSpan: number
}

export interface GridConfig {
  columns: number
  rows: number
  colGap: number
  rowGap: number
  rowHeight: number
  areas: GridArea[]
}

export interface GridPreset {
  id: string
  name: string
  description: string
  config: GridConfig
}

export function clampGridInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.max(min, Math.min(max, Math.round(value)))
}

export const GRID_PRESETS: GridPreset[] = [
  {
    id: 'holy-grail',
    name: 'Holy Grail',
    description: 'Header, sidebar, main content, aside, and footer.',
    config: {
      columns: 4,
      rows: 3,
      colGap: 16,
      rowGap: 16,
      rowHeight: 84,
      areas: [
        { id: 'header', label: 'Header', colStart: 1, colSpan: 4, rowStart: 1, rowSpan: 1 },
        { id: 'sidebar', label: 'Sidebar', colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
        { id: 'main', label: 'Main', colStart: 2, colSpan: 2, rowStart: 2, rowSpan: 1 },
        { id: 'aside', label: 'Aside', colStart: 4, colSpan: 1, rowStart: 2, rowSpan: 1 },
        { id: 'footer', label: 'Footer', colStart: 1, colSpan: 4, rowStart: 3, rowSpan: 1 },
      ],
    },
  },
  {
    id: 'dashboard',
    name: 'Dashboard',
    description: 'Left rail navigation, top bar, KPI row, and wide chart area.',
    config: {
      columns: 4,
      rows: 3,
      colGap: 16,
      rowGap: 16,
      rowHeight: 84,
      areas: [
        { id: 'nav', label: 'Nav', colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 3 },
        { id: 'topbar', label: 'Topbar', colStart: 2, colSpan: 3, rowStart: 1, rowSpan: 1 },
        { id: 'kpi-1', label: 'Chart', colStart: 2, colSpan: 2, rowStart: 2, rowSpan: 2 },
        { id: 'feed', label: 'Activity', colStart: 4, colSpan: 1, rowStart: 2, rowSpan: 2 },
      ],
    },
  },
  {
    id: 'bento',
    name: 'Bento',
    description: 'Asymmetric feature showcase grid.',
    config: {
      columns: 4,
      rows: 3,
      colGap: 14,
      rowGap: 14,
      rowHeight: 84,
      areas: [
        { id: 'hero', label: 'Feature', colStart: 1, colSpan: 2, rowStart: 1, rowSpan: 2 },
        { id: 'stat-a', label: 'Card A', colStart: 3, colSpan: 1, rowStart: 1, rowSpan: 1 },
        { id: 'stat-b', label: 'Card B', colStart: 4, colSpan: 1, rowStart: 1, rowSpan: 1 },
        { id: 'wide', label: 'Wide', colStart: 3, colSpan: 2, rowStart: 2, rowSpan: 1 },
        { id: 'bottom-l', label: 'Footer L', colStart: 1, colSpan: 3, rowStart: 3, rowSpan: 1 },
        { id: 'bottom-r', label: 'Footer R', colStart: 4, colSpan: 1, rowStart: 3, rowSpan: 1 },
      ],
    },
  },
  {
    id: 'two-col',
    name: 'Two-Column',
    description: 'Classic 12-column content plus sidebar split.',
    config: {
      columns: 12,
      rows: 1,
      colGap: 24,
      rowGap: 16,
      rowHeight: 160,
      areas: [
        { id: 'content', label: 'Content', colStart: 1, colSpan: 8, rowStart: 1, rowSpan: 1 },
        { id: 'sidebar', label: 'Sidebar', colStart: 9, colSpan: 4, rowStart: 1, rowSpan: 1 },
      ],
    },
  },
  {
    id: 'gallery',
    name: 'Card Gallery',
    description: 'Uniform 3x2 responsive card grid.',
    config: {
      columns: 3,
      rows: 2,
      colGap: 16,
      rowGap: 16,
      rowHeight: 100,
      areas: [
        { id: 'card-1', label: 'Card 1', colStart: 1, colSpan: 1, rowStart: 1, rowSpan: 1 },
        { id: 'card-2', label: 'Card 2', colStart: 2, colSpan: 1, rowStart: 1, rowSpan: 1 },
        { id: 'card-3', label: 'Card 3', colStart: 3, colSpan: 1, rowStart: 1, rowSpan: 1 },
        { id: 'card-4', label: 'Card 4', colStart: 1, colSpan: 1, rowStart: 2, rowSpan: 1 },
        { id: 'card-5', label: 'Card 5', colStart: 2, colSpan: 1, rowStart: 2, rowSpan: 1 },
        { id: 'card-6', label: 'Card 6', colStart: 3, colSpan: 1, rowStart: 2, rowSpan: 1 },
      ],
    },
  },
]

function safeClassName(label: string, fallback: string): string {
  const cleaned = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || fallback
}

export function normalizeArea(area: GridArea, columns: number, rows: number): GridArea {
  const colStart = clampGridInt(area.colStart, 1, columns, 1)
  const colSpan = clampGridInt(area.colSpan, 1, columns - colStart + 1, 1)
  const rowStart = clampGridInt(area.rowStart, 1, rows, 1)
  const rowSpan = clampGridInt(area.rowSpan, 1, rows - rowStart + 1, 1)
  return { ...area, colStart, colSpan, rowStart, rowSpan }
}

export function buildGridCss(config: GridConfig): string {
  const lines = [
    '.grid-layout {',
    '  display: grid;',
    `  grid-template-columns: repeat(${config.columns}, minmax(0, 1fr));`,
    `  grid-template-rows: repeat(${config.rows}, minmax(${config.rowHeight}px, auto));`,
    config.colGap === config.rowGap
      ? `  gap: ${config.colGap}px;`
      : `  gap: ${config.rowGap}px ${config.colGap}px;`,
    '}',
  ]

  config.areas.forEach((raw, idx) => {
    const area = normalizeArea(raw, config.columns, config.rows)
    const cls = safeClassName(area.label, `item-${idx + 1}`)
    lines.push('')
    lines.push(`.grid-${cls} {`)
    lines.push(
      area.colSpan > 1
        ? `  grid-column: ${area.colStart} / span ${area.colSpan};`
        : `  grid-column: ${area.colStart};`,
    )
    lines.push(
      area.rowSpan > 1
        ? `  grid-row: ${area.rowStart} / span ${area.rowSpan};`
        : `  grid-row: ${area.rowStart};`,
    )
    lines.push('}')
  })

  return lines.join('\n')
}

export function buildGridHtml(config: GridConfig): string {
  const items = config.areas.map((raw, idx) => {
    const cls = safeClassName(raw.label, `item-${idx + 1}`)
    return `  <div class="grid-${cls}">${raw.label}</div>`
  })
  return ['<div class="grid-layout">', ...items, '</div>'].join('\n')
}

export function buildGridTailwind(config: GridConfig): string {
  const gapClass =
    config.colGap === config.rowGap
      ? `gap-[${config.colGap}px]`
      : `gap-x-[${config.colGap}px] gap-y-[${config.rowGap}px]`
  const items = config.areas.map(raw => {
    const area = normalizeArea(raw, config.columns, config.rows)
    const classes = [
      `col-start-${area.colStart}`,
      area.colSpan > 1 ? `col-span-${area.colSpan}` : '',
      `row-start-${area.rowStart}`,
      area.rowSpan > 1 ? `row-span-${area.rowSpan}` : '',
    ]
      .filter(Boolean)
      .join(' ')
    return `  <div class="${classes}">${area.label}</div>`
  })

  return [
    `<div class="grid grid-cols-${config.columns} grid-rows-${config.rows} ${gapClass}">`,
    ...items,
    '</div>',
  ].join('\n')
}
