import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const HASH_COMPARATOR_META: ToolMeta = {
  slug: 'hash-comparator',
  name: 'Hash Comparator',
  description: 'Compare two hashes or checksums after normalizing case, whitespace and sha256:/0x prefixes, with a character-level diff.',
  category: 'encode-tools',
  tag: 'encode',
  keywords: ['hash comparator', 'checksum compare', 'md5 compare', 'sha compare', 'digest comparison'],
  toolComponent: lazy(() => import('../../components/tools/encode-tools/HashComparator')),
  about: {
    summary: 'Hash Comparator is a lightweight utility for verifying whether two pasted digests represent the same value once case differences, stray whitespace and common prefixes are removed, and for showing exactly where they differ when they do not. It is handy when comparing CLI output, logs, copied checksums, or deployment artifacts.',
    useCases: [
      'Checking whether two copied hashes are actually identical',
      'Comparing checksum output from different tools or environments',
      'Removing formatting noise before verifying artifact integrity',
    ],
    features: [
      'Optional toggles for ignoring case, whitespace, sha256:/0x prefixes, colons and a trailing filename',
      'Treats a hex digest and its Base64 form as equal',
      'Highlights differing characters and flags length mismatches',
      'Guesses the likely algorithm (MD5, SHA-1, SHA-256, SHA-384, SHA-512) from length',
    ],
    tip: 'If your hashes differ only in uppercase vs lowercase hex digits, this tool will still mark them as equal.',
  },
  guide: {
    "steps": [
      {
        "name": "Paste the first hash",
        "text": "Paste the first digest or checksum into Hash A."
      },
      {
        "name": "Paste the second hash",
        "text": "Paste the value to check into Hash B."
      },
      {
        "name": "Read the comparison",
        "text": "The result card says Match or No match, and why. If they differ, a highlighted diff shows the first differing character."
      },
      {
        "name": "Check the normalized values",
        "text": "Normalised values shows exactly what was compared, with copy buttons. Use the toggles to change what is ignored."
      }
    ],
    "faqs": [
      {
        "question": "What does normalization change?",
        "answer": "By default hex letters are lowercased, whitespace is removed, and prefixes such as sha256: or 0x, colons between bytes and a trailing filename are stripped. Each of these can be switched off. Base64 case is never changed. The remaining characters must be identical."
      },
      {
        "question": "Does the tool compute hashes?",
        "answer": "No. It compares two values you paste. To check a file, compute its hash with a tool such as sha256sum first."
      },
      {
        "question": "Does a match prove a file is intact?",
        "answer": "It only shows that the two strings match. The tool cannot tell where either value came from, so compare against a checksum from a source you trust."
      },
      {
        "question": "Can I compare hashes from different algorithms?",
        "answer": "The comparison runs, but the values will not match. Each algorithm produces a different length and value, so compare hashes made with the same algorithm. The tool notes when the lengths suggest different algorithms."
      }
    ],
    "example": {
      "title": "Two digests that differ only in case and spacing.",
      "input": "Hash A: ABCD 1234\nHash B: abcd1234",
      "output": "Match: both values are identical after normalisation.",
      "inputLabel": "Hashes",
      "outputLabel": "Result"
    }
  },
  addedAt: '2026-03-20',
  complexity: 'simple',
  featured: false,
  isNew: true,
  status: 'stable',
  seo: {
    title: 'Hash Comparator: Free Online Checksum & Hash Compare Tool | ToolBox4Devs',
    description: 'Compare two hashes or checksums to verify a download. Ignores case, spaces and prefixes, matches hex with Base64, and guesses MD5, SHA-1 or SHA-256 by length.',
  },
}
