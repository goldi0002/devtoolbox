import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import MetaTagGenerator from '../components/tools/web-tools/MetaTagGenerator'

describe('MetaTagGenerator image preview', () => {
  it('does not render an <img> by default even though the sample has an image URL', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(MetaTagGenerator)))
    expect(html).toContain('https://example.com/images/analytical-engine.png') // in the generated tags
    expect(html).not.toMatch(/<img\b/)
    expect(html).toContain('Load image preview')
    expect(html).toContain('Preview loads this URL from its server')
  })
})
