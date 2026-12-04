interface ToolLayoutProps {
  title: string
  description: string
  tag: string
  children: React.ReactNode
}

/**
 * Workspace wrapper for a tool. The title and actions live in the app toolbar,
 * so this only adds a one-line description above the tool's own controls.
 */
export default function ToolLayout({ title, description, tag, children }: ToolLayoutProps) {
  return (
    <section data-tool-tag={tag}>
      <h2 className="sr-only">{title}</h2>
      {description && <p className="mb-4 max-w-3xl text-[13px] leading-relaxed text-dim">{description}</p>}
      <div>{children}</div>
    </section>
  )
}
