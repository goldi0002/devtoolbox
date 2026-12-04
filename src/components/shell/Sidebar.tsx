import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Star } from 'lucide-react'
import { tools } from '../../tools/registry'
import { useToolPreferences } from '../../hooks/useToolPreferences'
import {
  PRIMARY_NAV,
  SECONDARY_NAV,
  CATEGORY_NAV,
  activeNavKey,
  toolForSlug,
  type NavItem,
} from './navConfig'

const MAX_PINNED = 6

function Tile({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span
      className="grid h-5 w-5 shrink-0 place-items-center rounded-[5px] text-white shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.15)]"
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      {children}
    </span>
  )
}

function Row({
  to,
  active,
  color,
  icon,
  label,
  count,
  onNavigate,
}: {
  to: string
  active: boolean
  color: string
  icon: ReactNode
  label: string
  count?: number
  onNavigate?: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`flex h-7 items-center gap-2 rounded-md px-2 text-[13px] transition-colors ${
        active ? 'bg-accent text-accent-fg' : 'text-bright hover:bg-border/60'
      }`}
    >
      <Tile color={color}>{icon}</Tile>
      <span className="truncate">{label}</span>
      {count !== undefined && (
        <span className={`ml-auto text-xs tabular-nums ${active ? 'text-accent-fg/70' : 'text-subtle'}`}>{count}</span>
      )}
    </Link>
  )
}

function NavRow({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon
  return (
    <Row
      to={item.path}
      active={active}
      color={item.color}
      icon={<Icon size={12} strokeWidth={2.4} />}
      label={item.label}
      count={item.path === '/tools' ? tools.length : undefined}
      onNavigate={onNavigate}
    />
  )
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="px-2 pb-1 pt-4 text-[11px] font-semibold text-subtle">{children}</p>
}

export function LogoMark({ size = 22 }: { size?: number }) {
  // The original ToolBox4Devs mark: a 2x2 grid of accent squares, two bright and two dim.
  return (
    <span
      className="grid shrink-0 grid-cols-2 gap-[2px] rounded-md bg-accent-soft p-[3px]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="rounded-[2px] bg-accent" />
      <span className="rounded-[2px] bg-accent/40" />
      <span className="rounded-[2px] bg-accent/40" />
      <span className="rounded-[2px] bg-accent" />
    </span>
  )
}

/** The sidebar's contents; shared by the desktop sidebar and the mobile drawer. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation()
  const { favorites } = useToolPreferences()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const active = activeNavKey(pathname)
  const pinned = mounted
    ? favorites
        .map(slug => toolForSlug(slug))
        .filter((tool): tool is NonNullable<typeof tool> => Boolean(tool))
        .slice(0, MAX_PINNED)
    : []

  return (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={onNavigate} className="flex items-center gap-2.5 px-2 pb-4 pt-1">
        <LogoMark size={26} />
        <span className="text-[14px] font-semibold tracking-tight text-bright">ToolBox4Devs</span>
      </Link>

      <nav aria-label="Primary" className="space-y-0.5">
        {PRIMARY_NAV.map(item => (
          <NavRow key={item.path} item={item} active={active.primary === item.path} onNavigate={onNavigate} />
        ))}
      </nav>

      <nav aria-label="Tool categories">
        <SectionLabel>Categories</SectionLabel>
        <div className="space-y-0.5">
          {CATEGORY_NAV.map(cat => {
            const Icon = cat.icon
            return (
              <Row
                key={cat.category}
                to={`/tools/${cat.category}`}
                active={active.category === cat.category}
                color={cat.color}
                icon={<Icon size={12} strokeWidth={2.4} />}
                label={cat.label}
                count={cat.count}
                onNavigate={onNavigate}
              />
            )
          })}
        </div>
      </nav>

      <section aria-label="Pinned tools">
        <SectionLabel>Pinned</SectionLabel>
        {pinned.length > 0 ? (
          <div className="space-y-0.5">
            {pinned.map(tool => (
              <Row
                key={tool.slug}
                to={`/${tool.slug}`}
                active={pathname === `/${tool.slug}`}
                color="#ffcc00"
                icon={<Star size={11} strokeWidth={2.4} className="fill-white" />}
                label={tool.name}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ) : (
          <p className="px-2 text-xs leading-relaxed text-subtle">Star a tool to pin it here.</p>
        )}
      </section>

      <div className="mt-auto pt-4">
        <nav aria-label="About" className="space-y-0.5">
          {SECONDARY_NAV.map(item => (
            <NavRow key={item.path} item={item} active={active.secondary === item.path} onNavigate={onNavigate} />
          ))}
        </nav>
        <p className="flex items-center gap-2 px-2 pt-3 text-xs text-dim">
          <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#30d158]" aria-hidden="true" />
          Everything runs on your device
        </p>
      </div>
    </div>
  )
}

export default function Sidebar() {
  return (
    <aside
      aria-label="Sidebar"
      className="sticky top-0 hidden h-screen w-60 shrink-0 overflow-y-auto border-r border-border bg-border/40 px-2.5 py-3.5 backdrop-blur-xl lg:block"
    >
      <SidebarContent />
    </aside>
  )
}
