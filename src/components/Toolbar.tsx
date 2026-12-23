import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { HardDrive, Download, WifiOff, Star, Search, Menu, X, Keyboard } from 'lucide-react'
import { usePWA } from '../hooks/usePWA'
import { useToolPreferences } from '../hooks/useToolPreferences'
import ThemePicker from './ui/Themepicker'
import FontPicker from './ui/FontPicker'
import { LogoMark, SidebarContent } from './shell/Sidebar'
import { OPEN_MENU_EVENT, OPEN_PALETTE_EVENT } from './shell/navConfig'
import Breadcrumb from './shell/Breadcrumb'
import { useModalFocus } from '../hooks/useModalFocus'
import { toolbarButton, toolbarButtonActive } from './shell/toolbarStyles'

const CommandPalette = lazy(() => import('./CommandPalette'))
const PwaModal = lazy(() => import('./ui/PwaModal'))
const QuickFavoritesDrawer = lazy(() => import('./QuickFavoritesDrawer'))

const iconButton = `${toolbarButton} w-8`

const SHORTCUTS = [
  { keys: ['?'], desc: 'Toggle this panel' },
  { keys: ['Shift', 'F'], desc: 'Favorites & recents drawer' },
  { keys: ['Ctrl', 'B'], desc: 'Toggle favorites drawer' },
  { keys: ['/'], desc: 'Search tools' },
  { keys: ['Ctrl', 'K'], desc: 'Open command palette' },
]

/** The top toolbar: search, favorites, offline status and appearance controls. */
export default function Toolbar() {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [showShortcutHint, setShowShortcutHint] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [pwaOpen, setPwaOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const menuRef = useRef<HTMLElement>(null)
  const shortcutsRef = useRef<HTMLDivElement>(null)
  useModalFocus(menuRef, menuOpen)
  useModalFocus(shortcutsRef, showShortcutHint, false)

  const { isOnline, isInstallable, promptInstall, isInstalled } = usePWA()
  const { favorites } = useToolPreferences()

  // Close the mobile menu on route change
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  // Let the tab bar and page content open the palette / menu
  useEffect(() => {
    const openPalette = () => setPaletteOpen(true)
    const openMenu = () => setMenuOpen(true)
    window.addEventListener(OPEN_PALETTE_EVENT, openPalette)
    window.addEventListener(OPEN_MENU_EVENT, openMenu)
    return () => {
      window.removeEventListener(OPEN_PALETTE_EVENT, openPalette)
      window.removeEventListener(OPEN_MENU_EVENT, openMenu)
    }
  }, [])

  // Global keyboard shortcuts: "?" opens the shortcut panel, "/" or Ctrl/Cmd+K opens the palette
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    const target = e.target as HTMLElement
    const tag = target.tagName

    // also check for contenteditable (CodeMirror)
    const isEditable =
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      target.isContentEditable ||
      target.closest('[contenteditable]')

    if (e.key === 'Escape') {
      setShowShortcutHint(false)
      setPwaOpen(false)
      setDrawerOpen(false)
      setMenuOpen(false)
      return
    }

    if (isEditable) return

    if (e.key === '?') {
      e.preventDefault()
      setShowShortcutHint(h => !h)
    }
    if ((e.shiftKey && (e.key === 'F' || e.key === 'f')) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b')) {
      e.preventDefault()
      setDrawerOpen(d => !d)
    }
    if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault()
      setPaletteOpen(true)
    }
  }, [])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <>
      <header className="sticky top-0 z-40 flex h-[52px] items-center gap-2 border-b border-border bg-bg/80 px-3 backdrop-blur-xl sm:px-5">
        {/* Mobile: menu + logo (the sidebar is hidden below lg) */}
        <button
          type="button"
          className={`${iconButton} lg:hidden`}
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
        >
          <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        <Link to="/" className="flex items-center gap-2 lg:hidden coarse:min-h-11 coarse:min-w-11" aria-label="ToolBox4Devs home">
          <LogoMark size={22} />
          <span className="hidden text-sm font-semibold tracking-tight text-bright min-[480px]:inline">ToolBox4Devs</span>
        </Link>

        <Breadcrumb />

        {/* Pages can portal extra title content, view tabs and actions into these slots */}
        <div id="toolbar-title" className="flex min-w-0 items-center gap-2 empty:hidden" />
        <div id="toolbar-center" className="no-scrollbar ml-2 hidden min-w-0 shrink overflow-x-auto sm:flex" />

        <div className="ml-auto flex items-center gap-1">
          <div id="toolbar-actions" className="flex items-center gap-1.5 empty:hidden" />
          {!isOnline && (
            <button
              onClick={() => setPwaOpen(true)}
              className="mr-1 flex min-h-8 items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-500 transition-colors hover:bg-amber-500/20"
              aria-label="Offline mode active. Open offline details"
              title="Offline Mode Active — Click for details"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Offline</span>
            </button>
          )}

          {isInstallable && !isInstalled && (
            <button
              onClick={promptInstall}
              className="mr-1 hidden min-h-8 items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent hover:text-accent-fg xl:flex"
              title="Install ToolBox4Devs as a desktop application"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Install</span>
            </button>
          )}

          <button
            onClick={() => setPaletteOpen(true)}
            className="toolbar-search-wide mr-1 hidden h-8 w-56 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent bg-border/50 px-2.5 text-[13px] text-dim transition-colors hover:bg-border/80 md:flex"
            aria-label="Open command palette"
            aria-haspopup="dialog"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Search tools</span>
            <kbd className="ml-auto rounded px-1 text-[11px] font-medium text-dim">Ctrl K</kbd>
          </button>
          <button
            onClick={() => setPaletteOpen(true)}
            className={`toolbar-search-icon ${iconButton} md:hidden`}
            aria-label="Search tools"
          >
            <Search className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>

          <button
            onClick={() => setDrawerOpen(true)}
            className={`${iconButton} hidden sm:flex`}
            aria-label={`Favorites & Recent Tools${favorites.length > 0 ? `, ${favorites.length} saved` : ''} (Shift+F)`}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            title="Favorites & Recent Tools (Shift+F)"
          >
            <Star aria-hidden="true" className={`h-4 w-4 ${favorites.length > 0 ? 'fill-amber-400 text-amber-400' : ''}`} />
            {favorites.length > 0 && (
              <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-accent px-1 text-[9px] font-semibold leading-none text-accent-fg">
                {favorites.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setPwaOpen(true)}
            className={`${iconButton} hidden sm:flex`}
            aria-label="PWA & Offline Storage Manager"
            aria-haspopup="dialog"
            aria-expanded={pwaOpen}
            title="PWA & Offline Storage (Caches, App Status)"
          >
            <HardDrive className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            onClick={() => setShowShortcutHint(h => !h)}
            className={`${iconButton} hidden sm:flex ${showShortcutHint ? toolbarButtonActive : ''}`}
            aria-label="Keyboard shortcuts"
            aria-haspopup="dialog"
            aria-expanded={showShortcutHint}
            title="Keyboard shortcuts (?)"
          >
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </button>

          <span className="hidden sm:contents"><FontPicker /></span>
          <ThemePicker />
        </div>
      </header>

      {/* Mobile slide-over menu. inset-0 alone stops short on phones once the address bar
          hides, so the backdrop spans the large viewport (lvh) and the panel the visible one
          (dvh); see .mobile-menu-overlay in index.css. */}
      {menuOpen && (
        <div className="mobile-menu-overlay fixed inset-x-0 top-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/30 backdrop-blur-sm" aria-hidden="true" onClick={() => setMenuOpen(false)} />
          <aside
            ref={menuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="mobile-menu-panel absolute left-0 top-0 w-72 max-w-[85vw] animate-fade-in overflow-y-auto border-r border-border bg-bg px-2.5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-lift"
          >
            <button
              type="button"
              className="absolute right-2.5 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-md text-dim transition-colors hover:bg-border/60 hover:text-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
            >
              <X className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        </Suspense>
      )}

      {pwaOpen && (
        <Suspense fallback={null}>
          <PwaModal isOpen={pwaOpen} onClose={() => setPwaOpen(false)} />
        </Suspense>
      )}

      {drawerOpen && (
        <Suspense fallback={null}>
          <QuickFavoritesDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
        </Suspense>
      )}

      {/* ── Keyboard shortcut panel ─────────────────────────────────────── */}
      {showShortcutHint && (
        <>
          <div className="fixed inset-0 z-40 animate-fade-in bg-black/20 backdrop-blur-sm" aria-hidden="true" onClick={() => setShowShortcutHint(false)} />
          <div
            ref={shortcutsRef}
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            className="fixed right-4 top-16 z-50 w-72 animate-slide-up overflow-hidden rounded-xl bg-surface shadow-lift sm:right-6"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-xs font-semibold text-dim">Keyboard shortcuts</span>
              <button
                onClick={() => setShowShortcutHint(false)}
                className="-mr-2 flex h-8 w-8 items-center justify-center rounded-md text-xs text-dim transition-colors hover:text-bright"
                aria-label="Close keyboard shortcuts"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="divide-y divide-border">
              {SHORTCUTS.map(row => (
                <div key={row.desc} className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-[13px] text-dim">{row.desc}</span>
                  <div className="flex items-center gap-1">
                    {row.keys.map(k => (
                      <kbd key={k} className="rounded-md bg-border/60 px-1.5 py-0.5 text-[11px] font-medium text-light">
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-border px-4 py-2.5">
              <p className="text-[11px] text-dim">
                Press <kbd className="rounded bg-border/60 px-1">Esc</kbd> or click outside to close
              </p>
            </div>
          </div>
        </>
      )}
    </>
  )
}
