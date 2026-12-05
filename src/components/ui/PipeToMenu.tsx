import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Workflow, ChevronDown } from 'lucide-react'
import { PIPE_TARGETS, pipeTargetLocation, pipelineStudioLocation } from '../../utils/pipeTargets'

interface PipeToMenuProps {
  /** Text sent to the chosen tool. */
  text: string
  /** Tool ids (see PIPE_TARGETS) to leave out, e.g. the tool the menu is rendered in. */
  exclude?: ReadonlyArray<string>
}

/** "Pipe to..." dropdown shared by OutputPanel and tools with a custom result panel. */
export default function PipeToMenu({ text, exclude = [] }: PipeToMenuProps) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const go = (location: string) => {
    setOpen(false)
    navigate(location)
  }

  const itemClass = 'w-full text-left px-3 py-1.5 hover:bg-border/60 text-dim hover:text-bright'

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="true"
        aria-expanded={open}
        title="Pipe output to another tool or pipeline"
        className="flex items-center gap-1 px-2 py-1 rounded text-xs font-mono text-dim hover:text-bright hover:bg-border/60 transition-colors border border-border/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Workflow size={12} className="text-accent" aria-hidden="true" />
        <span>Pipe to...</span>
        <ChevronDown size={10} aria-hidden="true" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" aria-hidden="true" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 w-48 rounded-lg border border-border bg-surface shadow-lg z-50 py-1 text-xs font-mono">
            <button
              type="button"
              onClick={() => go(pipelineStudioLocation(text))}
              className="w-full text-left px-3 py-1.5 hover:bg-border/60 text-bright flex items-center justify-between"
            >
              <span>Pipeline Studio</span>
              <span className="text-[10px] text-accent font-semibold">Chain</span>
            </button>
            <div className="h-px bg-border/60 my-1" />
            {PIPE_TARGETS.filter((t) => !exclude.includes(t.id)).map((target) => (
              <button key={target.id} type="button" onClick={() => go(pipeTargetLocation(target, text))} className={itemClass}>
                {target.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
