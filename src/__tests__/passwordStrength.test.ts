import { describe, expect, it } from 'vitest'
import { analyzePassword, COMMON_PASSWORD_SCORE_CAP } from '../utils/passwordStrength'

const COMMON_MSG = 'Contains a commonly used password pattern'

describe('analyzePassword', () => {
  it.each(['password', '123456', 'qwerty', 'Password1!'])('caps common password %s', pw => {
    const r = analyzePassword(pw)
    expect(r.feedback).toContain(COMMON_MSG)
    expect(['very-weak', 'weak']).toContain(r.level)
    expect(r.score).toBeLessThanOrEqual(COMMON_PASSWORD_SCORE_CAP)
  })

  it('rates a long random passphrase as strong', () => {
    const r = analyzePassword('Correct-Horse-Battery-42!')
    expect(r.feedback).not.toContain(COMMON_MSG)
    expect(['strong', 'very-strong']).toContain(r.level)
  })

  it('scores empty input as 0', () => {
    expect(analyzePassword('').score).toBe(0)
  })
})
