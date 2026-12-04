import { readStorage, writeStorage } from '../lib/storage'
import { reportError } from '../utils/errors'

export type SansFontId = 'dm-sans' | 'inter' | 'geist' | 'plus-jakarta' | 'space-grotesk' | 'system'
export type MonoFontId = 'jetbrains-mono' | 'fira-code' | 'geist-mono' | 'monospace'

export interface FontOption<T extends string = string> {
  id: T
  label: string
  sample: string
  family: string
  /** Imports the self-hosted @fontsource CSS (bundled by Vite, served from our own origin). */
  load?: () => Promise<unknown>
}

export const SANS_FONTS: FontOption<SansFontId>[] = [
  {
    id: 'system',
    label: 'System (SF Pro on Mac)',
    sample: 'Native OS system font',
    family: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, Roboto, sans-serif'
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    sample: 'Clean geometric modern',
    family: '"DM Sans", system-ui, -apple-system, sans-serif',
    load: () => Promise.all([import('@fontsource/dm-sans/latin-400.css'), import('@fontsource/dm-sans/latin-500.css')])
  },
  {
    id: 'inter',
    label: 'Inter',
    sample: 'Ultra legible UI standard',
    family: '"Inter", system-ui, -apple-system, sans-serif',
    load: () => Promise.all([import('@fontsource/inter/latin-400.css'), import('@fontsource/inter/latin-500.css'), import('@fontsource/inter/latin-600.css')])
  },
  {
    id: 'geist',
    label: 'Geist',
    sample: 'Precision technical typeface',
    family: '"Geist Sans", "Geist", system-ui, -apple-system, sans-serif',
    load: () => Promise.all([import('@fontsource/geist-sans/latin-400.css'), import('@fontsource/geist-sans/latin-500.css'), import('@fontsource/geist-sans/latin-600.css')])
  },
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta',
    sample: 'Refined contemporary sans',
    family: '"Plus Jakarta Sans", system-ui, sans-serif',
    load: () => Promise.all([import('@fontsource/plus-jakarta-sans/latin-400.css'), import('@fontsource/plus-jakarta-sans/latin-500.css'), import('@fontsource/plus-jakarta-sans/latin-600.css')])
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    sample: 'Expressive tech monospace feel',
    family: '"Space Grotesk", system-ui, sans-serif',
    load: () => Promise.all([import('@fontsource/space-grotesk/latin-400.css'), import('@fontsource/space-grotesk/latin-500.css'), import('@fontsource/space-grotesk/latin-600.css')])
  }
]

export const MONO_FONTS: FontOption<MonoFontId>[] = [
  {
    id: 'monospace',
    label: 'System Monospace (SF Mono on Mac)',
    sample: 'printf("hello\\n");',
    family: 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    sample: 'const code = 0x4F;',
    family: '"JetBrains Mono", "Fira Code", monospace',
    load: () => Promise.all([import('@fontsource/jetbrains-mono/latin-400.css'), import('@fontsource/jetbrains-mono/latin-500.css'), import('@fontsource/jetbrains-mono/latin-600.css')])
  },
  {
    id: 'fira-code',
    label: 'Fira Code',
    sample: 'fn() => value != null',
    family: '"Fira Code", "JetBrains Mono", monospace',
    load: () => Promise.all([import('@fontsource/fira-code/latin-400.css'), import('@fontsource/fira-code/latin-500.css')])
  },
  {
    id: 'geist-mono',
    label: 'Geist Mono',
    sample: 'import { hash } from "crypto"',
    family: '"Geist Mono", monospace',
    load: () => Promise.all([import('@fontsource/geist-mono/latin-400.css'), import('@fontsource/geist-mono/latin-500.css')])
  }
]

/**
 * The default fonts are the operating system's (SF Pro / SF Mono on Apple
 * devices), so a first visit makes no font requests at all. Every other family
 * is self-hosted (@fontsource, bundled by Vite) and fetched from our own origin
 * the first time it is chosen. Nothing is requested from Google Fonts or any
 * other third-party origin.
 */
export function loadFontStylesheet(font: FontOption) {
  if (!font.load || typeof document === 'undefined') return
  font.load().catch(error => reportError(`Failed to load font ${font.label}`, error))
}

export function getInitialSansFont(): SansFontId {
  if (typeof window === 'undefined') return 'system'
  const stored = readStorage('localStorage', 'font_sans') as SansFontId | null
  if (stored && SANS_FONTS.some(f => f.id === stored)) return stored
  return 'system'
}

export function getInitialMonoFont(): MonoFontId {
  if (typeof window === 'undefined') return 'monospace'
  const stored = readStorage('localStorage', 'font_mono') as MonoFontId | null
  if (stored && MONO_FONTS.some(f => f.id === stored)) return stored
  return 'monospace'
}

export function applySansFont(fontId: SansFontId) {
  const font = SANS_FONTS.find(f => f.id === fontId) || SANS_FONTS[0]
  loadFontStylesheet(font)
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--font-sans', font.family)
    document.documentElement.setAttribute('data-font-sans', fontId)
  }
  writeStorage('localStorage', 'font_sans', fontId)
}

export function applyMonoFont(fontId: MonoFontId) {
  const font = MONO_FONTS.find(f => f.id === fontId) || MONO_FONTS[0]
  loadFontStylesheet(font)
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--font-mono', font.family)
    document.documentElement.setAttribute('data-font-mono', fontId)
  }
  writeStorage('localStorage', 'font_mono', fontId)
}

export function initCustomFonts() {
  try {
    const sans = getInitialSansFont()
    const mono = getInitialMonoFont()
    applySansFont(sans)
    applyMonoFont(mono)
  } catch (error) {
    reportError('Failed to initialize custom fonts', error)
  }
}
