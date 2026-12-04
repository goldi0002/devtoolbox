export const GITHUB_REPO = 'goldi0002/devtoolbox'
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`
export const GITHUB_REPO_API_URL = `https://api.github.com/repos/${GITHUB_REPO}`
export const GITHUB_CONTRIBUTORS_API_URL = `${GITHUB_REPO_API_URL}/contributors?per_page=5`

export interface RepoMetrics {
  stargazers_count: number
  forks_count: number
  open_issues_count: number
}

export interface Contributor {
  id: number
  login: string
  avatar_url: string
  html_url: string
  contributions: number
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/** Validate/normalise the repo API response. Returns null if it is not an object. */
export function parseRepoMetrics(data: unknown): RepoMetrics | null {
  if (!data || typeof data !== 'object') return null
  const d = data as Record<string, unknown>
  return {
    stargazers_count: num(d.stargazers_count),
    forks_count: num(d.forks_count),
    open_issues_count: num(d.open_issues_count),
  }
}

/** Validate/normalise the contributors API response; keeps at most `limit` entries. */
export function parseContributors(data: unknown, limit = 5): Contributor[] {
  if (!Array.isArray(data)) return []
  const out: Contributor[] = []
  for (const item of data) {
    if (!item || typeof item !== 'object') continue
    const c = item as Record<string, unknown>
    if (typeof c.login !== 'string' || typeof c.html_url !== 'string') continue
    out.push({
      id: num(c.id),
      login: c.login,
      avatar_url: typeof c.avatar_url === 'string' ? c.avatar_url : '',
      html_url: c.html_url,
      contributions: num(c.contributions),
    })
    if (out.length >= limit) break
  }
  return out
}

/** Human-readable message for a failed GitHub API response status. */
export function githubErrorMessage(status: number, what: string): string {
  if (status === 403 || status === 429) return 'GitHub API rate limit exceeded. Please try again later.'
  return `Failed to fetch ${what} (${status})`
}
