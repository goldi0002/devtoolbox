import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { useToolPreferences } from '../hooks/useToolPreferences'
import ToolTile from './ui/ToolTile'
import type { ToolCategory } from '../tools/tool-meta'

interface ToolCardProps {
  slug: string
  title: string
  description: string
  tag: string
  category?: ToolCategory | string
  icon?: string
  /** Kept for call-site compatibility; cards no longer animate in. */
  index?: number
}

export default function ToolCard({ slug, title, description, tag, category, icon }: ToolCardProps) {
  const { favoriteSet, toggleFavorite } = useToolPreferences()
  const isFavorited = favoriteSet.has(slug)

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    toggleFavorite(slug)
  }

  return (
    <Link
      to={`/${slug}`}
      className="group flex h-full gap-3.5 rounded-xl bg-surface p-4 shadow-soft transition-shadow duration-200 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <ToolTile slug={slug} category={category} icon={icon} size="md" />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[14px] font-semibold leading-snug text-bright">{title}</h3>
          <button
            type="button"
            onClick={handleFavoriteClick}
            className={`-mr-1 -mt-0.5 shrink-0 rounded-md p-1 transition-all ${
              isFavorited
                ? 'text-amber-400'
                : 'text-subtle opacity-0 hover:text-amber-400 focus-visible:opacity-100 group-hover:opacity-100'
            }`}
            title={isFavorited ? 'Unpin tool' : 'Pin tool'}
            aria-label={`${isFavorited ? 'Unpin' : 'Pin'} ${title}`}
          >
            <Star className={`h-3.5 w-3.5 ${isFavorited ? 'fill-amber-400' : ''}`} />
          </button>
        </div>
        <p className="mt-0.5 line-clamp-2 flex-1 text-[12.5px] leading-relaxed text-dim">{description}</p>
        <span className="mt-2.5 inline-flex w-fit items-center rounded-full bg-border/60 px-2 py-0.5 text-[11px] font-medium text-dim">
          {tag}
        </span>
      </div>
    </Link>
  )
}
