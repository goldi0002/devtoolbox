import { useMemo, useState } from 'react'
import ToolLayout from '../../ToolLayout'
import OutputPanel from '../../ui/OutputPanel'
import StatCard from '../../ui/StatCard'
import TextInputField from '../../ui/TextInputField'
import TipsCard from '../../ui/TipsCard'
import { analyzePassword, type StrengthLevel, type StrengthResult } from '../../../utils/passwordStrength'
import { Shield, ShieldAlert, ShieldCheck, ShieldX, Eye, EyeOff } from 'lucide-react'

const STYLES: Record<StrengthLevel, { color: string; bg: string; border: string; label: string; icon: typeof Shield }> = {
  'very-weak': { color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/30', label: 'Very Weak', icon: ShieldX },
  'weak': { color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/30', label: 'Weak', icon: ShieldAlert },
  'fair': { color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30', label: 'Fair', icon: Shield },
  'strong': { color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', label: 'Strong', icon: ShieldCheck },
  'very-strong': { color: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-400/30', label: 'Very Strong', icon: ShieldCheck },
}

export default function PasswordStrengthAnalyzer() {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const result = useMemo(() => analyzePassword(password), [password])

  const styles = STYLES[result.level]
  const StrengthIcon = styles.icon
  const strengthPercent = password.length === 0 ? 0 : result.score

  return (
    <ToolLayout
      title="Password Strength Analyzer"
      description="Analyze password entropy, crack time, and get actionable improvement tips"
      tag="analyze"
    >
      <div className="space-y-5 animate-fade-in">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Left Panel: Input + Analysis */}
          <div className="space-y-4">
            {/* Password Input */}
            <div className="space-y-2">
              <div className="relative">
                <TextInputField
                  label="Enter Password"
                  value={password}
                  onChange={setPassword}
                  placeholder="Type a password to analyze..."
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  className="input-base w-full pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-[34px] text-dim hover:text-bright transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-subtle mr-1">
                  Try sample:
                </span>
                {[
                  { label: 'Weak', value: 'password123' },
                  { label: 'Medium', value: 'Winter2026!' },
                  { label: 'Strong', value: 'Correct-Horse-Battery-42!' },
                ].map(sample => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => setPassword(sample.value)}
                    className="chip py-0.5 px-2.5 text-[11px]"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Strength Meter */}
            {password.length > 0 && (
              <div className={`rounded-lg border p-4 ${styles.bg} ${styles.border} animate-fade-in`}>
                <div className="flex items-center gap-3 mb-3">
                  <StrengthIcon className={`w-5 h-5 ${styles.color}`} />
                  <span className={`text-sm font-semibold ${styles.color}`}>{styles.label}</span>
                  <span className="text-xs text-dim font-mono ml-auto">{result.score}/100</span>
                </div>
                {/* Progress Bar */}
                <div className="w-full h-2 rounded-full bg-border/50 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      result.level === 'very-weak' ? 'bg-red-500' :
                      result.level === 'weak' ? 'bg-orange-500' :
                      result.level === 'fair' ? 'bg-yellow-500' :
                      result.level === 'strong' ? 'bg-emerald-500' :
                      'bg-emerald-400'
                    }`}
                    style={{ width: `${strengthPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Character Set Breakdown */}
            {password.length > 0 && (
              <div className="card space-y-3 bg-surface/40 border border-border/80 animate-fade-in">
                <h3 className="text-xs font-semibold font-mono text-dim border-b border-border/40 pb-2">
                  Character Analysis
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <div className={`w-2 h-2 rounded-full ${result.hasLowercase ? 'bg-emerald-500' : 'bg-border'}`} />
                    <span className={result.hasLowercase ? 'text-bright' : 'text-dim'}>Lowercase (a-z)</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <div className={`w-2 h-2 rounded-full ${result.hasUppercase ? 'bg-emerald-500' : 'bg-border'}`} />
                    <span className={result.hasUppercase ? 'text-bright' : 'text-dim'}>Uppercase (A-Z)</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <div className={`w-2 h-2 rounded-full ${result.hasDigits ? 'bg-emerald-500' : 'bg-border'}`} />
                    <span className={result.hasDigits ? 'text-bright' : 'text-dim'}>Digits (0-9)</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <div className={`w-2 h-2 rounded-full ${result.hasSpecial ? 'bg-emerald-500' : 'bg-border'}`} />
                    <span className={result.hasSpecial ? 'text-bright' : 'text-dim'}>Special (!@#$...)</span>
                  </div>
                </div>
                <div className="text-[10px] font-mono text-subtle">
                  Character pool: {result.charSet} ({result.poolSize} possibilities)
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Stats + Feedback */}
          <div className="space-y-4">
            {/* Entropy & Crack Time Stats */}
            {password.length > 0 && (
              <div className="grid grid-cols-1 gap-3 animate-fade-in">
                <StatCard
                  label="Entropy"
                  value={`${result.entropy.toFixed(1)} bits`}
                  valueClassName="font-mono text-sm"
                />
                <StatCard
                  label="Online Attack (~100/s)"
                  value={result.crackTimeOnline}
                  valueClassName="font-mono text-sm"
                />
                <StatCard
                  label="Offline Attack (~100K/s)"
                  value={result.crackTimeOffline}
                  valueClassName="font-mono text-sm"
                />
                <StatCard
                  label="GPU Attack (~10B/s)"
                  value={result.crackTimeOfflineFast}
                  valueClassName="font-mono text-sm"
                />
              </div>
            )}

            {/* Feedback / Tips */}
            {password.length > 0 && result.feedback.length > 0 && (
              <div className="card space-y-3 bg-surface/40 border border-border/80 animate-fade-in">
                <h3 className="text-xs font-semibold font-mono text-dim border-b border-border/40 pb-2">
                  Improvement Suggestions
                </h3>
                <ul className="space-y-2">
                  {result.feedback.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs font-sans text-dim leading-relaxed">
                      <span className="text-yellow-500 mt-0.5 shrink-0">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Password Insights Output */}
            {password.length > 0 && (
              <OutputPanel
                label="Password Analysis Report"
                value={generateReport(password, result)}
                heightClass="h-[220px]"
                surface="surface"
              />
            )}
          </div>
        </div>

        <TipsCard
          title="About Password Strength Analysis"
          items={[
            'Entropy measures password randomness in bits — higher entropy means more possible combinations an attacker must try.',
            'Online attacks are limited by network speed (~100 attempts/sec), while offline attacks can run millions of guesses per second on modern GPUs.',
            'A strong password uses a mix of character types, avoids common words and patterns, and is at least 12 characters long.',
            'Consider using a password manager to generate and store truly random, long passwords for each account.',
          ]}
        />
      </div>
    </ToolLayout>
  )
}

function generateReport(password: string, result: StrengthResult): string {
  const lines = [
    '═══════════════════════════════════════════',
    '        PASSWORD STRENGTH REPORT',
    '═══════════════════════════════════════════',
    '',
    `Strength:     ${STYLES[result.level].label}`,
    `Score:        ${result.score}/100`,
    `Length:       ${result.length} characters`,
    `Entropy:      ${result.entropy.toFixed(1)} bits`,
    `Pool Size:    ${result.poolSize.toLocaleString()} characters`,
    '',
    '─── CRACK TIME ESTIMATES ──────────────────',
    '',
    `  Online (100/s):      ${result.crackTimeOnline}`,
    `  Offline (100K/s):    ${result.crackTimeOffline}`,
    `  GPU (10B/s):         ${result.crackTimeOfflineFast}`,
    '',
    '─── CHARACTER SET ─────────────────────────',
    '',
    `  Lowercase: ${result.hasLowercase ? '✓' : '✗'}`,
    `  Uppercase: ${result.hasUppercase ? '✓' : '✗'}`,
    `  Digits:    ${result.hasDigits ? '✓' : '✗'}`,
    `  Special:   ${result.hasSpecial ? '✓' : '✗'}`,
    `  Spaces:    ${result.hasSpaces ? '✓' : '✗'}`,
  ]

  if (result.feedback.length > 0) {
    lines.push('', '─── RECOMMENDATIONS ──────────────────────', '')
    result.feedback.forEach(tip => {
      lines.push(`  • ${tip}`)
    })
  }

  lines.push('', '═══════════════════════════════════════════')
  return lines.join('\n')
}
