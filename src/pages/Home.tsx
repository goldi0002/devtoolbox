import { useState } from 'react'
import { Link } from 'react-router-dom'
import ToolCard from '../components/ToolCard'
import ToolTile from '../components/ui/ToolTile'
import ErrorBoundary from '../components/ErrorBoundary'
import { tools, categoryLabels } from '../tools/registry'
import { usePageTitle } from '../hooks/usePageTitle'
import { SEO } from '../hooks/useSEO'
import { useToolPreferences } from '../hooks/useToolPreferences'
import { Search, ShieldCheck, Zap, Lock, Sparkles, ArrowRight, Workflow, Copy, Check, Hash, Terminal } from 'lucide-react'

// Category counts for the stats strip
const categoryCounts = tools.reduce<Record<string, number>>((acc, t) => {
  acc[t.category] = (acc[t.category] ?? 0) + 1
  return acc
}, {})

const topCategories = Object.entries(categoryCounts)
  .sort((a, b) => b[1] - a[1])

export default function Home() {
  usePageTitle('Home')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const { recentTools } = useToolPreferences()

  const [copiedUuid, setCopiedUuid] = useState(false)
  const [copiedHash, setCopiedHash] = useState(false)
  const [copiedBase64, setCopiedBase64] = useState(false)

  const filteredTools = tools.filter(t => {
    const matchesCategory = selectedCategory === 'all' || t.category === selectedCategory
    const matchesSearch = !searchQuery || 
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      t.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.slug.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesCategory && matchesSearch
  })

  const recentToolsList = recentTools
    .map(slug => tools.find(t => t.slug === slug))
    .filter((t): t is typeof tools[0] => Boolean(t))
    .slice(0, 4)

  const homeFaqs = [
    {
      question: "What is ToolBox4Devs?",
      answer: `ToolBox4Devs is a suite of ${tools.length}+ fast, private, 100% browser-based developer utilities including JSON formatters, JWT decoders, Base64 encoders, UUID generators, Docker tools, and text utilities.`
    },
    {
      question: "Is my data sent to any server when using ToolBox4Devs?",
      answer: "No. Every single tool runs 100% client-side in your local browser JavaScript engine. No text, tokens, API keys, JSON payloads, or secrets ever leave your device."
    },
    {
      question: "Are all developer tools on ToolBox4Devs free?",
      answer: "Yes, 100% free with no account required, no paywalls, and no advertisements."
    }
  ]

  const quickActions = [
    {
      key: 'uuid',
      label: 'Generate UUID v4',
      done: 'Copied to clipboard!',
      hint: 'Copy random v4',
      copied: copiedUuid,
      Icon: Terminal,
      color: '#5e5ce6',
      run: () => {
        navigator.clipboard.writeText(crypto.randomUUID())
        setCopiedUuid(true)
        setTimeout(() => setCopiedUuid(false), 2000)
      },
    },
    {
      key: 'hash',
      label: 'Generate SHA-256',
      done: 'Hash copied!',
      hint: 'Copy sample hash',
      copied: copiedHash,
      Icon: Hash,
      color: '#ff9f0a',
      run: async () => {
        const text = 'dev-toolbox-sample-' + Date.now()
        const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
        const hashHex = Array.from(new Uint8Array(hashBuffer))
          .map(b => b.toString(16).padStart(2, '0'))
          .join('')
        navigator.clipboard.writeText(hashHex)
        setCopiedHash(true)
        setTimeout(() => setCopiedHash(false), 2000)
      },
    },
    {
      key: 'base64',
      label: 'Sample Base64',
      done: 'Base64 copied!',
      hint: 'Encode & copy',
      copied: copiedBase64,
      Icon: Sparkles,
      color: '#ff375f',
      run: () => {
        navigator.clipboard.writeText(btoa('ToolBox4Devs-' + new Date().toISOString()))
        setCopiedBase64(true)
        setTimeout(() => setCopiedBase64(false), 2000)
      },
    },
  ]

  const trust = [
    {
      Icon: ShieldCheck,
      color: '#30d158',
      title: '100% client-side privacy',
      text: 'Your code, API keys, JSON strings and secrets never leave your device. All parsing, hashing and encoding happens inside your browser.',
    },
    {
      Icon: Zap,
      color: '#ff9f0a',
      title: 'Zero latency, offline ready',
      text: 'No network round-trips or server bottlenecks. Every transformation runs locally at native JavaScript and WebAssembly speed.',
    },
    {
      Icon: Lock,
      color: '#5e5ce6',
      title: 'No ads, trackers or bloat',
      text: 'No telemetry, popups or cookie banners. Just clean, developer-focused utilities designed for high productivity.',
    },
  ]

  const segment = (active: boolean) =>
    `shrink-0 whitespace-nowrap rounded-md px-3 py-1 text-[13px] font-medium transition-all ${
      active ? 'bg-surface text-bright shadow-soft' : 'text-dim hover:text-bright'
    }`

  return (
    <main className="mx-auto max-w-6xl 2xl:max-w-[1600px] min-[2200px]:max-w-[2000px] px-4 py-8 sm:px-8 sm:py-10">
      <SEO
        title="ToolBox4Devs — Free Online Developer Tools & Client-Side Utilities"
        description={`Access ${tools.length}+ fast, private client-side developer tools running 100% in your browser. JSON formatters, JWT decoders, Base64 encoders, UUID generators, and regex testers with zero tracking.`}
        keywords={[
          "developer tools",
          "online dev tools",
          "client side developer tools",
          "json formatter",
          "jwt decoder",
          "base64 encoder",
          "uuid generator",
          "regex tester",
          "yaml to json",
          "cron parser",
          "free developer tools",
          "offline dev tools",
          "code formatters",
          "cryptographic tools",
          "web developer utilities",
          "secure developer tools"
        ]}
        faqs={homeFaqs}
        itemList={tools.slice(0, 30).map((t) => ({
          name: t.name,
          url: `/${t.slug}`,
          description: t.description,
        }))}
      />

      {/* ── Hero: headline, live search and quick actions ─────────────────── */}
      <section className="mb-10">
        <h1 className="mb-2 text-3xl font-bold leading-[1.1] tracking-tight text-bright sm:text-4xl lg:text-[2.75rem]">
          The Private Toolkit for <br className="hidden sm:inline" />
          <span className="text-accent">Modern Engineers</span>
        </h1>
        <p className="mb-6 max-w-2xl text-[15px] leading-relaxed text-dim">
          {tools.length} formatters, encoders, cryptographic generators and inspectors that run directly in your
          browser memory. Zero tracking, zero server calls.
        </p>

        <div className="overflow-hidden rounded-xl bg-surface shadow-soft focus-within:ring-2 focus-within:ring-accent">
          <div className="relative flex items-center">
            <Search className="absolute left-4 text-accent" size={19} aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search tools instantly (e.g. JSON, Base64, JWT, Hash, Regex)..."
              className="w-full bg-transparent py-3.5 pl-11 pr-24 text-[15px] text-bright placeholder:text-subtle focus:outline-none sm:py-4"
            />
            <div className="absolute right-3 flex items-center">
              {searchQuery ? (
                <button
                  onClick={() => setSearchQuery('')}
                  className="rounded-md bg-border/60 px-2.5 py-1 text-xs font-medium text-dim transition-colors hover:bg-border"
                >
                  Clear
                </button>
              ) : (
                <kbd className="hidden rounded-md bg-border/60 px-2 py-0.5 text-[11px] font-medium text-subtle sm:inline-block">
                  ⌘K
                </kbd>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border px-3 py-2.5 sm:flex-row sm:items-center">
            <span className="px-1 text-xs font-medium text-subtle sm:mr-1">Quick actions</span>
            {quickActions.map(({ key, label, done, hint, copied, Icon, color, run }) => (
              <button
                key={key}
                onClick={run}
                className="group flex items-center gap-2.5 rounded-lg bg-border/40 px-2.5 py-1.5 text-left transition-colors hover:bg-border/70"
              >
                <span
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-[6px] text-white"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                >
                  <Icon size={13} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium leading-tight text-bright">{label}</span>
                  <span className="block truncate text-[11px] leading-tight text-subtle">{copied ? done : hint}</span>
                </span>
                {copied ? (
                  <Check size={14} className="ml-1 shrink-0 text-[#30d158]" />
                ) : (
                  <Copy size={14} className="ml-1 shrink-0 text-subtle transition-colors group-hover:text-bright" />
                )}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── Jump back in ──────────────────────────────────────────────────── */}
      {recentToolsList.length > 0 && !searchQuery && selectedCategory === 'all' && (
        <ErrorBoundary label="Recent tools">
          <section className="mb-10" aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="mb-2.5 text-[13px] font-semibold text-dim">
              Jump back in
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {recentToolsList.map(t => (
                <Link
                  key={t.slug}
                  to={`/${t.slug}`}
                  className="flex flex-col items-center gap-2 rounded-xl bg-surface px-3 pb-3 pt-4 text-center shadow-soft transition-shadow hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <ToolTile slug={t.slug} category={t.category} icon={t.icon} size="lg" />
                  <span className="line-clamp-2 text-[12.5px] font-semibold leading-tight text-bright">{t.name}</span>
                </Link>
              ))}
            </div>
          </section>
        </ErrorBoundary>
      )}

      {/* ── Pipeline Studio spotlight ─────────────────────────────────────── */}
      <section className="mb-10 flex flex-col gap-5 rounded-xl bg-surface p-5 shadow-soft sm:p-6 md:flex-row md:items-center">
        <span
          className="grid h-14 w-14 shrink-0 place-items-center rounded-[14px] text-white shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18),0_1px_2px_rgba(0,0,0,0.18)]"
          style={{ background: 'linear-gradient(160deg, #ffb340, #ff9f0a)' }}
          aria-hidden="true"
        >
          <Workflow size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="mb-0.5 text-xs font-semibold text-accent">DevFlow Pipeline Studio</p>
          <h2 className="mb-1 text-xl font-semibold tracking-tight text-bright">Chain developer tools together</h2>
          <p className="text-[13px] leading-relaxed text-dim">
            Tired of copying and pasting across browser tabs? Connect Base64 decoding, JSON formatting, JWT
            inspection, regex filtering and SHA-256 hashing into one zero-latency workflow.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link to="/recipes" className="btn-ghost">
            Explore recipes
          </Link>
          <Link to="/pipeline-studio" className="btn-primary">
            <Sparkles size={14} />
            <span>Launch Studio</span>
          </Link>
        </div>
      </section>

      {/* ── All tools ─────────────────────────────────────────────────────── */}
      <section className="mb-12" aria-labelledby="all-tools-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="all-tools-heading" className="text-[13px] font-semibold text-dim">
            Browse by category <span className="ml-1 font-normal text-subtle">{tools.length} tools</span>
          </h2>
          <div className="flex items-center gap-4 text-[13px] font-medium">
            <Link to="/dashboard" className="text-accent transition-opacity hover:opacity-80">
              Dashboard
            </Link>
            <Link to="/tools" className="inline-flex items-center gap-1 text-accent transition-opacity hover:opacity-80">
              Full tool index <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        <div className="no-scrollbar -mx-1 mb-5 overflow-x-auto px-1">
          <div className="inline-flex gap-0.5 rounded-lg bg-border/50 p-0.5" role="group" aria-label="Filter by category">
            <button type="button" onClick={() => setSelectedCategory('all')} className={segment(selectedCategory === 'all')}>
              All <span className="ml-0.5 text-subtle">{tools.length}</span>
            </button>
            {topCategories.map(([cat, count]) => (
              <button key={cat} type="button" onClick={() => setSelectedCategory(cat)} className={segment(selectedCategory === cat)}>
                {categoryLabels[cat as keyof typeof categoryLabels] ?? cat} <span className="ml-0.5 text-subtle">{count}</span>
              </button>
            ))}
          </div>
        </div>

        <ErrorBoundary label="Tool listing">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[2200px]:grid-cols-5">
            {filteredTools.map((tool, i) => (
              <ToolCard
                key={tool.slug}
                slug={tool.slug}
                title={tool.name}
                description={tool.description}
                tag={tool.tag}
                category={tool.category}
                icon={tool.icon}
                index={i}
              />
            ))}
          </div>
        </ErrorBoundary>

        {filteredTools.length === 0 && (
          <div className="mt-6 rounded-xl bg-surface py-16 text-center shadow-soft">
            <p className="mb-2 text-sm font-medium text-dim">No tools match your filter "{searchQuery}"</p>
            <button
              onClick={() => {
                setSearchQuery('')
                setSelectedCategory('all')
              }}
              className="text-[13px] font-medium text-accent hover:underline"
            >
              Reset filters
            </button>
          </div>
        )}
      </section>

      {/* ── Privacy proof ─────────────────────────────────────────────────── */}
      <section className="overflow-hidden rounded-xl bg-surface shadow-soft">
        <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
          {trust.map(({ Icon, color, title, text }) => (
            <div key={title} className="p-5 sm:p-6">
              <span
                className="mb-3 grid h-9 w-9 place-items-center rounded-[9px] text-white"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              >
                <Icon size={18} />
              </span>
              <h3 className="mb-1 text-[15px] font-semibold text-bright">{title}</h3>
              <p className="text-[13px] leading-relaxed text-dim">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
