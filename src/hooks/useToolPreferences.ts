import { startTransition, useCallback, useEffect, useMemo, useState } from 'react'

const FAVORITES_KEY = 'toolbox4devs:favorites'
const RECENTS_KEY = 'toolbox4devs:recent-tools'
const OPERATIONS_KEY = 'toolbox4devs:operations-count'
const MAX_RECENTS = 8

function readList(key: string): string[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/** True when two lists hold the same items in the same order. */
export function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i])
}

/** Keep the previous array when the contents are unchanged, so React can skip the re-render. */
const keepIfSame = (next: string[]) => (prev: string[]) => (sameList(prev, next) ? prev : next)

function writeList(key: string, value: string[]) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(key, JSON.stringify(value))
  window.dispatchEvent(new CustomEvent('toolbox4devs:preferences-changed'))
}

function getOperationsCount(): number {
  if (typeof window === 'undefined') return 18
  try {
    const val = parseInt(window.localStorage.getItem(OPERATIONS_KEY) ?? '18', 10)
    return isNaN(val) ? 18 : Math.max(val, 18)
  } catch {
    return 18
  }
}

export function useToolPreferences() {
  // Start from the same values the pre-rendered HTML used; the effect below reads
  // localStorage after mount. Reading it here would break hydration.
  const [favorites, setFavorites] = useState<string[]>([])
  const [recentTools, setRecentTools] = useState<string[]>([])
  const [operationsCount, setOperationsCount] = useState<number>(18)

  useEffect(() => {
    // Background syncs are transitions: on a tool page the first sync runs while the lazy
    // tool chunk may still be hydrating, and an urgent update there makes React discard the
    // server HTML for that Suspense boundary (error #421).
    const sync = () => {
      const nextFavorites = readList(FAVORITES_KEY)
      const nextRecents = readList(RECENTS_KEY)
      const nextOps = getOperationsCount()
      startTransition(() => {
        setFavorites(keepIfSame(nextFavorites))
        setRecentTools(keepIfSame(nextRecents))
        setOperationsCount(nextOps)
      })
    }
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener('toolbox4devs:preferences-changed', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('toolbox4devs:preferences-changed', sync)
    }
  }, [])

  const favoriteSet = useMemo(() => new Set(favorites), [favorites])

  const toggleFavorite = useCallback((slug: string) => {
    const next = favoriteSet.has(slug)
      ? favorites.filter(item => item !== slug)
      : [slug, ...favorites]
    setFavorites(next)
    writeList(FAVORITES_KEY, next)
  }, [favoriteSet, favorites])

  const recordRecentTool = useCallback((slug: string) => {
    const current = readList(RECENTS_KEY)
    const next = [slug, ...current.filter(item => item !== slug)].slice(0, MAX_RECENTS)
    // Called from a tool page's mount effect, during hydration: see sync above.
    startTransition(() => setRecentTools(keepIfSame(next)))
    writeList(RECENTS_KEY, next)

    if (typeof window !== 'undefined') {
      const nextOps = getOperationsCount() + 1
      window.localStorage.setItem(OPERATIONS_KEY, String(nextOps))
      startTransition(() => setOperationsCount(nextOps))
      window.dispatchEvent(new CustomEvent('toolbox4devs:preferences-changed'))
    }
  }, [])

  const removeRecentTool = useCallback((slug: string) => {
    const current = readList(RECENTS_KEY)
    const next = current.filter(item => item !== slug)
    setRecentTools(next)
    writeList(RECENTS_KEY, next)
  }, [])

  const clearRecentTools = useCallback(() => {
    setRecentTools([])
    writeList(RECENTS_KEY, [])
  }, [])

  return {
    favorites,
    favoriteSet,
    recentTools,
    operationsCount,
    toggleFavorite,
    recordRecentTool,
    removeRecentTool,
    clearRecentTools
  }
}
