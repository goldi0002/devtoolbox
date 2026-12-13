/// <reference types="vite/client" />
/**
 * Maps each tool slug to the meta file and export that define it, so
 * `npm run catalog` can generate src/tools/metaLoaders.ts (one lazy import per
 * tool). Used only by the catalog script and tests, never by the app: the eager
 * glob below loads every meta file.
 */
const modules = import.meta.glob<Record<string, unknown>>('./meta/*.ts', { eager: true })

export interface MetaFileEntry {
  slug: string
  /** Import path relative to src/tools, without extension, e.g. ./meta/jwt-decoder */
  file: string
  exportName: string
}

const isToolMeta = (v: unknown): v is { slug: string; name: string; category: string } =>
  typeof v === 'object' && v !== null &&
  typeof (v as { slug?: unknown }).slug === 'string' &&
  typeof (v as { name?: unknown }).name === 'string' &&
  typeof (v as { category?: unknown }).category === 'string'

export function collectMetaFiles(): MetaFileEntry[] {
  const entries: MetaFileEntry[] = []
  for (const [path, mod] of Object.entries(modules)) {
    for (const [exportName, value] of Object.entries(mod)) {
      if (isToolMeta(value)) entries.push({ slug: value.slug, file: path.replace(/\.ts$/, ''), exportName })
    }
  }
  return entries
}
