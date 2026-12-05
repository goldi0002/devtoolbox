import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { SCAN_LEVEL_LABEL, type ScanReliability, type ScanSeverity } from '../../../utils/qrScanReliability'

const LEVEL_STYLE = {
  good: { Icon: CheckCircle2, box: 'bg-emerald-500/10 border-emerald-600/30', text: 'text-emerald-800 dark:text-emerald-300' },
  warn: { Icon: AlertTriangle, box: 'bg-amber-500/10 border-amber-600/30', text: 'text-amber-800 dark:text-amber-300' },
  poor: { Icon: XCircle, box: 'bg-rose-500/10 border-rose-600/30', text: 'text-rose-800 dark:text-rose-300' },
} as const

const SEVERITY_WORD: Record<ScanSeverity, string> = { info: 'Tip', warn: 'Warning', poor: 'Problem' }

/** Compact scan-reliability summary. Meaning is carried by icon and text, never by colour alone. */
export default function QrScanHint({ result }: { result: ScanReliability }) {
  const style = LEVEL_STYLE[result.level]
  const Icon = style.Icon
  return (
    <div
      data-testid="qr-scan-hint"
      data-level={result.level}
      role="status"
      aria-live="polite"
      className={`rounded-lg border px-3 py-2 text-xs ${style.box}`}
    >
      <div className={`flex items-center gap-1.5 font-semibold ${style.text}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{SCAN_LEVEL_LABEL[result.level]}</span>
        {result.contrast !== null && <span className="ml-auto font-mono font-normal">{result.contrast.toFixed(1)}:1</span>}
      </div>
      {result.issues.length > 0 && (
        <ul className="mt-1.5 space-y-1 text-[11px] leading-snug text-dim">
          {result.issues.map((issue) => (
            <li key={issue.id} className="flex items-start gap-1.5">
              {issue.severity === 'info' ? (
                <Info className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                <span className="font-semibold text-bright">{SEVERITY_WORD[issue.severity]}: </span>
                {issue.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
