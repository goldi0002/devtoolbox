import {
  Home,
  LayoutGrid,
  Workflow,
  ChartColumn,
  BookOpen,
  FileText,
  Info,
  ShieldCheck,
  Braces,
  Code,
  Type,
  Zap,
  KeyRound,
  Globe,
  Database,
  Lock,
  Search,
  type LucideIcon,
} from 'lucide-react'
import { navTools as tools, recipeTitles, blogTitles } from '../../tools/navIndex'
import { categoryLabels } from '../../tools/categories'
import type { ToolMeta } from '../../tools/tool-meta'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  /** macOS-style tile colour */
  color: string
}

/** Primary destinations, in sidebar order. */
export const PRIMARY_NAV: NavItem[] = [
  { label: 'Home', path: '/', icon: Home, color: '#007aff' },
  { label: 'Tools', path: '/tools', icon: LayoutGrid, color: '#5e5ce6' },
  { label: 'Pipelines', path: '/pipeline-studio', icon: Workflow, color: '#ff9f0a' },
  { label: 'Dashboard', path: '/dashboard', icon: ChartColumn, color: '#30d158' },
  { label: 'Recipes', path: '/recipes', icon: BookOpen, color: '#ff375f' },
  { label: 'Guides', path: '/blog', icon: FileText, color: '#8e8e93' },
]

/** Secondary pages, shown at the bottom of the sidebar. */
export const SECONDARY_NAV: NavItem[] = [
  { label: 'About', path: '/about', icon: Info, color: '#64d2ff' },
  { label: 'Privacy', path: '/privacy', icon: ShieldCheck, color: '#30d158' },
]

export const CATEGORY_STYLE: Record<ToolMeta['category'], { icon: LucideIcon; color: string }> = {
  'json-tools': { icon: Braces, color: '#5e5ce6' },
  'encode-tools': { icon: Code, color: '#30d158' },
  'text-tools': { icon: Type, color: '#bf5af2' },
  'generate-tools': { icon: Zap, color: '#ff9f0a' },
  'auth-tools': { icon: KeyRound, color: '#ff6482' },
  'web-tools': { icon: Globe, color: '#0a84ff' },
  'data-tools': { icon: Database, color: '#30b0c7' },
  'crypto-tools': { icon: Lock, color: '#ff453a' },
  'analyze-tools': { icon: Search, color: '#ac8e68' },
}

export interface CategoryNavItem {
  category: ToolMeta['category']
  label: string
  count: number
  icon: LucideIcon
  color: string
}

const counts = tools.reduce<Record<string, number>>((acc, tool) => {
  acc[tool.category] = (acc[tool.category] ?? 0) + 1
  return acc
}, {})

/** Categories that have tools, largest first. */
export const CATEGORY_NAV: CategoryNavItem[] = (Object.keys(counts) as ToolMeta['category'][])
  .sort((a, b) => counts[b] - counts[a])
  .map(category => ({
    category,
    label: categoryLabels[category] ?? category,
    count: counts[category],
    icon: CATEGORY_STYLE[category]?.icon ?? LayoutGrid,
    color: CATEGORY_STYLE[category]?.color ?? '#8e8e93',
  }))

const toolBySlug = new Map(tools.map(tool => [tool.slug, tool]))
export const toolForSlug = (slug: string) => toolBySlug.get(slug)

/** Suggested in the sidebar's pinned panel until the visitor pins tools of their own. */
export const POPULAR_TOOL_SLUGS = ['json-formatter', 'jwt', 'regex', 'base64', 'uuid', 'cron-parser'] as const

const PIPELINE_PATHS = ['/pipeline-studio', '/pipeline']

/** Which sidebar entry a pathname belongs to. Tool pages belong to their category. */
export function activeNavKey(pathname: string): { primary?: string; category?: string; secondary?: string } {
  if (pathname === '/') return { primary: '/' }
  if (pathname === '/tools') return { primary: '/tools' }
  if (pathname.startsWith('/tools/')) return { category: pathname.split('/')[2] }
  if (PIPELINE_PATHS.includes(pathname)) return { primary: '/pipeline-studio' }
  if (pathname === '/dashboard') return { primary: '/dashboard' }
  if (pathname === '/recipes' || pathname.startsWith('/recipes/')) return { primary: '/recipes' }
  if (pathname === '/blog' || pathname.startsWith('/blog/')) return { primary: '/blog' }
  if (pathname === '/about' || pathname === '/privacy') return { secondary: pathname }
  const tool = toolForSlug(pathname.replace(/^\//, ''))
  if (tool) return { category: tool.category }
  return {}
}

/** Window events that let distant components (tab bar, home hero) drive the shell. */
export const OPEN_PALETTE_EVENT = 'toolbox4devs:open-palette'
export const OPEN_MENU_EVENT = 'toolbox4devs:open-menu'

export interface Crumb {
  label: string
  /** Omitted for the current page. */
  to?: string
}

/** 'some-post-slug' -> 'Some Post Slug', the fallback label for a slug with no known title. */
function humanizeSlug(slug: string): string {
  return slug.split('-').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ')
}

/** The toolbar breadcrumb for a pathname: where the page sits in the site, ending with the page itself. */
export function breadcrumbFor(pathname: string): Crumb[] {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const tools: Crumb = { label: 'Tools', to: '/tools' }
  const navItem = [...PRIMARY_NAV, ...SECONDARY_NAV].find(item => item.path === path)
  if (navItem) return [{ label: navItem.label }]
  if (PIPELINE_PATHS.includes(path)) return [{ label: 'Pipelines' }]
  if (path.startsWith('/tools/')) {
    const category = path.split('/')[2] as ToolMeta['category']
    return categoryLabels[category] ? [tools, { label: categoryLabels[category] }] : [tools]
  }
  if (path.startsWith('/recipes/')) {
    const slug = path.split('/')[2] ?? ''
    return [{ label: 'Recipes', to: '/recipes' }, { label: recipeTitles[slug] ?? humanizeSlug(slug) }]
  }
  if (path.startsWith('/blog/')) {
    const slug = path.split('/')[2] ?? ''
    return [{ label: 'Guides', to: '/blog' }, { label: blogTitles[slug] ?? humanizeSlug(slug) }]
  }
  const tool = toolForSlug(path.replace(/^\//, ''))
  if (tool) {
    return [
      tools,
      { label: categoryLabels[tool.category] ?? tool.category, to: `/tools/${tool.category}` },
      { label: tool.name },
    ]
  }
  return []
}
