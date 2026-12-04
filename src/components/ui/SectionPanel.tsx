import CopyButton from '../CopyButton'

interface SectionPanelProps {
  label?: string
  /** Alternative to `label` — renders a readable title in the panel header */
  title?: string
  children: React.ReactNode
  /** Tailwind background class for the status dot, e.g. `bg-green-400`. */
  dot?: string
  copyText?: string
  extra?: React.ReactNode
  /** Action button(s) rendered on the right side of the header */
  action?: React.ReactNode
}

export default function SectionPanel({ label, title, children, dot, copyText, extra, action }: SectionPanelProps) {
  const headerText = label ?? title ?? ''
  return (
    <div className="rounded-xl bg-surface shadow-soft overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/70">
        <div className="flex items-center gap-2">
          {dot && <span className={`w-2 h-2 rounded-full ${dot}`} />}
          <span className="text-xs font-semibold text-subtle">{headerText}</span>
        </div>
        <div className="flex items-center gap-2">
          {extra}
          {action}
          {copyText !== undefined && <CopyButton text={copyText} disabled={!copyText} />}
        </div>
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  )
}
