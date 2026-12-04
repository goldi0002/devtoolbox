import { Link, useLocation } from 'react-router-dom'
import { Home, LayoutGrid, Search, Workflow, Ellipsis } from 'lucide-react'
import { OPEN_MENU_EVENT, OPEN_PALETTE_EVENT, activeNavKey } from './navConfig'

const itemClass = (active: boolean) =>
  `flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
    active ? 'text-accent' : 'text-subtle'
  }`

/** iOS-style bottom bar, shown below the `lg` breakpoint. */
export default function TabBar() {
  const { pathname } = useLocation()
  const active = activeNavKey(pathname)
  const toolsActive = active.primary === '/tools' || Boolean(active.category)

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 border-t border-border bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <Link to="/" className={itemClass(active.primary === '/')}>
        <Home size={21} strokeWidth={1.8} />
        Home
      </Link>
      <Link to="/tools" className={itemClass(toolsActive)}>
        <LayoutGrid size={21} strokeWidth={1.8} />
        Tools
      </Link>
      <button type="button" className={itemClass(false)} onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}>
        <Search size={21} strokeWidth={1.8} />
        Search
      </button>
      <Link to="/pipeline-studio" className={itemClass(active.primary === '/pipeline-studio')}>
        <Workflow size={21} strokeWidth={1.8} />
        Pipelines
      </Link>
      <button type="button" className={itemClass(false)} onClick={() => window.dispatchEvent(new Event(OPEN_MENU_EVENT))}>
        <Ellipsis size={21} strokeWidth={1.8} />
        More
      </button>
    </nav>
  )
}
