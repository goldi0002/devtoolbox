import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { isPendingUpdate, shouldReloadOnControllerChange } from '../lib/pwaUpdate'

describe('PWA user-controlled update flow', () => {
  it('flags an update only when a controller already exists', () => {
    expect(isPendingUpdate('installed', true)).toBe(true)
    expect(isPendingUpdate('waiting', true)).toBe(true)
    expect(isPendingUpdate('installed', false)).toBe(false)
    expect(isPendingUpdate('installing', true)).toBe(false)
    expect(isPendingUpdate(undefined, true)).toBe(false)
  })

  it('reloads only after the user accepted, once, with a previous controller', () => {
    expect(shouldReloadOnControllerChange(true, false, true)).toBe(true)
    expect(shouldReloadOnControllerChange(true, false, false)).toBe(false)
    expect(shouldReloadOnControllerChange(false, false, true)).toBe(false)
    expect(shouldReloadOnControllerChange(true, true, true)).toBe(false)
  })

  it('service worker only skips waiting on request, keeps claim and version line', () => {
    const sw = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf-8')
    const install = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('activate'"))
    expect(install).not.toContain('skipWaiting')
    expect(sw).toMatch(/type === 'SKIP_WAITING'\)\s*\{\s*self\.skipWaiting\(\)/)
    expect(sw).toContain('self.clients.claim()')
    expect(sw).toMatch(/^const CACHE_VERSION = '[^']+'$/m)
  })
})
