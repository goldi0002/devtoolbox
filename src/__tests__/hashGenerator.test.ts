import { describe, expect, it } from 'vitest'
import {
  computeTextHashes,
  findMatchingAlgorithm,
  formatDigest,
  formatFileSize,
  normalizeChecksum,
} from '../utils/hashGenerator'

describe('hashGenerator', () => {
  it('computes known SHA-256 and SHA-1 digests for "hello world"', async () => {
    const results = await computeTextHashes('hello world')
    const sha256 = results.find(r => r.algorithm === 'SHA-256')!
    const sha1 = results.find(r => r.algorithm === 'SHA-1')!
    expect(formatDigest(sha256.bytes, 'hex')).toBe(
      'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9',
    )
    expect(formatDigest(sha1.bytes, 'hex')).toBe('2aae6c35c94fcfb415dbe95f408b9ce91ee846ed')
    expect(formatDigest(sha256.bytes, 'HEX')).toBe(
      'B94D27B9934D3E08A52E52D7DA7DABFAC484EFE37A5380EE9088F7ACE2EFCDE9',
    )
    expect(formatDigest(sha256.bytes, 'base64')).toBe(
      'uU0nuZNNPgilLlLX2n2r+sSE7+N6U4DukIj3rOLvzek=',
    )
  })

  it('normalizes prefixes, spaces, and matches checksums case-insensitively', async () => {
    const results = await computeTextHashes('hello world')
    expect(normalizeChecksum('sha256: B94D 27B9')).toBe('B94D27B9')
    expect(
      findMatchingAlgorithm(
        results,
        'sha256:B94D27B9934D3E08A52E52D7DA7DABFAC484EFE37A5380EE9088F7ACE2EFCDE9',
      ),
    ).toBe('SHA-256')
    expect(findMatchingAlgorithm(results, 'uU0nuZNNPgilLlLX2n2r+sSE7+N6U4DukIj3rOLvzek=')).toBe(
      'SHA-256',
    )
    expect(findMatchingAlgorithm(results, 'deadbeef')).toBeNull()
  })

  it('formats file sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(2048)).toBe('2.00 KB')
    expect(formatFileSize(15 * 1024 * 1024)).toBe('15.0 MB')
  })
})
