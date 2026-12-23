import { describe, expect, it } from 'vitest'
import {
  clampSecretCount,
  generateEnvSecrets,
  generateSecret,
  generateSecrets,
  secretEntropyBits,
} from '../utils/secretGenerator'

describe('secretGenerator', () => {
  it('generates secrets matching expected lengths and formats', () => {
    const hex = generateSecret({ format: 'hex', byteLength: 32 })
    expect(hex).toMatch(/^[0-9a-f]{64}$/)

    const b64url = generateSecret({ format: 'base64url', byteLength: 32 })
    expect(b64url).toMatch(/^[A-Za-z0-9_-]{43}$/)

    const apiKey = generateSecret({ format: 'api-key', byteLength: 24, prefix: 'sk_test_' })
    expect(apiKey.startsWith('sk_test_')).toBe(true)
    expect(apiKey.length).toBe('sk_test_'.length + 32)

    const alnum = generateSecret({ format: 'alphanumeric', byteLength: 40 })
    expect(alnum).toMatch(/^[A-Za-z0-9]{40}$/)
  })

  it('computes accurate entropy bits and clamps batch counts', () => {
    expect(secretEntropyBits({ format: 'hex', byteLength: 32 })).toBe(256)
    expect(secretEntropyBits({ format: 'base64url', byteLength: 64 })).toBe(512)
    expect(clampSecretCount(999)).toBe(50)
    expect(clampSecretCount(0)).toBe(1)
    expect(generateSecrets({ format: 'hex', byteLength: 16 }, 3)).toHaveLength(3)
  })

  it('formats .env secret blocks cleanly', () => {
    const block = generateEnvSecrets('jwt_secret\nsession secret', 32, 'base64url')
    const lines = block.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/^JWT_SECRET=[A-Za-z0-9_-]{43}$/)
    expect(lines[1]).toMatch(/^SESSION_SECRET=[A-Za-z0-9_-]{43}$/)
  })
})
