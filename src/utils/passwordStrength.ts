export type StrengthLevel = 'very-weak' | 'weak' | 'fair' | 'strong' | 'very-strong'

export interface StrengthResult {
  level: StrengthLevel
  score: number
  entropy: number
  crackTimeOnline: string
  crackTimeOffline: string
  crackTimeOfflineFast: string
  feedback: string[]
  charSet: string
  poolSize: number
  hasLowercase: boolean
  hasUppercase: boolean
  hasDigits: boolean
  hasSpecial: boolean
  hasSpaces: boolean
  length: number
}

const COMMON_PATTERNS = [
  /^password/i, /^123456/, /^qwerty/i, /^admin/i, /^letmein/i,
  /^welcome/i, /^monkey$/i, /^dragon/i, /^master/i, /^login$/i,
  /^abc123/i, /^111111/, /^000000/, /^iloveyou/i, /^trustno1/i,
  /^(.)\1+$/, /^[a-z]+$/i, /^[0-9]+$/, /^[a-z]{4,}$/i,
]

const SEQUENTIAL = [
  'abcdefghijklmnopqrstuvwxyz',
  'zyxwvutsrqponmlkjihgfedcba',
  '01234567890',
  '09876543210',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
]

function calculatePoolSize(password: string): { poolSize: number; charSet: string } {
  let poolSize = 0
  const hasLower = /[a-z]/.test(password)
  const hasUpper = /[A-Z]/.test(password)
  const hasDigit = /[0-9]/.test(password)
  const hasSpace = /\s/.test(password)
  const hasSpecial = /[^a-zA-Z0-9\s]/.test(password)

  if (hasLower) poolSize += 26
  if (hasUpper) poolSize += 26
  if (hasDigit) poolSize += 10
  if (hasSpace) poolSize += 1
  if (hasSpecial) poolSize += 33

  const charSet = [
    hasLower && 'a-z',
    hasUpper && 'A-Z',
    hasDigit && '0-9',
    hasSpace && 'space',
    hasSpecial && 'special',
  ].filter(Boolean).join(' + ')

  return { poolSize: poolSize || 1, charSet: charSet || 'none' }
}

function calculateEntropy(password: string): number {
  if (!password) return 0
  const { poolSize } = calculatePoolSize(password)
  return password.length * Math.log2(poolSize)
}

export function checkPatterns(password: string): string[] {
  const feedback: string[] = []

  for (const pattern of COMMON_PATTERNS) {
    if (pattern.test(password)) {
      feedback.push('Contains a commonly used password pattern')
      break
    }
  }

  for (const seq of SEQUENTIAL) {
    const lowerPass = password.toLowerCase()
    for (let i = 0; i <= seq.length - 3; i++) {
      if (lowerPass.includes(seq.substring(i, i + 3))) {
        feedback.push('Contains sequential characters (e.g., "abc", "123")')
        break
      }
    }
  }

  if (password.length < 8) {
    feedback.push('Use at least 8 characters (12+ recommended)')
  }
  if (password.length >= 8 && password.length < 12) {
    feedback.push('Consider using 12+ characters for better security')
  }
  if (!/[A-Z]/.test(password)) {
    feedback.push('Add letters')
  }
  if (!/[a-z]/.test(password)) {
    feedback.push('Add lowercase letters')
  }
  if (!/[0-9]/.test(password)) {
    feedback.push('Add numbers')
  }
  if (!/[^a-zA-Z0-9]/.test(password)) {
    feedback.push('Add special characters (!@#$%^&*)')
  }
  if (/^[A-Z][a-z]+[0-9]$/.test(password)) {
    feedback.push('Avoid capitalizing only the first letter')
  }
  if (/(.)\1{2,}/.test(password)) {
    feedback.push('Avoid repeating the same character 3+ times')
  }

  return feedback
}

function estimateCrackTime(entropy: number): { online: string; offline: string; offlineFast: string } {
  // Online attack: ~100 attempts/sec
  const onlineGuessesPerSec = 100
  // Offline slow (bcrypt/scrypt): ~100,000 guesses/sec
  const offlineSlowGuessesPerSec = 100_000
  // Offline fast (GPU): ~10,000,000,000 guesses/sec (10B)
  const offlineFastGuessesPerSec = 10_000_000_000

  const totalCombinations = Math.pow(2, entropy)

  const formatTime = (seconds: number): string => {
    if (seconds < 1) return 'Instantly'
    if (seconds < 60) return `${Math.round(seconds)} seconds`
    if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`
    if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`
    if (seconds < 86400 * 365) return `${Math.round(seconds / 86400)} days`
    if (seconds < 86400 * 365 * 1000) return `${Math.round(seconds / (86400 * 365))} years`
    if (seconds < 86400 * 365 * 1_000_000) return `${Math.round(seconds / (86400 * 365 * 1000))}K years`
    if (seconds < 86400 * 365 * 1_000_000_000) return `${Math.round(seconds / (86400 * 365 * 1_000_000))}M years`
    return `${(seconds / (86400 * 365 * 1_000_000_000)).toExponential(1)} billion years`
  }

  const avgCombinations = totalCombinations / 2

  return {
    online: formatTime(avgCombinations / onlineGuessesPerSec),
    offline: formatTime(avgCombinations / offlineSlowGuessesPerSec),
    offlineFast: formatTime(avgCombinations / offlineFastGuessesPerSec),
  }
}

export function getStrengthLevel(entropy: number): StrengthLevel {
  if (entropy < 28) return 'very-weak'
  if (entropy < 36) return 'weak'
  if (entropy < 60) return 'fair'
  if (entropy < 80) return 'strong'
  return 'very-strong'
}

/** Score ceiling applied to passwords matching a common-password pattern. */
export const COMMON_PASSWORD_SCORE_CAP = 25

export function isCommonPassword(password: string): boolean {
  return COMMON_PATTERNS.some(pattern => pattern.test(password))
}

export function analyzePassword(password: string): StrengthResult {
  const { poolSize, charSet } = calculatePoolSize(password)
  const entropy = calculateEntropy(password)
  let level = getStrengthLevel(entropy)
  let score = password.length === 0 ? 0 : Math.min(100, Math.round((entropy / 128) * 100))
  const feedback = checkPatterns(password)
  const crackTimes = estimateCrackTime(entropy)

  // A common password is guessable regardless of its raw entropy: cap the
  // rating at "weak" and the score at a value consistent with that label.
  if (password.length > 0 && isCommonPassword(password)) {
    score = Math.min(score, COMMON_PASSWORD_SCORE_CAP)
    if (level !== 'very-weak') level = 'weak'
  }

  return {
    level,
    score,
    entropy,
    crackTimeOnline: crackTimes.online,
    crackTimeOffline: crackTimes.offline,
    crackTimeOfflineFast: crackTimes.offlineFast,
    feedback,
    charSet,
    poolSize,
    hasLowercase: /[a-z]/.test(password),
    hasUppercase: /[A-Z]/.test(password),
    hasDigits: /[0-9]/.test(password),
    hasSpecial: /[^a-zA-Z0-9\s]/.test(password),
    hasSpaces: /\s/.test(password),
    length: password.length,
  }
}
