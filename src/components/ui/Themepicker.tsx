import { useState, useEffect, useRef } from 'react'
import { readStorage, writeStorage } from '../../lib/storage'
import { reportError } from '../../utils/errors'
import { Palette } from 'lucide-react'
import { toolbarButton, toolbarButtonActive } from '../shell/toolbarStyles'

type Theme = 'toolbox4devs' | 'light' | 'dark' | 'sepia' | 'nord' | 'terminal' | 'dracula' | 'solarized' | 'rose' | 'monokai'

const THEMES: { id: Theme; label: string; icon: string }[] = [
    { id: 'toolbox4devs', label: 'Toolbox4Devs', icon: '🧰' },
    { id: 'light', label: 'Light', icon: '☀️' },
    { id: 'dark', label: 'Dark', icon: '🌙' },
    { id: 'sepia', label: 'Sepia', icon: '📜' },
    { id: 'nord', label: 'Nord', icon: '❄️' },
    { id: 'terminal', label: 'Terminal', icon: '💻' },
    { id: 'dracula', label: 'Dracula', icon: '🧛‍♂️' },
    { id: 'solarized', label: 'Solarized', icon: '🌊' },
    { id: 'rose', label: 'Rose', icon: '🌹' },
    { id: 'monokai', label: 'Monokai', icon: '🍊' },
]

function getInitialTheme(): Theme {
    if (typeof window === 'undefined') return 'toolbox4devs'
    const stored = readStorage('localStorage', 'theme') as Theme | null
    if (stored && THEMES.some(t => t.id === stored)) return stored
    try {
        return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'toolbox4devs'
    } catch (error) {
        reportError('Failed to read color scheme preference', error)
        return 'toolbox4devs'
    }
}

const DARK_THEMES: Set<Theme> = new Set(['dark', 'toolbox4devs', 'nord', 'terminal', 'dracula', 'solarized', 'rose', 'monokai'])

function applyTheme(theme: Theme) {
    document.documentElement.setAttribute('data-theme', theme)
    if (DARK_THEMES.has(theme)) {
        document.documentElement.classList.add('dark')
    } else {
        document.documentElement.classList.remove('dark')
    }
    // Persistence is best-effort: the theme still applies when storage is blocked.
    writeStorage('localStorage', 'theme', theme)
}

export default function ThemePicker() {
    const [theme, setTheme] = useState<Theme>('toolbox4devs')
    const [open, setOpen] = useState(false)
    const [mounted, setMounted] = useState(false)
    const ref = useRef<HTMLDivElement>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        const t = getInitialTheme()
        setTheme(t)
        applyTheme(t)
        setMounted(true)
    }, [])

    // Close on click outside
    useEffect(() => {
        if (!open) return
        function handleClick(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(false)
            }
        }
        // slight delay so the toggle click doesn't immediately close
        const id = setTimeout(() => document.addEventListener('mousedown', handleClick), 0)
        return () => {
            clearTimeout(id)
            document.removeEventListener('mousedown', handleClick)
        }
    }, [open])

    // Close on Escape
    useEffect(() => {
        if (!open) return
        function handleKey(e: KeyboardEvent) {
            if (e.key === 'Escape') {
                setOpen(false)
                triggerRef.current?.focus()
            }
        }
        document.addEventListener('keydown', handleKey)
        return () => document.removeEventListener('keydown', handleKey)
    }, [open])

    const select = (t: Theme) => {
        setTheme(t)
        applyTheme(t)
        setOpen(false)
        triggerRef.current?.focus()
    }

    const current = THEMES.find(t => t.id === theme)

    if (!mounted) return null

    return (
        <div ref={ref} className="relative">

            {/* Trigger button */}
            <button
                ref={triggerRef}
                onClick={() => setOpen(o => !o)}
                className={`${toolbarButton} w-8 ${open ? toolbarButtonActive : ''}`}
                aria-label={`Change theme (current: ${current?.label ?? theme})`}
                aria-haspopup="true"
                aria-expanded={open}
                aria-controls="theme-picker-panel"
                title="Change theme"
            >
                <Palette className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Dropdown */}
            {open && (
                <div id="theme-picker-panel" role="group" aria-label="Theme" className="absolute right-0 top-9 z-50 w-40 animate-fade-in overflow-hidden rounded-lg border border-border bg-bg shadow-lg">
                    {/* Header */}
                    <div className="px-3 py-2 border-b border-border">
                        <span aria-hidden="true" className="text-[11px] font-semibold text-subtle">
                            Theme
                        </span>
                    </div>

                    {/* Options */}
                    {THEMES.map(t => (
                        <button
                            key={t.id}
                            onClick={() => select(t.id)}
                            aria-pressed={theme === t.id}
                            className={`w-full flex min-h-8 items-center gap-2.5 px-3 py-2 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent
                transition-colors text-left
                ${theme === t.id
                                    ? 'text-bright bg-surface'
                                    : 'text-dim hover:text-bright hover:bg-surface'
                                }`}
                        >
                            <span className="text-sm leading-none" aria-hidden="true">{t.icon}</span>
                            <span>{t.label}</span>
                            {theme === t.id && (
                                <span className="ml-auto text-[10px] text-muted" aria-hidden="true">✓</span>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}