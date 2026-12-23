import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const CSS_GRID_GENERATOR_META: ToolMeta = {
  slug: 'css-grid-generator',
  name: 'CSS Grid Generator',
  description: 'Build CSS Grid layouts visually with presets, custom gaps, and spanning areas, then copy clean CSS, HTML, or Tailwind markup.',
  category: 'web-tools',
  tag: 'CSS',
  icon: 'Boxes',
  keywords: [
    'css grid generator',
    'css grid layout builder',
    'visual css grid',
    'tailwind grid generator',
    'holy grail layout css',
    'bento grid generator',
    'css grid template',
    'grid column span generator',
  ],
  toolComponent: lazy(() => import('../../components/tools/web-tools/CssGridGenerator')),
  about: {
    summary:
      'CSS Grid Generator lets you prototype responsive CSS Grid layouts visually without hand-counting track lines. Pick a starting preset such as Holy Grail, Dashboard, Bento, Two-Column, or Card Gallery, adjust columns, rows, gaps, and row height, click any area to rename or span it across tracks, and copy the generated CSS + HTML, CSS only, or Tailwind classes.',
    useCases: [
      'Scaffolding dashboard, holy grail, and bento showcase layouts quickly',
      'Testing how column and row spans interact before writing stylesheet rules',
      'Converting a layout sketch into copy-ready CSS Grid or Tailwind utility classes',
      'Experimenting with uneven horizontal and vertical gaps in a live grid canvas',
    ],
    features: [
      'Five built-in presets: Holy Grail, Dashboard, Bento, Two-Column, and Card Gallery',
      'Adjustable columns (1–12), rows (1–8), column gap, row gap, and minimum row height',
      'Interactive preview canvas to select, add, remove, rename, and span grid areas',
      'Automatic track clamping so areas stay inside the defined grid bounds',
      'One-click copy for CSS + HTML, CSS only, or Tailwind CSS utility markup',
    ],
    tip: 'Use the Two-Column preset for classic 12-column editorial layouts (8/4 split), or click any area on the canvas to adjust col start, col span, row start, and row span.',
  },
  addedAt: '2026-12-23',
  complexity: 'moderate',
  featured: true,
  isNew: true,
  status: 'stable',
  seo: {
    title: 'CSS Grid Generator: Free Online Layout & Tailwind Builder | ToolBox4Devs',
    description: 'Build CSS Grid layouts visually with presets, custom gaps, and spanning areas. Copy ready-to-use CSS, HTML, or Tailwind markup directly in your browser.',
    extraKeywords: ['css grid builder', 'interactive css grid', 'tailwind css grid maker'],
  },
  guide: {
    steps: [
      { name: 'Pick a layout preset', text: 'Start from Holy Grail, Dashboard, Bento, Two-Column, or Card Gallery, or keep the default layout.' },
      { name: 'Tune grid tracks and gaps', text: 'Set the number of columns (1–12), rows (1–8), column gap, row gap, and minimum row height.' },
      { name: 'Edit or add grid areas', text: 'Click any block on the preview canvas to rename it, change its start track and span, or add and remove areas.' },
      { name: 'Copy CSS, HTML, or Tailwind', text: 'Switch between the CSS + HTML, CSS only, and Tailwind tabs, then copy the generated markup.' },
    ],
    faqs: [
      {
        question: 'Does the generated CSS use fr units?',
        answer: 'Yes. Columns use repeat(N, minmax(0, 1fr)) so tracks share available space evenly and prevent wide content from overflowing their cells.',
      },
      {
        question: 'Can I export Tailwind CSS classes?',
        answer: 'Yes. Switch to the Tailwind tab to copy a div container using grid-cols-*, grid-rows-*, arbitrary gap values, and col-start/col-span utilities.',
      },
      {
        question: 'What happens if I shrink columns or rows below an area span?',
        answer: 'Every area is automatically clamped inside the new grid bounds so your generated grid-column and grid-row rules stay valid.',
      },
    ],
    example: {
      title: 'Two-Column 12-column preset exported as CSS.',
      input: 'Preset: Two-Column (12 cols, 1 row, colGap: 24px, rowGap: 16px, rowHeight: 160px)',
      output: '.grid-layout {\n  display: grid;\n  grid-template-columns: repeat(12, minmax(0, 1fr));\n  grid-template-rows: repeat(1, minmax(160px, auto));\n  gap: 16px 24px;\n}\n\n.grid-content {\n  grid-column: 1 / span 8;\n  grid-row: 1;\n}\n\n.grid-sidebar {\n  grid-column: 9 / span 4;\n  grid-row: 1;\n}',
      inputLabel: 'Grid configuration',
      outputLabel: 'Generated CSS',
    },
  },
}
