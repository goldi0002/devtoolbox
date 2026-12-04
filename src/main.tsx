import { ViteReactSSG } from 'vite-react-ssg'
import { routes } from './routes'
import { readStorage, removeStorage, writeStorage } from './lib/storage'
import { reportError } from './utils/errors'
import { initCustomFonts } from './utils/fonts'
import '@fontsource/bebas-neue/latin-400.css'
import '@fontsource/dm-sans/latin-300.css'
import '@fontsource/dm-sans/latin-300-italic.css'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/jetbrains-mono/latin-300.css'
import '@fontsource/jetbrains-mono/latin-400.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import '@fontsource/jetbrains-mono/latin-600.css'
import './css/index.css'
import './css/global.css'

const PRELOAD_ERROR_RELOAD_KEY = 'vite-preload-error-reload'
const DEV_SW_CLEANUP_RELOAD_KEY = 'vite-dev-sw-cleanup-reload'

if (import.meta.env.DEV && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller)
  Promise.all([
    navigator.serviceWorker.getRegistrations().then((registrations) =>
      Promise.all(registrations.map((registration) => registration.unregister()))
    ),
    'caches' in window
      ? caches.keys().then((keys) =>
          Promise.all(keys.filter((key) => key.startsWith('tb4devs-')).map((key) => caches.delete(key)))
        )
      : Promise.resolve(),
  ])
    .then(([unregistered]) => {
      if (
        hadController &&
        Array.isArray(unregistered) &&
        unregistered.some(Boolean) &&
        readStorage('sessionStorage', DEV_SW_CLEANUP_RELOAD_KEY) !== '1' &&
        writeStorage('sessionStorage', DEV_SW_CLEANUP_RELOAD_KEY, '1')
      ) {
        window.location.reload()
      }
    })
    .catch(() => {})
}

export const createRoot = ViteReactSSG(
  { routes },
  ({ isClient }) => {
    if (!isClient || typeof window === 'undefined') return

    // Apply saved font configuration
    initCustomFonts()

    // Catch unhandled promise rejections (e.g. failed lazy chunk loads)
    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason
      const msg = reason instanceof Error ? reason.message : String(reason)
      // Chunk/network errors during lazy loading — reload once to recover
      if (/Failed to fetch|ChunkLoadError|Loading chunk|dynamic import/i.test(msg)) {
        event.preventDefault()
        reportError('Unhandled chunk load rejection', reason)
        if (readStorage('sessionStorage', PRELOAD_ERROR_RELOAD_KEY) === '1') return
        if (!writeStorage('sessionStorage', PRELOAD_ERROR_RELOAD_KEY, '1')) return
        window.location.reload()
      }
    })

    window.addEventListener('vite:preloadError', (event) => {
      event.preventDefault()
      reportError('Failed to preload a chunk', (event as Event & { payload?: unknown }).payload ?? event)

      // Reload once to pick up a new deployment; give up afterwards so a
      // persistently failing chunk cannot trap the page in a reload loop.
      if (readStorage('sessionStorage', PRELOAD_ERROR_RELOAD_KEY) === '1') return
      if (!writeStorage('sessionStorage', PRELOAD_ERROR_RELOAD_KEY, '1')) return

      window.location.reload()
    })

    removeStorage('sessionStorage', PRELOAD_ERROR_RELOAD_KEY)
  }
)
// PWA service worker registration and offline support initialized