export type HexMode = 'text-to-hex' | 'hex-to-text'

export type HexResult = { output: string; error: string }

export function textToHex(text: string): string {
  return Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, '0')).join(' ')
}

export function hexToText(hex: string): string {
  const clean = hex.replace(/\s+/g, '')
  if (clean.length % 2 !== 0) {
    throw new Error('Invalid hexadecimal string: length must be even')
  }
  if (!/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Invalid hexadecimal string: contains non-hex characters')
  }
  const bytes = new Uint8Array(clean.length / 2)
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.substring(i, i + 2), 16)
  }
  return new TextDecoder().decode(bytes)
}

/** Convert in the given direction; never throws. Empty input gives empty output and no error. */
export function convertHex(input: string, mode: HexMode): HexResult {
  if (input === '') return { output: '', error: '' }
  try {
    return { output: mode === 'text-to-hex' ? textToHex(input) : hexToText(input), error: '' }
  } catch (e) {
    return { output: '', error: e instanceof Error ? e.message : 'Failed to process conversion' }
  }
}
