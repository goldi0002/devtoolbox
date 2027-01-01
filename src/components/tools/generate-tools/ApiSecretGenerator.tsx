import { useEffect, useMemo, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import ToolLayout from '../../ToolLayout'
import CopyButton from '../../CopyButton'
import {
  MAX_SECRET_COUNT,
  SECRET_BYTE_OPTIONS,
  clampSecretCount,
  generateEnvSecrets,
  generateSecrets,
  secretEntropyBits,
  type SecretFormat,
} from '../../../utils/secretGenerator'

type OutputMode = 'list' | 'env'

const FORMAT_LABELS: { id: SecretFormat; label: string; hint: string }[] = [
  { id: 'base64url', label: 'Base64URL', hint: 'JWT / OAuth / URL-safe' },
  { id: 'base64', label: 'Base64', hint: 'Standard RFC 4648' },
  { id: 'hex', label: 'Hex', hint: 'Database / session keys' },
  { id: 'alphanumeric', label: 'Alphanumeric', hint: 'A–Z, a–z, 0–9' },
  { id: 'api-key', label: 'Prefixed API key', hint: 'e.g. sk_live_...' },
]

export default function ApiSecretGenerator() {
  const [mode, setMode] = useState<OutputMode>('list')
  const [format, setFormat] = useState<SecretFormat>('base64url')
  const [byteLength, setByteLength] = useState<number>(32)
  const [count, setCount] = useState<number>(5)
  const [prefix, setPrefix] = useState<string>('sk_live_')
  const [envKeys, setEnvKeys] = useState<string>('JWT_SECRET\nSESSION_SECRET\nENCRYPTION_KEY\nAPI_KEY')
  const [seedTick, setSeedTick] = useState<number>(0)
  // Secrets are random, so they are generated only in the browser: pre-rendered HTML
  // would ship one fixed set to everyone and never match the first client render.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const envFormat: Exclude<SecretFormat, 'api-key'> = format === 'api-key' ? 'base64url' : format

  const entropy = useMemo(
    () => secretEntropyBits({ format: mode === 'env' ? envFormat : format, byteLength, prefix }),
    [mode, envFormat, format, byteLength, prefix],
  )

  const generatedList = useMemo(() => {
    void seedTick
    if (!mounted || mode !== 'list') return []
    return generateSecrets({ format, byteLength, prefix }, count)
  }, [mounted, mode, format, byteLength, prefix, count, seedTick])

  const envOutput = useMemo(() => {
    void seedTick
    if (!mounted || mode !== 'env') return ''
    return generateEnvSecrets(envKeys, byteLength, envFormat)
  }, [mounted, mode, envKeys, byteLength, envFormat, seedTick])

  const copyAllText = mode === 'env' ? envOutput : generatedList.join('\n')

  const handleDownloadEnv = () => {
    const content = mode === 'env' ? envOutput : generatedList.join('\n')
    const blob = new Blob([content + '\n'], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = mode === 'env' ? '.env.secrets' : 'secrets.txt'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  return (
    <ToolLayout
      title="Secret & API Key Generator"
      description="Generate cryptographically strong JWT secrets, session keys, prefixed API keys, and .env blocks locally using crypto.getRandomValues."
      tag="security"
    >
      <div className="space-y-5">
        {/* Mode switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex gap-0.5 rounded-lg bg-border/50 p-0.5" role="tablist" aria-label="Generator mode">
            {([
              ['list', 'Key list'],
              ['env', '.env block'],
            ] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  mode === m ? 'bg-surface text-bright shadow-soft' : 'text-dim hover:text-bright'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-subtle tabular-nums">
            {entropy} bits of entropy per {format === 'alphanumeric' ? 'string' : 'key'}
          </span>
        </div>

        {/* Options */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="secret-format" className="mb-1.5 block text-xs text-dim">Format</label>
            <select
              id="secret-format"
              value={mode === 'env' ? envFormat : format}
              onChange={e => setFormat(e.target.value as SecretFormat)}
              className="input-base font-sans"
            >
              {FORMAT_LABELS.filter(f => (mode === 'env' ? f.id !== 'api-key' : true)).map(f => (
                <option key={f.id} value={f.id}>
                  {f.label} — {f.hint}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="secret-size" className="mb-1.5 block text-xs text-dim">
              {format === 'alphanumeric' ? 'Length (characters)' : 'Entropy size (bytes)'}
            </label>
            <select
              id="secret-size"
              value={byteLength}
              onChange={e => setByteLength(Number(e.target.value))}
              className="input-base tabular-nums"
            >
              {SECRET_BYTE_OPTIONS.map(size => (
                <option key={size} value={size}>
                  {size} {format === 'alphanumeric' ? 'chars' : `bytes (${size * 8}-bit)`}
                </option>
              ))}
            </select>
          </div>

          {mode === 'list' ? (
            <div>
              <label htmlFor="secret-count" className="mb-1.5 block text-xs text-dim">
                Count (1–{MAX_SECRET_COUNT})
              </label>
              <input
                id="secret-count"
                type="number"
                min={1}
                max={MAX_SECRET_COUNT}
                value={count}
                onChange={e => setCount(clampSecretCount(Number(e.target.value)))}
                className="input-base tabular-nums"
              />
            </div>
          ) : (
            <div className="flex items-end">
              <p className="text-xs text-subtle">
                Edit variable names below to generate a fresh .env snippet.
              </p>
            </div>
          )}
        </div>

        {mode === 'list' && format === 'api-key' && (
          <div className="max-w-xs">
            <label htmlFor="secret-prefix" className="mb-1.5 block text-xs text-dim">Key prefix</label>
            <input
              id="secret-prefix"
              type="text"
              value={prefix}
              onChange={e => setPrefix(e.target.value)}
              placeholder="sk_live_"
              spellCheck={false}
              className="input-base"
            />
          </div>
        )}

        {mode === 'env' && (
          <div>
            <label htmlFor="secret-env-keys" className="mb-1.5 block text-xs text-dim">
              Environment variable names (one per line or comma-separated)
            </label>
            <textarea
              id="secret-env-keys"
              rows={4}
              value={envKeys}
              onChange={e => setEnvKeys(e.target.value)}
              spellCheck={false}
              className="textarea-base resize-y"
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSeedTick(t => t + 1)}
            className="btn-primary text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Regenerate
          </button>
          <button
            type="button"
            onClick={handleDownloadEnv}
            className="btn-secondary text-xs"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {mode === 'env' ? 'Download .env.secrets' : 'Download .txt'}
          </button>
        </div>

        {/* Output */}
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-soft">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            <span className="text-xs font-semibold text-dim">
              {mode === 'env' ? 'Generated .env secrets' : `${generatedList.length} generated ${generatedList.length === 1 ? 'key' : 'keys'}`}
            </span>
            <CopyButton text={copyAllText} size="sm" label="Copy all" />
          </div>

          {mode === 'env' ? (
            <pre className="overflow-x-auto bg-bg p-4 font-mono text-xs leading-relaxed text-bright select-all">
              {envOutput}
            </pre>
          ) : (
            <ul className="max-h-96 divide-y divide-border overflow-y-auto" aria-label="Generated secrets">
              {generatedList.map((secret, idx) => (
                <li
                  key={`${idx}-${secret.slice(0, 8)}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <code className="min-w-0 flex-1 break-all font-mono text-xs text-bright select-all">
                    {secret}
                  </code>
                  <CopyButton text={secret} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
