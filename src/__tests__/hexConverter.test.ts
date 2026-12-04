import { describe, expect, it } from 'vitest'
import { convertHex, hexToText, textToHex } from '../utils/hexConverter'

describe('hexConverter', () => {
  it('encodes text as spaced lowercase hex, including UTF-8', () => {
    expect(textToHex('Hi!')).toBe('48 69 21')
    expect(textToHex('é')).toBe('c3 a9')
  })

  it('decodes hex with or without whitespace and any case', () => {
    expect(hexToText('48 65 6c 6C 6f')).toBe('Hello')
    expect(hexToText('48656c6c6f')).toBe('Hello')
    expect(hexToText('c3 a9')).toBe('é')
  })

  it('convertHex returns empty output and no error for empty input', () => {
    expect(convertHex('', 'text-to-hex')).toEqual({ output: '', error: '' })
    expect(convertHex('', 'hex-to-text')).toEqual({ output: '', error: '' })
    expect(convertHex('  ', 'hex-to-text')).toEqual({ output: '', error: '' })
  })

  it('convertHex reports odd length and non-hex input', () => {
    expect(convertHex('486', 'hex-to-text')).toEqual({ output: '', error: 'Invalid hexadecimal string: length must be even' })
    expect(convertHex('zz', 'hex-to-text').error).toBe('Invalid hexadecimal string: contains non-hex characters')
  })

  it('convertHex follows the direction', () => {
    expect(convertHex('Hi!', 'text-to-hex').output).toBe('48 69 21')
    expect(convertHex('48 69 21', 'hex-to-text').output).toBe('Hi!')
  })
})
