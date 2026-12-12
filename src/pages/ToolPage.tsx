import { Suspense, lazy, useEffect, useMemo } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { tools, categoryLabels } from '../tools/registry'
import ErrorBoundary from '../components/ErrorBoundary'
import ToolIcon from '../components/ui/ToolIcon'
import ToolTile from '../components/ui/ToolTile'
import ToolbarSlot from '../components/shell/ToolbarSlot'
import FaqAccordion from '../components/ui/FaqAccordion'
import { usePageTitle } from '../hooks/usePageTitle'
import { SEO, FAQItem, HowToStep } from '../hooks/useSEO'
import { useToolPreferences } from '../hooks/useToolPreferences'
import { ShieldCheck, Zap, Lock, HelpCircle, CheckCircle2, ArrowRight, Star } from 'lucide-react'
import { toolbarButton, toolbarButtonActive } from '../components/shell/toolbarStyles'
import { dedupeKeywords } from '../utils/dedupeKeywords'
import { parseInlineMarkdown } from '../lib/markdown'
import { getRelatedTools } from '../utils/relatedTools'
import { toolTitle } from '../utils/toolSeo'

const ToolFallback = lazy(() => import('../components/ui/tools/ToolFallback'))
const ToolComingSoon = lazy(() => import('../components/ui/tools/ToolComingSoon'))

// ─── Page ────────────────────────────────────────────────────────────────────

export default function ToolPage() {
  const { pathname } = useLocation()
  const slug = useMemo(() => {
    const segments = pathname.split('/').filter(Boolean)
    return segments.at(-1) ?? ''
  }, [pathname])
  const meta = tools.find(t => t.slug === slug || (slug === 'pipeline' && t.slug === 'pipeline-studio'))
  const { favoriteSet, recordRecentTool, toggleFavorite } = useToolPreferences()
  usePageTitle(meta?.name)

  useEffect(() => {
    if (meta && meta.status !== 'coming-soon') recordRecentTool(meta.slug)
  }, [meta, recordRecentTool])

  const steps = useMemo<HowToStep[]>(() => {
    if (!meta) return []
    if (meta.guide?.steps?.length) return meta.guide.steps
    return [
      {
        name: 'Input your data',
        text: `Paste or type your input directly into the ${meta.name} workspace.`
      },
      {
        name: 'Configure parameters & options',
        text: 'Adjust formatting, encoding mode, schema settings, or options in real time.'
      },
      {
        name: 'Inspect live result',
        text: 'Review the instant, zero-latency computation generated entirely in browser memory.'
      },
      {
        name: 'Copy or export output',
        text: 'Use the one-click copy button to copy the transformed output to your clipboard.'
      }
    ]
  }, [meta])

  const faqs = useMemo<FAQItem[]>(() => {
    if (!meta) return []
    // Tools with their own FAQs keep a single shared privacy answer; the rest
    // of the generic set would only repeat text found on every other page.
    if (meta.guide?.faqs?.length) {
      return [
        ...meta.guide.faqs,
        {
          question: `Is ${meta.name} private and free to use?`,
          answer: `Yes. ${meta.name} runs entirely in your browser, so nothing you enter is sent to a server. It is free, needs no account, and works offline once the site has been installed or cached.`,
        },
      ]
    }
    const items: FAQItem[] = [
      {
        question: `What is ${meta.name}?`,
        answer: meta.about?.summary || meta.description,
      },
      {
        question: `Is ${meta.name} private and safe for sensitive data?`,
        answer: `Yes. Like all tools on ToolBox4Devs, ${meta.name} runs 100% client-side inside your browser JavaScript runtime. No input data, API keys, JSON payloads, passwords, or secrets are ever sent to any server or external API.`,
      },
      {
        question: `How does ${meta.name} work?`,
        answer: `All computations and transformations execute synchronously within your local browser environment using standard Web APIs, Web Crypto, and JavaScript. You can verify this by checking the DevTools Network tab while using the tool.`,
      },
      {
        question: `Is ${meta.name} free to use?`,
        answer: `Yes, ${meta.name} is 100% free with no registration, no daily usage limits, and no advertising.`,
      },
      {
        question: `Can I use ${meta.name} offline?`,
        answer: `Yes. ToolBox4Devs is an installable Progressive Web App (PWA). Once cached in your browser, all utilities run completely offline without an internet connection.`,
      }
    ]

    if (meta.about?.useCases && meta.about.useCases.length > 0) {
      items.push({
        question: `What are common use cases for ${meta.name}?`,
        answer: `Popular scenarios include: ${meta.about.useCases.join('. ')}.`,
      })
    }

    if (meta.about?.features && meta.about.features.length > 0) {
      items.push({
        question: `What features are included in ${meta.name}?`,
        answer: `Key capabilities include: ${meta.about.features.join(', ')}.`,
      })
    }

    return items
  }, [meta])

  if (!meta) return <Navigate to="/tools" replace />
  if (meta.status === 'coming-soon') {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
        <SEO
          title={toolTitle(meta)}
          description={meta.seo?.description || meta.description}
          slug={meta.slug}
          category={meta.category}
          categoryLabel={categoryLabels[meta.category]}
          keywords={dedupeKeywords(meta.keywords, meta.seo?.extraKeywords)}
          faqs={faqs}
          features={meta.about?.features || []}
          steps={steps}
          toolName={meta.name}
        />
        <ToolComingSoon toolName={meta.name} eta={meta.eta ?? 'TBA'} description={meta.description} features={meta.about?.features ?? []} />
      </main>
    )
  }

  const ToolComponent = meta.toolComponent
  if (!ToolComponent) return <Navigate to="/tools" replace />

  const related = getRelatedTools(meta, tools)

  return (
    <main>
      <SEO
        title={toolTitle(meta)}
        description={meta.seo?.description || meta.description}
        slug={meta.slug}
        category={meta.category}
        categoryLabel={categoryLabels[meta.category]}
        keywords={dedupeKeywords(meta.keywords, meta.seo?.extraKeywords)}
        faqs={faqs}
        features={meta.about?.features || []}
        steps={steps}
        toolName={meta.name}
        applicationCategory={meta.seo?.applicationCategory}
      />

      {/* ── Toolbar content (pin); the breadcrumb shows the tool's name ───── */}
      <ToolbarSlot id="toolbar-actions">
        <button
          type="button"
          onClick={() => toggleFavorite(meta.slug)}
          className={`${toolbarButton} px-2 text-[13px] font-medium ${favoriteSet.has(meta.slug) ? toolbarButtonActive : ''}`}
          aria-pressed={favoriteSet.has(meta.slug)}
          aria-label={favoriteSet.has(meta.slug) ? `Unpin ${meta.name}` : `Pin ${meta.name}`}
          title={favoriteSet.has(meta.slug) ? 'Unpin from sidebar' : 'Pin to sidebar'}
        >
          <Star className={`h-4 w-4 ${favoriteSet.has(meta.slug) ? 'fill-amber-400 text-amber-400' : ''}`} aria-hidden="true" />
          <span className="toolbar-pin-label hidden md:inline">{favoriteSet.has(meta.slug) ? 'Pinned' : 'Pin'}</span>
        </button>
      </ToolbarSlot>

      {/* ── Tool Interactive Workspace ──────────────────────────────────── */}
      <div className="flex min-h-[calc(100vh-52px)] flex-col px-4 pt-4 sm:px-5">
        <h1 className="mb-2 font-display text-xl leading-tight text-bright sm:text-2xl">{meta.name}</h1>
        <div className="min-w-0 flex-1 overflow-x-clip">
        <ErrorBoundary key={slug} label={meta.name}>
          <Suspense fallback={<ToolFallback />}>
            <ToolComponent />
          </Suspense>
        </ErrorBoundary>
        </div>
      {meta.slug !== 'json-formatter' && (
          <div className="-mx-4 mt-6 flex shrink-0 items-center justify-between border-t border-border/70 bg-bg px-4 py-1.5 text-xs text-dim sm:-mx-5 sm:px-5 lg:sticky lg:bottom-0 lg:z-20">
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Runs locally</span>
              <span>No data leaves your browser</span>
            </span>
            <span>{categoryLabels[meta.category]}</span>
          </div>
        )}
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-8">
      {/* ── About this tool & Specifications ────────────────────────────── */}
      {meta.about && (
        <section aria-labelledby="about-heading" className="mt-14 pt-10 border-t border-border/70">
          <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-10">

            {/* ── Left label ─────────────────────────────────────────────── */}
            <div>
              <p className="eyebrow mb-1">Specification</p>
              <h2 id="about-heading" className="font-display text-xl text-bright leading-tight mb-4">
                What is {meta.name}?
              </h2>

              {/* Security Badges */}
              <div className="space-y-2 mt-4">
                <div className="flex items-center gap-2 text-xs text-dim">
                  <ShieldCheck size={14} className="text-emerald-400 shrink-0" />
                  <span>100% Client-Side</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-dim">
                  <Zap size={14} className="text-amber-400 shrink-0" />
                  <span>Zero Latency</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-dim">
                  <Lock size={14} className="text-accent shrink-0" />
                  <span>Zero Data Logs</span>
                </div>
              </div>
            </div>

            {/* ── Right content ───────────────────────────────────────────── */}
            <div className="space-y-8">

              {/* Summary */}
              <p className="text-sm font-sans text-dim leading-relaxed max-w-2xl">
                {meta.about.summary}
              </p>

              {/* Use cases + Features */}
              {(meta.about.useCases?.length || meta.about.features?.length) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">

                  {meta.about.useCases?.length > 0 && (
                    <div>
                      <h3 className="eyebrow mb-3">When to use it</h3>
                      <ul className="space-y-2">
                        {meta.about.useCases.map((u, i) => (
                          <li key={i} className="flex gap-2 text-xs font-sans text-dim">
                            <span className="text-accent font-mono mt-0.5 flex-shrink-0">→</span>
                            <span>{u}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {meta.about.features?.length > 0 && (
                    <div>
                      <h3 className="eyebrow mb-3">Key Features</h3>
                      <ul className="space-y-2">
                        {meta.about.features.map((f, i) => (
                          <li key={i} className="flex gap-2 text-xs font-sans text-dim">
                            <span className="text-muted font-mono mt-0.5 flex-shrink-0">·</span>
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                </div>
              )}

              {/* Notes */}
              {meta.about?.notes && meta.about.notes?.length > 0 && (
                <div className="rounded-xl bg-surface shadow-soft divide-y divide-border/70 overflow-hidden">
                  <div className="px-4 py-2.5">
                    <span className="eyebrow">Technical Notes</span>
                  </div>
                  {meta.about.notes.map((note, i) => (
                    <div key={i} className="flex gap-3 px-4 py-3">
                      <span className="text-[10px] font-mono text-subtle flex-shrink-0 mt-px tabular-nums">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <p className="text-xs font-sans text-subtle leading-relaxed">{note}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Tip */}
              {meta.about.tip && (
                <div className="rounded-xl bg-accent-soft px-4 py-3">
                  <span className="eyebrow mr-2">Developer Tip</span>
                  <span className="text-xs font-sans text-dim">{meta.about.tip}</span>
                </div>
              )}

            </div>
          </div>
        </section>
      )}

      {/* ── How to Use Guide (Optimized for HowTo Schema & SERP Guide) ───── */}
      <section aria-labelledby="guide-heading" className="mt-14 pt-10 border-t border-border/70">
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-10">
          <div>
            <p className="eyebrow mb-1">Quick Guide</p>
            <h2 id="guide-heading" className="font-display text-xl text-bright leading-tight mb-3">
              How to use {meta.name}
            </h2>
            <p className="text-xs text-subtle">
              {steps.length}-step workflow
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {steps.map((step, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-surface shadow-soft flex gap-3.5">
                <span className="w-6 h-6 rounded-full bg-accent text-accent-fg text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div>
                  <h3 className="text-xs font-semibold font-sans text-bright mb-1">{step.name}</h3>
                  <p className="text-xs font-sans text-dim leading-relaxed">{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Worked example ──────────────────────────────────────────────── */}
      {meta.guide?.example && (
        <section aria-labelledby="example-heading" className="mt-14 pt-10 border-t border-border/70">
          <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-10">
            <div>
              <p className="eyebrow mb-1">Example</p>
              <h2 id="example-heading" className="font-display text-xl text-bright leading-tight mb-3">
                {meta.name} example
              </h2>
              <p className="text-xs text-subtle font-sans leading-relaxed">{meta.guide.example.title}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
              {[
                { label: meta.guide.example.inputLabel || 'Input', value: meta.guide.example.input },
                { label: meta.guide.example.outputLabel || 'Output', value: meta.guide.example.output },
              ].map(block => (
                <div key={block.label} className="min-w-0">
                  <p className="text-xs font-semibold text-subtle mb-2">{block.label}</p>
                  <pre className="p-4 rounded-xl bg-surface shadow-soft text-xs font-mono text-dim leading-relaxed overflow-x-auto whitespace-pre-wrap break-words">
                    {block.value}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── Long-form guide sections (optional, per tool) ───────────────── */}
      {meta.guide?.sections?.map((section, si) => (
        <section key={section.heading} aria-labelledby={`guide-section-${si}`} className="mt-14 pt-10 border-t border-border/70">
          <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-10">
            <h2 id={`guide-section-${si}`} className="font-display text-xl text-bright leading-tight">
              {section.heading}
            </h2>
            <div className="max-w-2xl space-y-3">
              {section.paragraphs.map((text, pi) => (
                <p
                  key={pi}
                  className="text-sm font-sans text-dim leading-relaxed [&_a]:text-accent [&_a]:underline [&_code]:font-mono [&_code]:text-xs"
                  dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(text) }}
                />
              ))}
              {section.table && (
                <div
                  className="overflow-x-auto rounded-xl bg-surface shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  // Keyboard users must be able to scroll a table that is wider than the screen.
                  tabIndex={0}
                  role="region"
                  aria-label={`${section.heading} (table)`}
                >
                  <table className="w-full text-left text-xs font-sans text-dim">
                    <thead>
                      <tr>
                        {section.table.head.map(h => (
                          <th key={h} scope="col" className="px-4 py-2.5 font-semibold text-bright">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, ri) => (
                        <tr key={ri} className="border-t border-border/70">
                          {row.map((cell, ci) => (
                            <td key={ci} className="px-4 py-2.5">{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>
      ))}

      {/* ── FAQ & Answer Engine Optimization (AEO) Section ──────────────── */}
      <section aria-labelledby="faq-heading" className="mt-14 pt-10 border-t border-border/70">
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <HelpCircle size={14} className="text-accent" />
              <p className="eyebrow">Frequently Asked</p>
            </div>
            <h2 id="faq-heading" className="font-display text-xl text-bright leading-tight">
              Questions & answers
            </h2>
            <p className="text-xs text-subtle mt-3 font-mono">
              Indexed for search engines and AI assistants
            </p>
          </div>

          <FaqAccordion items={faqs} />
        </div>
      </section>

      {/* ── Privacy & Security Comparison Box ───────────────────────────── */}
      <section className="mt-14 pt-10 border-t border-border/70">
        <div className="rounded-xl bg-surface shadow-soft p-6 sm:p-8">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck size={18} className="text-accent" />
              <p className="eyebrow">Privacy & Security Guarantee</p>
            </div>
            <h2 className="font-display text-xl text-bright leading-tight mb-3">
              Why in-browser processing matters
            </h2>
            <p className="text-xs sm:text-sm font-sans text-dim leading-relaxed mb-4">
              Many online formatters and decoders send your code, JSON payloads, auth tokens, and database schemas to backend servers where they can be cached, logged, or intercepted. <strong>{meta.name}</strong> runs 100% in your browser: what you enter is processed on your device and never leaves it. You can check this in your browser's DevTools Network tab while you use the tool.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-subtle">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400" />
                <span>Zero Server Roundtrips</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400" />
                <span>Zero Telemetry Logs</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={14} className="text-emerald-400" />
                <span>PWA Offline Compatible</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Related tools (same category) ───────────────────────────────── */}
      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-16 pt-8 border-t border-border/70">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 id="related-heading" className="font-display text-xl text-bright leading-tight">
              Related tools
            </h2>
            <Link
              to={`/tools/${meta.category}`}
              className="inline-flex min-h-11 items-center gap-1 text-xs text-accent hover:underline"
            >
              All tools in {categoryLabels[meta.category]} <ArrowRight size={11} aria-hidden="true" />
            </Link>
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {related.map(tool => (
              <li key={tool.slug}>
                <Link
                  to={`/${tool.slug}`}
                  className="group flex h-full gap-3 rounded-xl bg-surface p-3.5 shadow-soft transition-shadow hover:shadow-lift"
                >
                  <ToolTile slug={tool.slug} category={tool.category} icon={tool.icon} size="sm" />
                  <span className="min-w-0">
                    <h3 className="text-[13px] font-semibold leading-tight text-bright">{tool.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-dim">{tool.description}</p>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
    </main>
  )
}

