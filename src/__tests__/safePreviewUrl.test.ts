import { describe, it, expect } from 'vitest'
import { safePreviewUrl } from '../utils/safePreviewUrl'

describe('safePreviewUrl', () => {
  it('accepts http and https URLs and trims them', () => {
    expect(safePreviewUrl('https://example.com/a.png')).toBe('https://example.com/a.png')
    expect(safePreviewUrl('  http://example.com/a.png ')).toBe('http://example.com/a.png')
  })

  it('rejects empty, relative and malformed input', () => {
    expect(safePreviewUrl('')).toBeNull()
    expect(safePreviewUrl('   ')).toBeNull()
    expect(safePreviewUrl('/images/a.png')).toBeNull()
    expect(safePreviewUrl('example.com/a.png')).toBeNull()
    expect(safePreviewUrl('not a url')).toBeNull()
  })

  it('rejects non-http schemes', () => {
    expect(safePreviewUrl('javascript:alert(1)')).toBeNull()
    expect(safePreviewUrl('data:image/png;base64,AAAA')).toBeNull()
    expect(safePreviewUrl('blob:https://example.com/x')).toBeNull()
    expect(safePreviewUrl('file:///etc/passwd')).toBeNull()
    expect(safePreviewUrl('ftp://example.com/a.png')).toBeNull()
  })
})
