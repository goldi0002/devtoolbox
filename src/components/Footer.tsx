import { Link } from 'react-router-dom'
import { navTools as tools } from '../tools/navIndex'
import { categoryLabels } from '../tools/categories'

const productLinks = [
  { label: 'All tools', path: '/tools' },
  { label: 'Pipeline Studio', path: '/pipeline-studio' },
  { label: 'Recipes', path: '/recipes' },
  { label: 'Guides', path: '/blog' },
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'About', path: '/about' },
  { label: 'Privacy', path: '/privacy' },
  { label: 'GitHub Repo', path: 'https://github.com/goldi0002/devtoolbox', external: true },
  { label: 'Ovi URL shortener', path: 'https://getovi.link/', external: true },
]

const popularTools = [
  { name: 'JSON Formatter', slug: 'json-formatter' },
  { name: 'JWT Decoder', slug: 'jwt' },
  { name: 'Base64 Encoder', slug: 'base64' },
  { name: 'UUID Generator', slug: 'uuid' },
  { name: 'CIDR Calculator', slug: 'cidr-calculator' },
  { name: 'Bcrypt Generator', slug: 'bcrypt-generator' },
  { name: 'SQL Formatter', slug: 'sql-formatter' },
  { name: 'Regex Tester', slug: 'regex' },
  { name: 'SHA-256 Hash', slug: 'sha256' },
  { name: 'Cron Parser', slug: 'cron-parser' },
  { name: 'SemVer Calculator', slug: 'semver-calculator' },
  { name: 'URL Encoder', slug: 'url-encoder' },
]

const topCategories = Object.entries(
  tools.reduce<Record<string, number>>((acc, tool) => {
    acc[tool.category] = (acc[tool.category] ?? 0) + 1
    return acc
  }, {})
)
  .sort((a, b) => b[1] - a[1])

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto grid max-w-6xl 2xl:max-w-[1600px] min-[2200px]:max-w-[2000px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_1.5fr_1fr]">
        <div>
          <p className="mb-2 text-sm font-semibold tracking-tight text-bright">ToolBox4Devs</p>
          <p className="max-w-xs text-[13px] leading-relaxed text-dim">
            {tools.length} developer utilities that run entirely in your browser. No accounts, no ads,
            and your data never leaves your machine.
          </p>
        </div>

        <nav aria-label="Popular Tools">
          <p className="eyebrow mb-3">Popular tools</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 coarse:gap-y-0">
            {popularTools.map(tool => (
              <li key={tool.slug}>
                <Link to={`/${tool.slug}`} className="inline-flex items-center text-[13px] text-dim transition-colors hover:text-accent coarse:min-h-11">
                  {tool.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Categories">
          <p className="eyebrow mb-3">Categories</p>
          <ul className="space-y-2 coarse:space-y-0">
            {topCategories.map(([category, count]) => (
              <li key={category}>
                <Link
                  to={`/tools/${category}`}
                  className="flex items-center justify-between text-[13px] text-dim transition-colors hover:text-accent coarse:min-h-11"
                >
                  <span>{categoryLabels[category as keyof typeof categoryLabels] ?? category}</span>
                  <span className="text-xs tabular-nums text-subtle">{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl 2xl:max-w-[1600px] min-[2200px]:max-w-[2000px] flex-col items-start justify-between gap-3 px-4 py-4 text-xs text-subtle sm:flex-row sm:items-center sm:px-6">
          <p>Free, private developer utilities running 100% in your browser.</p>
          <nav aria-label="Product" className="flex flex-wrap items-center gap-x-4">
            {productLinks.map(link =>
              link.external ? (
                <a
                  key={link.path}
                  href={link.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center transition-colors hover:text-accent coarse:min-h-11 coarse:min-w-11"
                >
                  {link.label} ↗
                </a>
              ) : (
                <Link key={link.path} to={link.path} className="inline-flex items-center justify-center transition-colors hover:text-accent coarse:min-h-11 coarse:min-w-11">
                  {link.label}
                </Link>
              ),
            )}
          </nav>
        </div>
      </div>
    </footer>
  )
}
