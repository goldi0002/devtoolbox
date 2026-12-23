import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const API_SECRET_GENERATOR_META: ToolMeta = {
  slug: 'api-secret-generator',
  name: 'Secret & API Key Generator',
  description: 'Generate CSPRNG JWT secrets, session tokens, prefixed API keys, and .env blocks locally with crypto.getRandomValues.',
  category: 'generate-tools',
  tag: 'security',
  icon: 'KeyRound',
  keywords: [
    'jwt secret generator',
    'api key generator',
    'random secret generator',
    'env secret generator',
    'session key generator',
    'base64url secret',
    'hex secret generator',
    'encryption key generator',
  ],
  toolComponent: lazy(() => import('../../components/tools/generate-tools/ApiSecretGenerator')),
  about: {
    summary:
      'Secret & API Key Generator creates cryptographically strong random secrets using the browser\'s Web Crypto CSPRNG (crypto.getRandomValues). Generate URL-safe Base64URL secrets for JWT signing, standard Base64 or hex tokens for sessions and encryption keys, unbiased alphanumeric strings, prefixed API keys (such as sk_live_), or full .env variable blocks ready to download.',
    useCases: [
      'Creating 256-bit or 512-bit JWT_SECRET and SESSION_SECRET values for backend services',
      'Bootstrapping fresh local .env files with multiple unique secret variables',
      'Generating prefixed API keys (for example sk_live_ or pk_test_) for test environments',
      'Producing high-entropy random hex or Base64 keys for HMAC and encryption configs',
    ],
    features: [
      'Uses crypto.getRandomValues with rejection sampling for unbiased alphanumeric output',
      'Five formats: Base64URL, Base64, Hex, Alphanumeric, and Prefixed API key',
      'Entropy presets from 16 bytes (128-bit) up to 64 bytes (512-bit)',
      'Batch list mode (1–50 keys) and .env block generator with editable variable names',
      'One-click copy per key, copy all, or download as .env.secrets / .txt',
    ],
    tip: 'For HS256 JWT signing keys use at least 32 bytes (256 bits) of entropy; for HS512 use 64 bytes (512 bits).',
  },
  addedAt: '2026-12-23',
  complexity: 'simple',
  featured: true,
  isNew: true,
  status: 'stable',
  seo: {
    title: 'Secret & API Key Generator: Free Online JWT & .env Keys | ToolBox4Devs',
    description: 'Generate secure JWT secrets, session tokens, prefixed API keys, and .env blocks using Web Crypto CSPRNG. Copy or download locally in your browser free.',
    extraKeywords: ['generate jwt secret online', 'random hex key generator', 'dotenv secret generator'],
  },
  guide: {
    steps: [
      { name: 'Pick list or .env block mode', text: 'Use Key list to generate up to 50 secrets at once, or .env block to populate named environment variables.' },
      { name: 'Select format and entropy size', text: 'Choose Base64URL, Base64, Hex, Alphanumeric, or Prefixed API key, and pick a byte length from 16 to 64.' },
      { name: 'Regenerate, copy, or download', text: 'Click Regenerate for fresh keys at any time, then copy individual values, copy the full list, or download a file.' },
    ],
    faqs: [
      {
        question: 'Are generated secrets truly random and safe for production?',
        answer: 'Yes. Every value comes from the browser Web Crypto API (crypto.getRandomValues), which is backed by the operating system CSPRNG. Values are generated locally and never transmitted or logged.',
      },
      {
        question: 'Which format should I pick for JWT_SECRET?',
        answer: 'Base64URL or Hex with 32 bytes (256 bits) or more works reliably in every environment file, shell, and cloud secret manager without escaping issues.',
      },
      {
        question: 'Does the alphanumeric mode have modulo bias?',
        answer: 'No. It uses rejection sampling so every character in the 62-character alphabet has an equal probability of being selected.',
      },
    ],
    example: {
      title: 'Generate a .env block with 32-byte Base64URL secrets.',
      input: 'Mode: .env block, Format: Base64URL, Size: 32 bytes (256-bit)',
      output: 'JWT_SECRET=<43-char URL-safe random secret>\nSESSION_SECRET=<43-char URL-safe random secret>',
      inputLabel: 'Settings',
      outputLabel: 'Output structure (values are newly randomized each run)',
    },
  },
}
