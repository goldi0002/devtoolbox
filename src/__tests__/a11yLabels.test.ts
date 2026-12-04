import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import CssUnitConverter from '../components/tools/CssUnitConverter'

describe('CssUnitConverter labels', () => {
  const html = renderToStaticMarkup(createElement(CssUnitConverter))
  it('associates every label with an existing control id', () => {
    const fors = [...html.matchAll(/<label[^>]*\bfor="([^"]+)"/g)].map((m) => m[1])
    expect(fors.length).toBeGreaterThanOrEqual(8)
    for (const id of fors) expect(html).toContain(`id="${id}"`)
    expect(html.match(/<label\b/g)?.length).toBe(fors.length)
  })
  it('labels the unit select', () => {
    expect(html).toMatch(/<select[^>]*aria-label="Unit"/)
  })
})
