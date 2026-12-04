import { describe, it, expect } from 'vitest'
import { breadcrumbFor } from '../components/shell/navConfig'
import { tools, categoryLabels } from '../tools/registry'

describe('breadcrumbFor', () => {
  it('names top-level pages without links', () => {
    expect(breadcrumbFor('/')).toEqual([{ label: 'Home' }])
    expect(breadcrumbFor('/tools')).toEqual([{ label: 'Tools' }])
    expect(breadcrumbFor('/dashboard')).toEqual([{ label: 'Dashboard' }])
    expect(breadcrumbFor('/blog')).toEqual([{ label: 'Guides' }])
    expect(breadcrumbFor('/privacy')).toEqual([{ label: 'Privacy' }])
    expect(breadcrumbFor('/pipeline')).toEqual([{ label: 'Pipelines' }])
    expect(breadcrumbFor('/pipeline-studio')).toEqual([{ label: 'Pipelines' }])
  })

  it('ignores a trailing slash', () => {
    expect(breadcrumbFor('/dashboard/')).toEqual([{ label: 'Dashboard' }])
  })

  it('puts category pages under Tools', () => {
    expect(breadcrumbFor('/tools/json-tools')).toEqual([
      { label: 'Tools', to: '/tools' },
      { label: categoryLabels['json-tools'] },
    ])
  })

  it('puts every tool under Tools and its category, ending with the tool name', () => {
    // Pipeline Studio is also the sidebar's Pipelines entry, covered above.
    for (const tool of tools.filter(t => t.slug !== 'pipeline-studio')) {
      expect(breadcrumbFor(`/${tool.slug}`)).toEqual([
        { label: 'Tools', to: '/tools' },
        { label: categoryLabels[tool.category], to: `/tools/${tool.category}` },
        { label: tool.name },
      ])
    }
  })

  it('links detail pages back to their section', () => {
    expect(breadcrumbFor('/blog/some-post')).toEqual([{ label: 'Guides', to: '/blog' }])
    expect(breadcrumbFor('/recipes/some-recipe')).toEqual([{ label: 'Recipes', to: '/recipes' }])
  })

  it('returns nothing for unknown paths', () => {
    expect(breadcrumbFor('/no-such-page')).toEqual([])
  })
})
