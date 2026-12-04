import { describe, it, expect } from 'vitest'
import { breadcrumbFor } from '../components/shell/navConfig'
import { blogPosts } from '../data/blog'
import { DEV_RECIPES } from '../data/recipes'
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

  it('links blog posts back to Guides and ends with the post title', () => {
    const post = blogPosts[0]
    expect(breadcrumbFor(`/blog/${post.slug}`)).toEqual([{ label: 'Guides', to: '/blog' }, { label: post.title }])
    expect(breadcrumbFor(`/blog/${post.slug}/`)).toEqual([{ label: 'Guides', to: '/blog' }, { label: post.title }])
  })

  it('links recipes back to Recipes and ends with the recipe title', () => {
    for (const r of DEV_RECIPES) {
      expect(breadcrumbFor(`/recipes/${r.slug}`)).toEqual([{ label: 'Recipes', to: '/recipes' }, { label: r.title }])
    }
  })

  it('humanizes the slug when no title is known', () => {
    expect(breadcrumbFor('/blog/some-post')).toEqual([{ label: 'Guides', to: '/blog' }, { label: 'Some Post' }])
    expect(breadcrumbFor('/recipes/some-recipe')).toEqual([{ label: 'Recipes', to: '/recipes' }, { label: 'Some Recipe' }])
  })

  it('returns nothing for unknown paths', () => {
    expect(breadcrumbFor('/no-such-page')).toEqual([])
  })
})
