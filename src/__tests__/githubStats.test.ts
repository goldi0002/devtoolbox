import { describe, expect, it } from 'vitest'
import { githubErrorMessage, parseContributors, parseRepoMetrics } from '../utils/githubStats'

describe('githubStats', () => {
  it('parses repo metrics defensively', () => {
    expect(parseRepoMetrics({ stargazers_count: 3, forks_count: 'x' })).toEqual({
      stargazers_count: 3,
      forks_count: 0,
      open_issues_count: 0,
    })
    expect(parseRepoMetrics(null)).toBeNull()
    expect(parseRepoMetrics('nope')).toBeNull()
  })

  it('parses contributors, skipping invalid entries and limiting', () => {
    const good = (i: number) => ({ id: i, login: `u${i}`, avatar_url: 'a', html_url: 'h', contributions: i })
    const res = parseContributors([good(1), null, { id: 2 }, good(3), good(4)], 2)
    expect(res.map(c => c.login)).toEqual(['u1', 'u3'])
    expect(parseContributors({})).toEqual([])
  })

  it('maps error statuses', () => {
    expect(githubErrorMessage(403, 'x')).toMatch(/rate limit/)
    expect(githubErrorMessage(500, 'repository data')).toBe('Failed to fetch repository data (500)')
  })
})
