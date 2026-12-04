/**
 * Returns the trimmed URL when it is an absolute http(s) URL that is safe to
 * load as an image preview, otherwise null. Blocks data:, javascript:, blob:,
 * file: and relative URLs.
 */
export function safePreviewUrl(raw: string): string | null {
  const value = raw.trim()
  if (!value) return null
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? value : null
  } catch {
    return null
  }
}
