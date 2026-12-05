import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import CaseConverter from '../components/tools/text-tools/CaseConverter'
import { CASE_MODES } from '../utils/caseConvert'

function render() {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CaseConverter)))
}

describe('CaseConverter markup', () => {
  const html = render()

  it('renders the default input converted into every mode', () => {
    expect(html).toContain('All conversions')
    expect(html).toContain('parseHttpResponse2xx')
    expect(html).toContain('PARSE_HTTP_RESPONSE_2XX')
    expect(html).toContain('parse.http.response.2xx')
    expect(html).toContain('parse/http/response/2xx')
  })

  it('has a labelled copy button per conversion and aria-pressed mode chips', () => {
    for (const m of CASE_MODES) expect(html).toContain(`aria-label="Copy ${m.label} result"`)
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-live="polite"')
  })
})
