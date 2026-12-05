import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import UrlEncoderDecoder from '../components/tools/encode-tools/UrlEncoderDecoder'

describe('UrlEncoderDecoder markup', () => {
  const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(UrlEncoderDecoder)))

  it('labels the mode and scope controls and the options', () => {
    expect(html).toContain('aria-label="Mode"')
    expect(html).toContain('aria-label="Encoding scope"')
    expect(html).toContain('Form encoding (+ means space)')
    expect(html).toContain('Highlight changes')
  })
  it('explains the active scope in plain words and offers examples', () => {
    expect(html).toContain('encodeURIComponent')
    expect(html).toContain('Query value')
    expect(html).toContain('Web address')
  })
  it('starts with an empty state rather than output', () => {
    expect(html).toContain('Your encoded result appears here as you type.')
  })
})
