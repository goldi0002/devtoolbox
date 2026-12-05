import type { BlogPost } from './blog'

/**
 * Title and meta description for every static (non-tool) page, kept in one
 * place so `seoLengths.test.ts` can check them against search-result limits:
 * full title at most 70 characters, description 120-160 characters.
 */
export interface PageSeo {
  title: string
  description: string
}

export const SEO_SITE_SUFFIX = ' — ToolBox4Devs'

export function homeSeo(toolCount: number): PageSeo {
  return {
    title: 'ToolBox4Devs — Free Online Developer Tools & Client-Side Utilities',
    // Keep "Access N+ fast" in sync with index.html (COUNT_PATTERNS in src/tools/catalog-files.ts).
    description: `Access ${toolCount}+ fast, private developer tools that run 100% in your browser: JSON formatter, JWT decoder, Base64, UUID and regex tester. Zero tracking.`,
  }
}

export function toolsIndexSeo(toolCount: number): PageSeo {
  return {
    title: 'Developer Tools Directory',
    description: `Explore ${toolCount}+ free, browser-based developer utilities: JSON formatters, JWT decoders, UUID generators, crypto and text tools. No server calls.`,
  }
}

export const CATEGORY_SEO: Record<string, PageSeo> = {
  'json-tools': {
    title: 'JSON Tools — Free Online JSON Formatters, Validators & Converters',
    description: 'Free online JSON formatters, validators, schema generators, and minifiers. Beautify raw JSON and fix syntax errors with 100% in-browser privacy.',
  },
  'encode-tools': {
    title: 'Encoder & Decoder Tools — Base64, URL & HTML Entities',
    description: 'Instant encoder and decoder utilities including Base64, URL encoding, HTML entities, and string escapers. Fast, private, and zero latency.',
  },
  'text-tools': {
    title: 'Text Tools & Utilities — Text Diff, Case Converter, Regex & Sorter',
    description: 'Developer text utilities for side-by-side diffing, regex testing, case conversion, line sorting, and markdown editing, all running in your browser.',
  },
  'generate-tools': {
    title: 'Online Generators — UUID v4, Passwords, Dockerfiles & Placeholders',
    description: 'Generate random UUID v4s, secure cryptographic passwords, Dockerfiles, SVG placeholders, and mock text directly in your browser.',
  },
  'auth-tools': {
    title: 'Authentication Tools — JWT Decoders & Basic Auth Generators',
    description: 'Decode JSON Web Tokens (JWT), inspect claims, check token expiration, and generate HTTP Basic Auth authorization headers securely.',
  },
  'web-tools': {
    title: 'Web Development Tools — HTTP Status, WCAG Contrast & Formatters',
    description: 'Essential web developer utilities: WCAG color contrast checker, HTTP status lookup, cURL command converter, and HTML/XML formatters.',
  },
  'data-tools': {
    title: 'Data & Conversion Tools — CIDR, SemVer, SQL, CSV & Time',
    description: 'Data manipulation tools: CIDR subnet calculator, SemVer tester, JSON to SQL schema generator, CSV converters, and time zone helpers in your browser.',
  },
  'crypto-tools': {
    title: 'Cryptography & Security Tools — SHA-256, Bcrypt, HMAC & RSA',
    description: 'Cryptographic hashing tools: SHA-256 hash calculator, Bcrypt generator, HMAC generator, and RSA keypair generator running in browser Web Crypto.',
  },
  'analyze-tools': {
    title: 'Code & Text Analysis Tools — .env Auditor, Word Counter & Local AI',
    description: 'In-browser text and code analysis tools including a .env auditor, word counter, character statistics, and a private local text analyzer.',
  },
}

/** Fallback for a category without an entry in CATEGORY_SEO. */
export function categorySeo(category: string, label: string): PageSeo {
  return (
    CATEGORY_SEO[category] ?? {
      title: `${label} Tools`,
      description: `Explore free, client-side ${label} utilities for developers. Every tool runs entirely in your browser memory, with zero tracking and no uploads.`,
    }
  )
}

export const BLOG_INDEX_SEO: PageSeo = {
  title: 'Developer Blog & Engineering Guides — ToolBox4Devs',
  description: 'Practical guides on JWT debugging, regex log parsing, CSV and JSON conversion, cron schedules, large file streaming, and private client-side tooling.',
}

export const RECIPES_INDEX_SEO: PageSeo = {
  title: 'Developer Workflow Recipes & Pipelines — ToolBox4Devs',
  description: 'Curated multi-tool recipes to debug webhooks, inspect JWT auth tokens, clean server logs, and unpack base64 JSON client-side in browser memory.',
}

export function aboutSeo(toolCount: number): PageSeo {
  return {
    title: 'About ToolBox4Devs — Fast, Private Developer Utilities',
    description: `ToolBox4Devs is an open, privacy-first, ad-free suite of ${toolCount}+ developer utilities that run 100% inside your browser. No accounts, no tracking.`,
  }
}

export function privacySeo(toolCount: number): PageSeo {
  return {
    title: 'Privacy Policy — 100% Client-Side Privacy Guarantee',
    description: `ToolBox4Devs collects zero user data: no tracking, no backend calls, no telemetry, no cookies. All ${toolCount}+ utilities run 100% in your browser.`,
  }
}

/** A post can set a shorter `seoTitle` / `seoDescription` than its visible headline and excerpt. */
export function blogPostSeo(post: BlogPost): PageSeo {
  return {
    title: `${post.seoTitle ?? post.title}${SEO_SITE_SUFFIX}`,
    description: post.seoDescription ?? post.excerpt,
  }
}
