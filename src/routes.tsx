import type { ComponentType } from 'react'
import type { RouteRecord } from 'vite-react-ssg'
import { Layout } from './App'
import { navTools } from './tools/navIndex'
import { metaLoaders } from './tools/metaLoaders'
import type { ToolMeta } from './tools/tool-meta'

// Each page is loaded on demand so a visitor only downloads the code for the
// route they open. vite-react-ssg resolves the matched route's `lazy` before
// hydrating, and scans these inline import() calls to emit preload hints, so
// keep each import() literal inside its `lazy` function (no shared helper).
type PageModule = { default: ComponentType }
const asRoute = (m: PageModule) => ({ Component: m.default })

// A tool route loads the shared ToolPage plus that one tool's meta file, so
// the page never downloads the metadata of the other tools.
type ToolPageModule = { default: ComponentType<{ meta: ToolMeta }> }
const asToolRoute = ([m, meta]: [ToolPageModule, ToolMeta]) => {
  const Page = m.default
  return { Component: function ToolRoute() { return <Page meta={meta} /> } }
}

// Blog posts and recipes are served by their `:slug` routes; the list of
// URLs to pre-render comes from `includedRoutes` in vite.config.ts.

const toolSlugs = navTools.map(t => t.slug)

// Define nested routes: Layout is the parent of all pages.
export const routes: RouteRecord[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, lazy: () => import('./pages/Home').then(asRoute) },
      { path: 'dashboard', lazy: () => import('./pages/Dashboard').then(asRoute) },
      { path: 'tools', lazy: () => import('./pages/ToolsIndex').then(asRoute) },
      { path: 'tools/:category', lazy: () => import('./pages/ToolsIndex').then(asRoute) },
      { path: 'recipes', lazy: () => import('./pages/RecipesIndex').then(asRoute) },
      { path: 'recipes/:slug', lazy: () => import('./pages/RecipePage').then(asRoute) },
      { path: 'about', lazy: () => import('./pages/About').then(asRoute) },
      { path: 'blog', lazy: () => import('./pages/BlogIndex').then(asRoute) },
      { path: 'blog/:slug', lazy: () => import('./pages/BlogPost').then(asRoute) },
      { path: 'privacy', lazy: () => import('./pages/Privacy').then(asRoute) },
      ...toolSlugs.map(slug => ({
        path: slug,
        lazy: () => Promise.all([import('./pages/ToolPage'), metaLoaders[slug]()]).then(asToolRoute),
      })),
      {
        path: 'pipeline',
        lazy: () => Promise.all([import('./pages/ToolPage'), metaLoaders['pipeline-studio']()]).then(asToolRoute),
      },
      { path: '404', lazy: () => import('./pages/NotFound').then(asRoute) },
      { path: '*', lazy: () => import('./pages/NotFound').then(asRoute) },
    ],
  },
]
