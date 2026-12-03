interface ToolLayoutProps {
  title: string
  description: string
  tag: string
  children: React.ReactNode
}

export default function ToolLayout({ title, description, tag, children }: ToolLayoutProps) {
  return (
    <section className="rounded-xl bg-surface shadow-soft overflow-hidden">
      <header className="relative border-b border-border/70 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <span className="tag">{tag}</span>
          </div>
          <h2 className="text-bright font-sans font-semibold text-lg">{title}</h2>
        </div>
        <p className="hidden sm:block text-dim text-xs max-w-sm text-right leading-relaxed">
          {description}
        </p>
      </header>
      <div className="p-5 sm:p-6">
        {children}
      </div>
    </section>
  )
}
