import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/** Focusable descendants of `root`, in tab order, skipping hidden ones. */
export function focusableWithin(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(el => el.getClientRects().length > 0)
}

/**
 * Modal behaviour for a panel while `active`: moves focus into it, keeps Tab inside it,
 * locks body scroll, and puts focus back where it was when the panel closes.
 * Escape is left to the caller.
 */
export function useModalFocus(ref: RefObject<HTMLElement | null>, active: boolean, lockScroll = true) {
  useEffect(() => {
    const panel = ref.current
    if (!active || !panel) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.body.style.overflow
    if (lockScroll) document.body.style.overflow = 'hidden'

    const first = focusableWithin(panel)[0]
    if (first) first.focus()
    else {
      panel.tabIndex = -1
      panel.focus()
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Tab' || !panel) return
      const items = focusableWithin(panel)
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const firstEl = items[0]
      const lastEl = items[items.length - 1]
      const current = document.activeElement
      if (!panel.contains(current)) {
        e.preventDefault()
        firstEl.focus()
      } else if (e.shiftKey && current === firstEl) {
        e.preventDefault()
        lastEl.focus()
      } else if (!e.shiftKey && current === lastEl) {
        e.preventDefault()
        firstEl.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (lockScroll) document.body.style.overflow = overflow
      if (previous && previous.isConnected) previous.focus()
    }
  }, [ref, active, lockScroll])
}
