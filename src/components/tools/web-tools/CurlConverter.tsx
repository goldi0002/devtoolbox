import { useState, useMemo } from 'react'
import ToolLayout from '../../ToolLayout'
import CodeInput from '../../CodeInput'
import OutputPanel from '../../ui/OutputPanel'
import QuickAnswerCard from '../../ui/QuickAnswerCard'
import CopyButton from '../../CopyButton'
import { parseCurl, generateCode, MISSING_URL_MESSAGE, type TargetLanguage } from '../../../utils/curlConverter'

const SAMPLE_CURLS = [
  {
    name: 'GET with Headers',
    curl: `curl -X GET "https://api.github.com/users/octocat" -H "User-Agent: ToolBox4Devs" -H "Accept: application/vnd.github.v3+json"`,
  },
  {
    name: 'POST JSON Payload',
    curl: `curl -X POST "https://api.example.com/v1/users" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer secret_token_123" \\
  -d '{"name": "Alice Developer", "role": "Engineer", "active": true}'`,
  },
  {
    name: 'Basic Auth Request',
    curl: `curl -u "admin:secretPass123" "https://api.example.com/v1/admin/stats" -H "X-Client: WebApp"`,
  },
]

export default function CurlConverter() {
  const [curlInput, setCurlInput] = useState<string>(SAMPLE_CURLS[1].curl)
  const [targetLang, setTargetLang] = useState<TargetLanguage>('js-fetch')

  const parsed = useMemo(() => {
    try {
      return parseCurl(curlInput)
    } catch {
      return null
    }
  }, [curlInput])

  const generatedCode = useMemo(() => {
    if (!parsed) return '// Failed to parse cURL command'
    if (!parsed.url) return `// ${MISSING_URL_MESSAGE}`
    return generateCode(parsed, targetLang)
  }, [parsed, targetLang])

  return (
    <ToolLayout
      title="cURL to Code Converter"
      description="Convert cURL command line requests into clean JavaScript, Python, Go, Rust, Node.js Axios, or PHP code snippets instantly."
      tag="web"
    >
      <div className="space-y-6">
        {/* Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-subtle">Load sample cURL:</span>
          {SAMPLE_CURLS.map(sample => (
            <button
              key={sample.name}
              type="button"
              onClick={() => setCurlInput(sample.curl)}
              className="px-2.5 py-1 text-xs font-mono rounded bg-surface hover:bg-surface/80 border border-border text-dim hover:text-bright transition-colors"
            >
              {sample.name}
            </button>
          ))}
        </div>

        {/* Input */}
        <div>
          <CodeInput
            value={curlInput}
            onChange={setCurlInput}
            placeholder="Paste your curl command here (e.g. curl -X POST https://api.com -H 'Content-Type: application/json' -d '{...}')"
            language="shell"
            label="cURL Command Input"
            rows={5}
          />
        </div>

        {/* Target Language Selection Tabs */}
        <div>
          <p id="curl-target-label" className="block text-xs text-subtle mb-2">Target Code Language:</p>
          <div role="group" aria-labelledby="curl-target-label" className="flex flex-wrap items-center gap-1.5 p-1.5 bg-surface border border-border rounded-xl">
            {[
              { id: 'js-fetch', label: 'JavaScript (Fetch)' },
              { id: 'node-axios', label: 'Node.js (Axios)' },
              { id: 'python', label: 'Python (Requests)' },
              { id: 'go', label: 'Go (net/http)' },
              { id: 'rust', label: 'Rust (reqwest)' },
              { id: 'php', label: 'PHP (cURL)' },
            ].map(lang => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setTargetLang(lang.id as TargetLanguage)}
                aria-pressed={targetLang === lang.id}
                className={`px-3 py-1.5 text-xs font-mono rounded-lg transition-all ${
                  targetLang === lang.id
                    ? 'bg-accent text-accent-fg font-semibold shadow-xs'
                    : 'text-dim hover:text-bright hover:bg-muted/40'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {parsed && !parsed.url && curlInput.trim() && (
          <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-bright">
            {MISSING_URL_MESSAGE}
          </p>
        )}

        {/* Output */}
        <div className="relative">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono text-subtle">Generated Code Output</span>
            <CopyButton text={generatedCode} />
          </div>
          <OutputPanel
            value={generatedCode}
            language={
              targetLang === 'python'
                ? 'python'
                : targetLang === 'go'
                ? 'go'
                : targetLang === 'rust'
                ? 'rust'
                : targetLang === 'php'
                ? 'php'
                : 'javascript'
            }
          />
        </div>

        {/* Quick Insights Card */}
        {parsed && (
          <QuickAnswerCard
            title="Parsed cURL Details"
            items={[
              { label: 'HTTP Method', value: parsed.method },
              { label: 'Target URL', value: parsed.url || 'Missing' },
              { label: 'Headers Count', value: Object.keys(parsed.headers).length.toString() },
              { label: 'Has Body', value: parsed.body ? 'Yes' : 'No' },
              { label: 'Basic Auth', value: parsed.auth ? `User: ${parsed.auth.username}` : 'None' },
            ]}
          />
        )}
      </div>
    </ToolLayout>
  )
}
