import { Link } from 'react-router-dom'
import { ArrowRight, Home, Search } from 'lucide-react'
import { SEO } from '../hooks/useSEO'

export default function NotFound() {
  return (
    <main className="relative max-w-6xl mx-auto px-4 sm:px-6 py-24 text-center animate-fade-in">
      <SEO
        title="Page Not Found (404) — ToolBox4Devs"
        description="The requested developer utility page could not be found."
        noindex
      />
      {/* Ambient glow */}
      
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-border/60 text-dim text-xs font-medium mb-6">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        Page Not Found
      </div>

      <h1 className="font-display text-[clamp(4rem,10vw,6rem)] leading-none mb-6">
        <span className="text-accent">
          404
        </span>
      </h1>

      <p className="text-dim font-sans text-base mb-3">This page doesn't exist or has been moved.</p>
      <p className="text-subtle text-xs mb-8">Try one of these instead:</p>

      <div className="flex items-center justify-center gap-4">
        <Link to="/" className="btn-primary !text-xs !gap-1.5">
          <Home size={14} />
          Go Home
          <ArrowRight size={13} />
        </Link>
        <Link to="/tools" className="btn-ghost !text-xs !gap-1.5">
          <Search size={14} />
          Browse Tools
        </Link>
      </div>
    </main>
  )
}
