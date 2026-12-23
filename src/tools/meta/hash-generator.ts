import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const HASH_GENERATOR_META: ToolMeta = {
  slug: 'hash-generator',
  name: 'Multi-Hash & Checksum Generator',
  description: 'Generate SHA-1, SHA-256, SHA-384, and SHA-512 hashes simultaneously for text or local files, with built-in checksum verification.',
  category: 'crypto-tools',
  tag: 'crypto',
  icon: 'Fingerprint',
  keywords: [
    'hash generator',
    'multi hash generator',
    'sha512 hash generator',
    'sha384 hash generator',
    'sha1 hash generator',
    'file checksum verifier',
    'web crypto hash',
    'verify sha256 checksum',
  ],
  toolComponent: lazy(() => import('../../components/tools/crypto-tools/HashGenerator')),
  about: {
    summary:
      'Multi-Hash & Checksum Generator computes SHA-1, SHA-256, SHA-384, and SHA-512 digests in parallel using your browser\'s native Web Crypto API. Switch between UTF-8 text and local files, toggle output encoding between lowercase hex, uppercase HEX, and Base64, and paste any expected checksum to verify which algorithm matches—all without uploading a single byte.',
    useCases: [
      'Verifying downloaded software installers and release archives against published checksums',
      'Comparing SHA-1, SHA-256, SHA-384, and SHA-512 outputs for API testing',
      'Generating Base64-encoded digests for Subresource Integrity or HTTP headers',
      'Checking text payload integrity across environments without leaving your browser',
    ],
    features: [
      'Simultaneous SHA-1, SHA-256, SHA-384, and SHA-512 computation via crypto.subtle.digest',
      'Supports both live UTF-8 text input and local file dropzone',
      'Output format toggle: lowercase hex, uppercase HEX, or Base64',
      'Built-in checksum verification matcher that strips common prefixes like sha256: and 0x',
      'Copy individual digests or export all four algorithms in one click',
    ],
    tip: 'Paste a checksum with or without a prefix such as "sha256:" or "0x"—the verifier normalizes whitespace, casing, and prefixes automatically.',
  },
  addedAt: '2026-12-23',
  complexity: 'simple',
  featured: true,
  isNew: true,
  status: 'stable',
  seo: {
    title: 'Hash Generator: Free Online SHA-1, SHA-256 & SHA-512 Tool | ToolBox4Devs',
    description: 'Generate SHA-1, SHA-256, SHA-384, and SHA-512 hashes for text or local files simultaneously. Verify checksums safely with native Web Crypto in browser.',
    extraKeywords: ['sha512 online', 'file checksum calculator', 'compare checksum browser'],
  },
  guide: {
    steps: [
      { name: 'Choose text or file mode', text: 'Enter UTF-8 text directly or switch to Local file to drop any file from your device.' },
      { name: 'Select digest format', text: 'Toggle between lowercase hex, uppercase HEX, or Base64 output depending on what your system expects.' },
      { name: 'Optionally verify a checksum', text: 'Paste a known digest to highlight which algorithm matches, or copy any individual hash or all four at once.' },
    ],
    faqs: [
      {
        question: 'Are files uploaded when I generate a checksum?',
        answer: 'No. Files are read with File.arrayBuffer() and hashed locally via the browser Web Crypto API. Nothing leaves your device.',
      },
      {
        question: 'Why is MD5 not included?',
        answer: 'The browser Web Crypto API intentionally omits MD5 because it is cryptographically broken for collision resistance. SHA-256, SHA-384, and SHA-512 are safe defaults for integrity checks.',
      },
      {
        question: 'Can I verify a checksum with uppercase letters or a sha256: prefix?',
        answer: 'Yes. The verifier normalizes whitespace, case for hex digests, and common prefixes like sha256: or 0x before matching.',
      },
    ],
    example: {
      title: 'SHA-256 digest of the UTF-8 string "hello world".',
      input: 'hello world',
      output: 'b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9',
      inputLabel: 'Text input',
      outputLabel: 'SHA-256 (lowercase hex)',
    },
  },
}
