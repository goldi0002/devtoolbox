import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Search, SearchX, Terminal, X } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import {
  CURL_CODE_HINT,
  CURL_HINT,
  MOST_USED,
  STATUSES,
  STATUS_CLASSES,
  classCounts,
  classOf,
  filterStatuses,
  findStatus,
  parseStatusHash,
  resultSummary,
  statusLine,
  type ClassFilter,
  type StatusClass,
  type StatusRow,
} from '../../../utils/httpStatus'

/** Tinted, theme-safe class colours. Text stays text-bright; the class name is always shown too. */
const CLASS_TINT: Record<StatusClass, string> = {
  '1xx': 'border-sky-500/50 bg-sky-500/10',
  '2xx': 'border-emerald-500/50 bg-emerald-500/10',
  '3xx': 'border-amber-500/50 bg-amber-500/10',
  '4xx': 'border-orange-500/50 bg-orange-500/10',
  '5xx': 'border-rose-500/50 bg-rose-500/10',
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

function classLabel(code: number): string {
  const id = classOf(code)
  return `${id} ${STATUS_CLASSES.find((c) => c.id === id)?.label ?? ''}`
}

function CodeBadge({ code, large }: { code: number; large?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border font-mono font-bold text-bright ${CLASS_TINT[classOf(code)]} ${
        large ? 'h-12 min-w-[4.5rem] px-3 text-2xl' : 'h-9 min-w-[3.25rem] px-2 text-base'
      }`}
    >
      {code}
    </span>
  )
}

function DetailBody({ status, onSelect }: { status: StatusRow; onSelect: (code: number) => void }) {
  const line = statusLine(status)
  const section = 'text-[11px] font-semibold uppercase tracking-wide text-dim mb-1.5'
  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center gap-3">
        <CodeBadge code={status.code} large />
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-bright">{status.label}</h3>
          <p className="text-xs text-dim">{classLabel(status.code)}</p>
        </div>
      </div>

      <section>
        <h4 className={section}>Meaning</h4>
        <p className="text-sm text-bright leading-relaxed">{status.meaning}</p>
      </section>
      <section>
        <h4 className={section}>When to use it</h4>
        <p className="text-sm text-dim leading-relaxed">{status.usage}</p>
      </section>
      <section>
        <h4 className={section}>Typical causes</h4>
        <ul className="list-disc space-y-1 pl-5 text-sm text-dim">
          {status.causes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>
      <section>
        <h4 className={section}>How to fix or handle it</h4>
        <ul className="list-disc space-y-1 pl-5 text-sm text-dim">
          {status.fix.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </section>

      <section>
        <h4 className={section}>Related codes</h4>
        <div className="flex flex-wrap gap-2">
          {status.related.map((code) => {
            const rel = findStatus(code)
            if (!rel) return null
            return (
              <button
                key={code}
                type="button"
                onClick={() => onSelect(code)}
                aria-label={`Show ${code} ${rel.label}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs text-bright hover:bg-muted/60 ${CLASS_TINT[classOf(code)]} ${FOCUS}`}
              >
                <span className="font-mono font-bold">{code}</span>
                <span>{rel.label}</span>
              </button>
            )
          })}
        </div>
      </section>

      <section>
        <h4 className={section}>Status line</h4>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
          <code className="min-w-0 break-all font-mono text-sm text-bright">{line}</code>
          <CopyButton text={line} aria-label={`Copy status line ${line}`} />
        </div>
      </section>

      <section>
        <h4 className={section}>
          <span className="inline-flex items-center gap-1.5">
            <Terminal size={12} aria-hidden="true" /> Check it with curl
          </span>
        </h4>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
            <code className="min-w-0 break-all font-mono text-xs text-bright">{CURL_HINT}</code>
            <CopyButton text={CURL_HINT} aria-label="Copy curl command" />
          </div>
          <p className="text-xs text-dim">
            The first line of the output is the status line, for example <span className="font-mono text-bright">{line}</span>. To print only
            the code, use <span className="font-mono text-bright break-all">{CURL_CODE_HINT}</span>.
          </p>
        </div>
      </section>

      <p className="flex items-center gap-1.5 border-t border-border/70 pt-3 text-xs text-dim">
        <BookOpen size={13} aria-hidden="true" /> Reference: {status.rfc}
      </p>
    </div>
  )
}

export default function HttpStatusLookup() {
  const [query, setQuery] = useState('')
  const [cls, setCls] = useState<ClassFilter>('all')
  const [selected, setSelected] = useState<number | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const matches = useMemo(() => filterStatuses(query, cls), [query, cls])
  const counts = useMemo(() => classCounts(query), [query])
  const selectedStatus = selected === null ? undefined : findStatus(selected)

  const select = useCallback((code: number | null) => {
    setSelected(code)
    if (typeof window !== 'undefined') {
      const url = `${window.location.pathname}${window.location.search}${code === null ? '' : `#${code}`}`
      window.history.replaceState(window.history.state, '', url)
    }
  }, [])

  // Read the deep link after mount so server and client markup match.
  useEffect(() => {
    const apply = () => {
      const code = parseStatusHash(window.location.hash)
      if (code !== null) setSelected(code)
    }
    apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  }, [])

  // "/" focuses the search box on this page (instead of opening the global palette; Ctrl+K still does).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      e.preventDefault()
      e.stopPropagation()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Keep the chosen row in view (the list scrolls on its own, and on mobile the detail opens inline).
  useEffect(() => {
    if (selected === null) return
    listRef.current?.querySelector(`[data-code="${selected}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const clearFilters = () => {
    setQuery('')
    setCls('all')
    searchRef.current?.focus()
  }

  const moveFocus = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const items = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('button[data-status-row]') ?? [])
    const idx = items.indexOf(document.activeElement as HTMLButtonElement)
    if (idx < 0) return
    e.preventDefault()
    items[Math.max(0, Math.min(items.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
  }

  const showMostUsed = !query.trim() && cls === 'all'
  const summary = resultSummary(matches.length, STATUSES.length, query)

  const chips: Array<{ id: ClassFilter; label: string }> = [
    { id: 'all', label: 'All' },
    ...STATUS_CLASSES.map((c) => ({ id: c.id as ClassFilter, label: `${c.id} ${c.label}` })),
  ]

  return (
    <ToolLayout
      title="HTTP Status Lookup"
      description="Search common HTTP response codes and keep their meanings handy while debugging"
      tag="http"
    >
      <div className="space-y-4">
        {/* Search + filters */}
        <div className="space-y-3 rounded-xl bg-surface p-3 shadow-soft">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim" aria-hidden="true" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query) setQuery('')
              }}
              aria-label="Search by code or status text"
              placeholder="Search code, name or description, e.g. 404, unauthorized, rate limit"
              autoComplete="off"
              spellCheck={false}
              className={`w-full rounded-lg border border-border bg-bg py-2.5 pl-9 pr-24 text-sm text-bright placeholder:text-dim ${FOCUS}`}
            />
            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    searchRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className={`rounded p-1 text-dim hover:text-bright ${FOCUS}`}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
              <kbd
                className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-[11px] text-dim sm:inline"
                title="Press / to focus the search box"
              >
                /
              </kbd>
            </div>
          </div>

          <div role="group" aria-label="Filter by class" className="flex flex-wrap gap-2">
            {chips.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={cls === c.id}
                onClick={() => setCls(c.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${FOCUS} ${
                  cls === c.id ? 'bg-accent text-accent-fg shadow-soft' : 'bg-muted/40 text-dim hover:text-bright'
                }`}
              >
                {c.label}
                <span className="font-mono opacity-90">{counts[c.id]}</span>
              </button>
            ))}
          </div>

          {showMostUsed && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Most used codes">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-dim">Most used</span>
              {MOST_USED.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => select(code)}
                  aria-label={`Show ${code} ${findStatus(code)?.label ?? ''}`}
                  aria-pressed={selected === code}
                  className={`rounded-md border px-2 py-0.5 font-mono text-xs font-bold text-bright hover:bg-muted/60 ${CLASS_TINT[classOf(code)]} ${FOCUS} ${
                    selected === code ? 'ring-2 ring-accent' : ''
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          )}

          <p aria-live="polite" role="status" className="text-xs text-dim" data-testid="status-summary">
            {summary}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_26rem]">
          {/* List */}
          <div className="overflow-hidden rounded-xl bg-surface shadow-soft">
            <div className="flex items-center justify-between border-b border-border/70 px-4 py-2.5">
              <h2 className="text-xs font-semibold text-dim">Status codes</h2>
              <span className="font-mono text-xs text-dim">{matches.length}</span>
            </div>
            {selectedStatus && !matches.some((s) => s.code === selectedStatus.code) && (
              <div className="border-b border-border/60 bg-muted/20 lg:hidden" data-testid="status-detail-inline">
                <DetailBody status={selectedStatus} onSelect={select} />
              </div>
            )}
            {matches.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
                <SearchX size={22} className="text-accent" aria-hidden="true" />
                <p className="text-sm text-bright">
                  {query.trim() ? `No status codes match “${query.trim()}”.` : 'No status codes in this class.'}
                </p>
                <p className="text-xs text-dim">Try a code like 404, a word like “timeout”, or a class like 5xx.</p>
                <button type="button" onClick={clearFilters} className={`btn-ghost text-xs ${FOCUS}`}>
                  Clear search and filters
                </button>
              </div>
            ) : (
              <ul
                ref={listRef}
                onKeyDown={moveFocus}
                aria-label="HTTP status codes"
                className="max-h-[32rem] divide-y divide-border/60 overflow-y-auto lg:max-h-[calc(100vh-22rem)] lg:min-h-[24rem]"
              >
                {matches.map((s) => {
                  const active = selected === s.code
                  return (
                    <li key={s.code} data-code={s.code}>
                      <button
                        type="button"
                        data-status-row
                        onClick={() => select(active ? null : s.code)}
                        aria-expanded={active}
                        aria-current={active ? 'true' : undefined}
                        className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted/40 ${FOCUS} focus-visible:ring-inset ${
                          active ? 'bg-accent-soft' : ''
                        }`}
                      >
                        <CodeBadge code={s.code} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline gap-2">
                            <span className="truncate text-sm font-semibold text-bright">{s.label}</span>
                            <span className="shrink-0 text-[11px] text-dim">{s.category}</span>
                          </span>
                          <span className="block truncate text-xs text-dim" title={s.meaning}>
                            {s.meaning}
                          </span>
                        </span>
                      </button>
                      {active && selectedStatus && (
                        <div className="border-t border-border/60 bg-muted/20 lg:hidden" data-testid="status-detail-inline">
                          <DetailBody status={selectedStatus} onSelect={select} />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Detail (wide screens) */}
          <aside
            aria-label="Status code details"
            className="hidden overflow-hidden rounded-xl bg-surface shadow-soft lg:sticky lg:top-16 lg:block"
            data-testid="status-detail"
          >
            <div className="flex items-center justify-between border-b border-border/70 px-4 py-2.5">
              <h2 className="text-xs font-semibold text-dim">Details</h2>
              {selectedStatus && (
                <button
                  type="button"
                  onClick={() => select(null)}
                  className={`rounded p-1 text-dim hover:text-bright ${FOCUS}`}
                  aria-label="Close details"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            {selectedStatus ? (
              <div className="max-h-[calc(100vh-10rem)] overflow-y-auto">
                <DetailBody status={selectedStatus} onSelect={select} />
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <BookOpen size={22} className="text-accent" aria-hidden="true" />
                <p className="text-sm text-bright">Select a status code</p>
                <p className="text-xs text-dim">
                  See what it means, when to use it, typical causes, how to handle it and related codes. Selected codes can be shared as
                  a link, such as #404.
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </ToolLayout>
  )
}
