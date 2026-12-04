import { stripDiacritics } from './text'

export type SlugStyle = 'kebab' | 'snake'

export function buildSlug(input: string, style: SlugStyle, keepNumbers: boolean): string {
  const normalized = stripDiacritics(input)
    .toLowerCase()
    // Apostrophes are dropped, not turned into separators: "It's" -> "its".
    .replace(/['\u2019\u2018\u02bc]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s_-]/g, ' ')

  const withoutNumbers = keepNumbers ? normalized : normalized.replace(/[0-9]/g, ' ')
  const separator = style === 'kebab' ? '-' : '_'

  return withoutNumbers
    .replace(/[\s_-]+/g, separator)
    .replace(new RegExp(`\\${separator}{2,}`, 'g'), separator)
    .replace(new RegExp(`^\\${separator}|\\${separator}$`, 'g'), '')
}
