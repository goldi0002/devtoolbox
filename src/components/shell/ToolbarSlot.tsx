import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/** Renders children into an element of the app toolbar (`#toolbar-title`, `#toolbar-center`, `#toolbar-actions`). */
export default function ToolbarSlot({ id, children }: { id: 'toolbar-title' | 'toolbar-center' | 'toolbar-actions'; children: React.ReactNode }) {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  useEffect(() => setTarget(document.getElementById(id)), [id])
  return target ? createPortal(children, target) : null
}
