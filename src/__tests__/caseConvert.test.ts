import { describe, expect, it } from 'vitest'
import { CASE_MODES, convertAll, convertCase, splitWords } from '../utils/caseConvert'

describe('splitWords', () => {
  it('splits spaces, separators and punctuation', () => {
    expect(splitWords('hello  world-foo_bar.baz/qux')).toEqual(['hello', 'world', 'foo', 'bar', 'baz', 'qux'])
  })

  it('splits camelCase, PascalCase and acronyms', () => {
    expect(splitWords('userProfileURL')).toEqual(['user', 'Profile', 'URL'])
    expect(splitWords('HTTPServerError')).toEqual(['HTTP', 'Server', 'Error'])
  })

  it('keeps digits with their word and splits before a digit run followed by letters', () => {
    expect(splitWords('parseHTTPResponse2xx')).toEqual(['parse', 'HTTP', 'Response', '2xx'])
    expect(splitWords('utf8Decoder')).toEqual(['utf8', 'Decoder'])
    expect(splitWords('HTTP2Server')).toEqual(['HTTP2', 'Server'])
    expect(splitWords('sha256')).toEqual(['sha256'])
  })

  it('drops apostrophes and handles accents', () => {
    expect(splitWords("don't stop")).toEqual(['dont', 'stop'])
    expect(splitWords('éCole ÀLa')).toEqual(['é', 'Cole', 'À', 'La'])
  })

  it('returns nothing for empty or symbol-only input', () => {
    expect(splitWords('')).toEqual([])
    expect(splitWords(' -_- ')).toEqual([])
  })
})

describe('convertCase', () => {
  const input = 'parseHTTPResponse2xx'
  it('converts the acronym and digit example to every identifier style', () => {
    expect(convertCase(input, 'snake')).toBe('parse_http_response_2xx')
    expect(convertCase(input, 'constant')).toBe('PARSE_HTTP_RESPONSE_2XX')
    expect(convertCase(input, 'kebab')).toBe('parse-http-response-2xx')
    expect(convertCase(input, 'dot')).toBe('parse.http.response.2xx')
    expect(convertCase(input, 'path')).toBe('parse/http/response/2xx')
    expect(convertCase(input, 'camel')).toBe('parseHttpResponse2xx')
    expect(convertCase(input, 'pascal')).toBe('ParseHttpResponse2xx')
  })

  it('round-trips between styles', () => {
    expect(convertCase('user_profile_image_url', 'camel')).toBe('userProfileImageUrl')
    expect(convertCase('user-profile', 'pascal')).toBe('UserProfile')
    expect(convertCase('API_KEY_NAME', 'kebab')).toBe('api-key-name')
  })

  it('handles text modes', () => {
    expect(convertCase('Hello World', 'upper')).toBe('HELLO WORLD')
    expect(convertCase('Hello World', 'lower')).toBe('hello world')
    expect(convertCase('the quick brown fox', 'title')).toBe('The Quick Brown Fox')
    expect(convertCase("don't stop, believing", 'title')).toBe("Don't Stop, Believing")
    expect(convertCase('userProfile_name', 'title')).toBe('User Profile Name')
    expect(convertCase('HELLO. how are you? FINE!', 'sentence')).toBe('Hello. How are you? Fine!')
  })

  it('converts multi-line input line by line and keeps blank lines', () => {
    expect(convertCase('first name\n\nLast-Name\r\nemailAddress', 'snake')).toBe('first_name\n\nlast_name\nemail_address')
    expect(convertCase('a b\nc d', 'pascal')).toBe('AB\nCD')
  })

  it('returns an empty string for empty input', () => {
    for (const m of CASE_MODES) expect(convertCase('', m.value)).toBe('')
  })

  it('convertAll covers every mode', () => {
    const all = convertAll('hello world')
    expect(Object.keys(all)).toHaveLength(CASE_MODES.length)
    expect(all.camel).toBe('helloWorld')
    expect(all.constant).toBe('HELLO_WORLD')
  })
})
