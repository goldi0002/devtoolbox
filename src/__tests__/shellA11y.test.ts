import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import Breadcrumb from '../components/shell/Breadcrumb'
import Toolbar from '../components/Toolbar'
import { SidebarContent } from '../components/shell/Sidebar'

const render = (location: string, component: Parameters<typeof createElement>[0]) =>
  renderToStaticMarkup(createElement(StaticRouter, { location }, createElement(component)))

function buttons(html: string): Record<string, string>[] {
  return [...html.matchAll(/<button\b([^>]*)>/g)].map(m => {
    const attrs: Record<string, string> = {}
    for (const a of m[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] ?? ''
    return attrs
  })
}

describe('Breadcrumb', () => {
  it('marks only the last crumb as the current page and links the ancestors', () => {
    const html = render('/tools/json-tools', Breadcrumb)
    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
    expect(html).toMatch(/<a [^>]*href="\/tools"/)
    expect(html).toMatch(/aria-current="page"[^>]*>[^<]*JSON/i)
  })
})

describe('Toolbar', () => {
  const all = buttons(render('/', Toolbar))

  it('gives every button an accessible name', () => {
    expect(all.length).toBeGreaterThan(0)
    for (const b of all) expect(b['aria-label'] || b.title, JSON.stringify(b)).toBeTruthy()
  })

  it('exposes the open state of the buttons that open panels', () => {
    for (const name of ['Open menu', 'Keyboard shortcuts', 'PWA &amp; Offline Storage Manager']) {
      const b = all.find(x => x['aria-label'] === name)
      expect(b, name).toBeDefined()
      expect(b!['aria-expanded']).toBe('false')
      expect(b!['aria-haspopup']).toBe('dialog')
    }
  })

  it('does not render the mobile menu or shortcut panel while closed', () => {
    const html = render('/', Toolbar)
    expect(html).not.toContain('role="dialog"')
  })
})

describe('SidebarContent', () => {
  it('marks the active primary link with aria-current', () => {
    const html = render('/tools', SidebarContent)
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('aria-label="Primary"')
  })
})
