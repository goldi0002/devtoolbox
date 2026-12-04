import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: React.ReactNode
  valueClassName?: string
  /** Optional Lucide icon component displayed next to the value */
  icon?: LucideIcon
  /** Visual variant — reserved for future styling */
  variant?: string
  /** Optional secondary text displayed below the main value */
  subValue?: string
  /** Optional secondary text displayed below the main value (alias for subValue) */
  subtext?: string
}

export default function StatCard({ label, value, valueClassName = '', icon: Icon, subValue, subtext }: StatCardProps) {
  const displaySubtext = subValue ?? subtext

  return (
    <div className="rounded-lg bg-surface px-3 py-2 shadow-soft">
      <div className="text-subtle mb-1">{label}</div>
      <div className="flex items-center gap-2">
        {Icon && <Icon size={14} className="text-accent shrink-0" />}
        <div className={`text-bright ${valueClassName}`.trim()}>{value}</div>
      </div>
      {displaySubtext && (
        <div className="text-[11px] text-dim mt-1 truncate">{displaySubtext}</div>
      )}
    </div>
  )
}
