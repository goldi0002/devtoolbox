import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { categoryLabels, getAllAvailableTools, tools as allTools } from '../tools/registry'
import { blogPosts } from '../data/blog'
import { DEV_RECIPES } from '../data/recipes'
import {
  buildCatalogFiles,
  COUNT_FILES,
  GENERATED_FILES,
  syncToolCount,
} from '../tools/catalog-files'
import { collectMetaFiles } from '../tools/metaFiles'

const root = path.resolve(__dirname, '../../')
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8')
const tools = getAllAvailableTools()
const outputs = buildCatalogFiles({ tools, categoryLabels, recipes: DEV_RECIPES, allTools, blogPosts, metaFiles: collectMetaFiles() })
const STALE = 'is out of date with the tool registry — run `npm run catalog` and commit the result'

describe('Tool catalog files are generated from the registry', () => {
  it.each(GENERATED_FILES)('%s is up to date', file => {
    expect(read(file), `${file} ${STALE}`).toBe(outputs[file])
  })

  it.each(COUNT_FILES)('%s shows the current tool count', file => {
    const content = read(file)
    expect(content, `${file} ${STALE}`).toBe(syncToolCount(file, content, tools.length))
  })

  it('lists every tool exactly once in each catalog', () => {
    const slugs = tools.map(t => t.slug).sort()
    const json = JSON.parse(outputs['public/tools.json'])
    expect(json.totalTools).toBe(tools.length)
    expect(json.tools.map((t: { slug: string }) => t.slug).sort()).toEqual(slugs)

    const llmsSlugs = [...outputs['public/llms.txt'].matchAll(/\]\(https:\/\/www\.toolbox4devs\.com\/([a-z0-9-]+)\)/g)]
      .map(m => m[1])
      .filter(s => s !== 'recipes')
      .sort()
    expect(llmsSlugs).toEqual(slugs)

    const fullSlugs = [...outputs['public/llms-full.txt'].matchAll(/- URL: https:\/\/www\.toolbox4devs\.com\/([a-z0-9-]+)/g)]
      .map(m => m[1])
      .sort()
    expect(fullSlugs).toEqual(slugs)

    const nodeSlugs = [...outputs['src/tools/registry-node.ts'].matchAll(/slug: '([a-z0-9-]+)'/g)].map(m => m[1]).sort()
    expect(nodeSlugs).toEqual(slugs)

    const navSlugs = [...outputs['src/tools/navIndex.ts'].matchAll(/\{"slug":"([a-z0-9-]+)"/g)].map(m => m[1])
    expect(navSlugs).toEqual(allTools.map(t => t.slug))
  })

  it('keeps the shell nav index free of full tool metadata', () => {
    const nav = outputs['src/tools/navIndex.ts']
    expect(nav).not.toMatch(/"(about|guide|seo|toolComponent)":/)
    expect(nav).not.toMatch(/from '\.\/(registry|meta\/)/)
  })

  it('has a lazy meta loader for every registered tool', () => {
    const loaders = outputs['src/tools/metaLoaders.ts']
    const loaderSlugs = [...loaders.matchAll(/^ {2}"([a-z0-9-]+)": \(\) => import\('\.\/meta\//gm)].map(m => m[1])
    expect(loaderSlugs).toEqual(allTools.map(t => t.slug))
  })

  it('never loads the full registry in the app', () => {
    // Pages and components read src/tools/navIndex.ts, and a tool page loads only its own
    // meta file through src/tools/metaLoaders.ts, so guides, FAQs and SEO text for every
    // other tool stay out of the browser bundle.
    const allowed = new Set<string>()
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(p)
        return /\.tsx?$/.test(e.name) ? [p] : []
      })
    const offenders = [...walk(path.join(root, 'src/components')), ...walk(path.join(root, 'src/pages'))]
      .map(f => path.relative(root, f).split(path.sep).join('/'))
      .filter(f => !allowed.has(f))
      .filter(f => /from '[./]*\/?tools\/registry'/.test(fs.readFileSync(path.join(root, f), 'utf8')))
    expect(offenders).toEqual([])
  })

  it('syncToolCount rewrites counts and rejects files missing the phrase', () => {
    expect(syncToolCount('public/opensearch.xml', '<d>Search 12+ fast tools</d>', 80)).toBe('<d>Search 80+ fast tools</d>')
    expect(() => syncToolCount('public/opensearch.xml', '<d>no count here</d>', 80)).toThrow(/tool-count phrase/)
  })
})
