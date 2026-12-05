import type { ToolCategory } from './tool-meta'

/**
 * Display labels for tool categories. Kept apart from the registry so the app
 * shell can use them without pulling every tool's full metadata into the
 * main bundle.
 */
export const categoryLabels: Record<ToolCategory, string> = {
  'json-tools': 'JSON',
  'encode-tools': 'Encode / Decode',
  'text-tools': 'Text',
  'generate-tools': 'Generators',
  'auth-tools': 'Authentication',
  'web-tools': 'Web',
  'data-tools': 'Data',
  'crypto-tools': 'Crypto',
  'analyze-tools': 'Analyze',
}
