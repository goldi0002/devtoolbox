import { memo } from 'react'
import ToolIcon from './ToolIcon'
import { CATEGORY_STYLE } from '../shell/navConfig'

interface ToolTileProps {
  slug?: string
  category?: string
  icon?: string
  /** `sm` for lists, `md` for cards, `lg` for "app icon" tiles */
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const DIMENSIONS = {
  sm: { box: 'h-7 w-7 rounded-[7px]', icon: 14 },
  md: { box: 'h-9 w-9 rounded-[9px]', icon: 18 },
  lg: { box: 'h-14 w-14 rounded-[14px]', icon: 26 },
}

/** A tool's icon on a macOS-style gradient squircle, coloured by its category. */
const ToolTile = memo(function ToolTile({ slug, category, icon, size = 'md', className = '' }: ToolTileProps) {
  const color = CATEGORY_STYLE[category as keyof typeof CATEGORY_STYLE]?.color ?? '#8e8e93'
  const dim = DIMENSIONS[size]
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center text-white shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.18),0_1px_2px_rgba(0,0,0,0.18)] ${dim.box} ${className}`}
      style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${color} 72%, white), ${color})` }}
    >
      <ToolIcon slug={slug} category={category} name={icon} size={dim.icon} />
    </span>
  )
})

export default ToolTile
