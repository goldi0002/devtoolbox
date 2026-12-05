import { useState, useMemo, useEffect } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { ToolMeta } from '../tools/tool-meta'
import { tools, categoryLabels } from '../tools/registry'
import { usePageTitle } from '../hooks/usePageTitle'
import { SEO } from '../hooks/useSEO'
import { useToolPreferences } from '../hooks/useToolPreferences'
import ToolTile from '../components/ui/ToolTile'
import ToolCard from '../components/ToolCard'
import { Search } from 'lucide-react'

const categories = ['all', ...Array.from(new Set(tools.map(t => t.category)))] as const

// ─── Page ────────────────────────────────────────────────────────────────────

export default function ToolsIndex() {
  const { category } = useParams<{ category: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const urlQuery = searchParams.get('q') || searchParams.get('query') || searchParams.get('search') || searchParams.get('queue') || ''

  // Derive from URL — not from useState so back/forward navigation works
  const activeCategory = category && categories.includes(category as any)
    ? category
    : 'all'

  const [search, setSearch] = useState(urlQuery)
  const { favorites, recentTools } = useToolPreferences()

  // Sync state if URL search query changes (e.g. from OpenSearch or browser history navigation)
  useEffect(() => {
    setSearch(urlQuery)
  }, [urlQuery])

  const categorySeoTitles: Record<string, string> = {
    'all': `Developer Tools Directory — ${tools.length}+ Free Online Utilities`,
    'json-tools': 'JSON Tools — Free Online JSON Formatters, Validators & Converters',
    'encode-tools': 'Encoder & Decoder Tools — Base64, URL & HTML Entities',
    'text-tools': 'Text Tools & Utilities — Text Diff, Case Converter, Regex & Sorter',
    'generate-tools': 'Online Generators — UUID v4, Passwords, Dockerfiles & Placeholders',
    'auth-tools': 'Authentication Tools — JWT Decoders & Basic Auth Generators',
    'web-tools': 'Web Development Tools — HTTP Status, WCAG Contrast & Formatters',
    'data-tools': 'Data & Conversion Tools — CIDR, SemVer, SQL, CSV & Time',
    'crypto-tools': 'Cryptography & Security Tools — SHA-256, Bcrypt, HMAC & RSA',
    'analyze-tools': 'Code & Text Analysis Tools — .env Auditor, Word Counter & Local AI'
  }

  const categoryDescriptions: Record<string, string> = {
    'all': `Explore ${tools.length}+ free, browser-based developer utilities. JSON formatters, JWT decoders, UUID generators, cryptography tools, and text helpers. 100% private, zero server calls.`,
    'json-tools': 'Free online JSON formatters, validators, schema generators, and minifiers. Beautify raw JSON and fix syntax errors with 100% in-browser privacy.',
    'encode-tools': 'Instant encoder and decoder utilities including Base64, URL encoding, HTML entities, and string escapers. Fast, private, and zero latency.',
    'text-tools': 'Developer text utilities for side-by-side diffing, regex testing, case conversion, line sorting, and markdown editing.',
    'generate-tools': 'Generate random UUID v4s, secure cryptographic passwords, Dockerfiles, SVG placeholders, and mock text directly in your browser.',
    'auth-tools': 'Decode JSON Web Tokens (JWT), inspect claims, check token expiration, and generate HTTP Basic Auth authorization headers securely.',
    'web-tools': 'Essential web developer utilities: WCAG color contrast checker, HTTP status lookup, cURL command converter, and HTML/XML formatters.',
    'data-tools': 'Data manipulation tools: CIDR subnet calculator, SemVer tester, JSON to SQL schema generator, and CSV converters.',
    'crypto-tools': 'Cryptographic hashing tools: SHA-256 hash calculator, Bcrypt generator, HMAC generator, and RSA keypair generator running in browser Web Crypto.',
    'analyze-tools': 'In-browser text and code analysis tools including word counter, character statistics, and private local text analyzer.'
  }

  const pageTitle = activeCategory !== 'all'
    ? (categorySeoTitles[activeCategory] || `${categoryLabels[activeCategory as ToolMeta['category']]} Tools`)
    : search
      ? `Search results for "${search}"`
      : 'Developer Tools Directory'

  usePageTitle(activeCategory !== 'all' ? `${categoryLabels[activeCategory as ToolMeta['category']]} Tools` : 'All Tools')

  const handleSearchChange = (newQuery: string) => {
    setSearch(newQuery)
    const newParams = new URLSearchParams(searchParams)
    if (newQuery.trim()) {
      newParams.set('q', newQuery)
      newParams.delete('query')
      newParams.delete('search')
      newParams.delete('queue')
    } else {
      newParams.delete('q')
      newParams.delete('query')
      newParams.delete('search')
      newParams.delete('queue')
    }
    setSearchParams(newParams, { replace: true })
  }

  const handleCategoryChange = (cat: string) => {
    const targetPath = cat === 'all' ? '/tools' : `/tools/${cat}`
    const qStr = search ? `?q=${encodeURIComponent(search)}` : ''
    navigate(`${targetPath}${qStr}`, { replace: true })
  }

  const clearSearch = () => {
    handleSearchChange('')
  }

  const filtered = useMemo(() => {
    return tools.filter(tool => {
      const matchesCategory = activeCategory === 'all' || tool.category === activeCategory
      const q = search.toLowerCase()
      const matchesSearch =
        !q ||
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.keywords.some(k => k.includes(q))
      return matchesCategory && matchesSearch
    })
  }, [search, activeCategory])

  const favoriteTools = useMemo(() => favorites.map(slug => tools.find(tool => tool.slug === slug)).filter((tool): tool is ToolMeta => Boolean(tool)), [favorites])
  const recentToolCards = useMemo(() => recentTools.map(slug => tools.find(tool => tool.slug === slug)).filter((tool): tool is ToolMeta => Boolean(tool)), [recentTools])

  const showingAll = filtered.length === tools.length

  const categoryKeywords = useMemo(() => {
    if (activeCategory === 'all') {
      return ['developer tools directory', 'online utilities', 'developer toolbox', 'browser developer tools', 'all developer utilities']
    }
    const catTools = tools.filter(t => t.category === activeCategory)
    return [
      `${categoryLabels[activeCategory as ToolMeta['category']]} tools`,
      ...catTools.map(t => t.name.toLowerCase()),
      ...catTools.flatMap(t => t.keywords).slice(0, 10)
    ]
  }, [activeCategory])

  return (
    <main className="mx-auto max-w-6xl 2xl:max-w-[1600px] min-[2200px]:max-w-[2000px] px-4 py-8 sm:px-8 sm:py-10">
      <SEO
        title={pageTitle}
        description={categoryDescriptions[activeCategory] || `Explore free, client-side ${categoryLabels[activeCategory as ToolMeta['category']]} utilities. Run entirely in your browser memory with zero tracking.`}
        slug={activeCategory === 'all' ? 'tools' : `tools/${activeCategory}`}
        keywords={categoryKeywords}
        category={activeCategory !== 'all' ? activeCategory : undefined}
        categoryLabel={activeCategory !== 'all' ? categoryLabels[activeCategory as ToolMeta['category']] : undefined}
        noindex={Boolean(search.trim())}
        itemList={filtered.slice(0, 50).map((t) => ({
          name: t.name,
          url: `/${t.slug}`,
          description: t.description,
        }))}
      />

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl text-bright sm:text-4xl">
            {activeCategory === 'all' ? 'All tools' : categoryLabels[activeCategory as ToolMeta["category"]]}
          </h1>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-dim">
            Search {tools.length} browser-based utilities, filter by category, and star the ones you reach for daily.
          </p>
        </div>
        <p className="text-xs text-subtle tabular-nums">
          {tools.length} tools · {categories.length - 1} categories · runs on your device
        </p>
      </header>

      {activeCategory === 'all' && !search && (favoriteTools.length > 0 || recentToolCards.length > 0) && (
        <section className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Personal tool shortcuts">
          {[{ title: 'Favorites', items: favoriteTools, empty: 'Star tools to pin them here.' }, { title: 'Recently used', items: recentToolCards, empty: 'Open a tool to build your recent list.' }].map(group => (
            <div key={group.title} className="rounded-xl bg-surface p-4 shadow-soft">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-subtle">{group.title}</h2>
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-[11px] font-medium text-subtle">On this device</span>
              </div>
              {group.items.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {group.items.slice(0, 6).map(tool => (
                    <Link key={tool.slug} to={`/${tool.slug}`} className="inline-flex items-center gap-2 rounded-lg bg-bg py-1 pl-1 pr-3 text-[13px] font-medium text-bright transition-colors hover:bg-border/60">
                      <ToolTile slug={tool.slug} category={tool.category} icon={tool.icon} size="sm" />
                      {tool.name}
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-subtle">{group.empty}</p>
              )}
            </div>
          ))}
        </section>
      )}

      {/* ── Search + Filter ────────────────────────────────────────────────── */}
      <div className="sticky top-[52px] z-30 -mx-4 mb-8 border-b border-border/70 bg-bg/80 px-4 py-3 backdrop-blur-xl sm:-mx-8 sm:px-8">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" size={15} />
            <input
              type="text"
              value={search}
              onChange={e => handleSearchChange(e.target.value)}
              placeholder="Search tools..."
              aria-label="Search tools"
              className="w-full rounded-lg bg-border/50 py-2 pl-9 pr-9 text-sm text-bright placeholder:text-subtle transition-shadow focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent"
            />
            {search && (
              <button
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-xs text-subtle transition-colors hover:text-bright"
              >
                ✕
              </button>
            )}
          </div>

          {/* Category segmented filter */}
          <div className="no-scrollbar flex max-w-full flex-nowrap gap-1 overflow-x-auto rounded-[10px] bg-border/50 p-0.5">
            {categories.map(cat => {
              const count = cat === 'all' ? tools.length : tools.filter(t => t.category === cat).length
              const label = cat === 'all' ? 'All' : categoryLabels[cat as ToolMeta['category']]
              const active = activeCategory === cat && !search
              return (
                <button
                  key={cat}
                  onClick={() => handleCategoryChange(cat)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    active ? 'bg-surface text-bright shadow-soft' : 'text-dim hover:text-bright'
                  }`}
                >
                  <span>{label}</span>
                  <span className="text-[11px] text-subtle tabular-nums">{count}</span>
                </button>
              )
            })}
          </div>

          {!showingAll && (
            <span className="whitespace-nowrap text-xs font-medium text-accent sm:ml-auto">
              {filtered.length} result{filtered.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* ── Tools grid ─────────────────────────────────────────────────────── */}
      {filtered.length === 0 ? (
        <div className="rounded-xl bg-surface py-20 text-center shadow-soft">
          <p className="mb-1 text-sm font-semibold text-bright">No tools found</p>
          <p className="mb-5 text-xs text-dim">No results for "{search}"</p>
          <button
            onClick={() => { clearSearch(); handleCategoryChange('all') }}
            className="text-xs font-semibold text-accent hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : activeCategory === 'all' && !search ? (
        <div className="space-y-10">
          {(categories.filter(c => c !== 'all') as string[]).map(cat => {
            const catTools = tools.filter(t => t.category === cat)
            if (!catTools.length) return null
            return (
              <section key={cat}>
                <div className="mb-3 flex items-baseline gap-2 px-1">
                  <h2 className="text-[13px] font-semibold text-subtle">{categoryLabels[cat as ToolMeta['category']]}</h2>
                  <span className="text-xs text-subtle tabular-nums">{catTools.length}</span>
                </div>
                <ToolGrid items={catTools} />
              </section>
            )
          })}
        </div>
      ) : (
        <ToolGrid items={filtered} />
      )}

      <p className="mt-14 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-6 text-xs text-subtle">
        <span>More tools coming soon</span>
        <span>100% client-side. Nothing leaves your browser.</span>
      </p>
    </main>
  )
}

// ─── Grid ────────────────────────────────────────────────────────────────────

function ToolGrid({ items }: { items: ToolMeta[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[2200px]:grid-cols-5">
      {items.map(tool =>
        tool.status === 'coming-soon' ? (
          <div key={tool.slug} className="flex h-full cursor-not-allowed gap-3.5 rounded-xl bg-surface/60 p-4 opacity-60 shadow-soft">
            <ToolTile slug={tool.slug} category={tool.category} icon={tool.icon} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-bright">{tool.name}</h3>
                <span className="text-[11px] font-medium text-subtle">Soon</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-dim">{tool.description}</p>
            </div>
          </div>
        ) : (
          <ToolCard key={tool.slug} slug={tool.slug} title={tool.name} description={tool.description} tag={tool.tag} category={tool.category} icon={tool.icon} />
        ),
      )}
    </div>
  )
}
