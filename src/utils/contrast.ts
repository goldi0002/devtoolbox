/** WCAG 2.x colour-contrast helpers (pure, no DOM). */

export type Rgb = readonly [number, number, number]

function channel(v: number): number {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** Relative luminance as defined by WCAG 2.x. */
export function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** Contrast ratio between two colours, from 1 to 21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

/**
 * Reads every `:root` / `[data-theme="…"]` block in a stylesheet and returns its
 * `--color-<name>-rgb: R G B;` tokens, keyed by theme (`light` for `:root`).
 */
export function parseThemeTokens(css: string): Record<string, Record<string, Rgb>> {
  const themes: Record<string, Record<string, Rgb>> = {}
  const blockRe = /(?::root|\[data-theme="([\w-]+)"\])\s*\{([^}]*)\}/g
  for (const block of css.matchAll(blockRe)) {
    const name = block[1] ?? 'light'
    const tokens: Record<string, Rgb> = {}
    for (const m of block[2].matchAll(/--color-([\w-]+)-rgb:\s*(\d+)\s+(\d+)\s+(\d+)\s*;/g)) {
      tokens[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])]
    }
    if (Object.keys(tokens).length > 0) themes[name] = { ...themes[name], ...tokens }
  }
  return themes
}
