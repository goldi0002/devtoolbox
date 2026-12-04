import { Fragment } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { breadcrumbFor } from './navConfig'

/** Where the current page sits in the site. Below sm only the last crumb is shown. */
export default function Breadcrumb() {
  const crumbs = breadcrumbFor(useLocation().pathname)
  if (crumbs.length === 0) return null
  const last = crumbs.length - 1

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 shrink-[10]">
      <ol className="flex min-w-0 items-center gap-1 text-[13px]">
        {crumbs.map((crumb, i) => (
          <Fragment key={`${crumb.label}-${i}`}>
            {i > 0 && (
              <li aria-hidden="true" className="crumb-ancestor hidden shrink-0 text-muted sm:block">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
            )}
            <li className={i === last ? 'min-w-0' : 'crumb-ancestor hidden shrink-0 sm:block'}>
              {i === last || !crumb.to ? (
                <span
                  aria-current={i === last ? 'page' : undefined}
                  className={`block truncate ${i === last ? 'text-[15px] font-semibold text-bright' : 'text-dim'}`}
                >
                  {crumb.label}
                </span>
              ) : (
                <Link to={crumb.to} className="rounded px-0.5 py-1 text-dim transition-colors hover:text-bright">
                  {crumb.label}
                </Link>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
