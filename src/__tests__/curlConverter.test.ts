import { describe, it, expect } from 'vitest'
import { parseCurl, generateCode, toPythonLiteral, generatePython, generateNodeAxios, generatePhp, generateGo, generateRust, generateJsFetch } from '../utils/curlConverter'
import { CURL_CONVERTER_META as meta } from '../tools/meta/curl-converter'

describe('parseCurl', () => {
  it('reads method, headers, body and URL', () => {
    const p = parseCurl(`curl -X PUT "https://api.example.com/v1/items/7" -H "Content-Type: application/json" -d '{"a":1}'`)
    expect(p.method).toBe('PUT')
    expect(p.url).toBe('https://api.example.com/v1/items/7')
    expect(p.headers['Content-Type']).toBe('application/json')
    expect(p.body).toBe('{"a":1}')
  })

  it('turns a request with a body into POST', () => {
    expect(parseCurl(`curl https://x.test -d 'a=1'`).method).toBe('POST')
  })

  it('splits -u on the first colon only, like cURL', () => {
    expect(parseCurl(`curl -u "admin:pa:ss:word" https://x.test`).auth).toEqual({ username: 'admin', password: 'pa:ss:word' })
    expect(parseCurl(`curl -u admin https://x.test`).auth).toEqual({ username: 'admin', password: '' })
  })

  it('leaves the URL empty instead of inventing one', () => {
    const p = parseCurl('curl api.example.com/data')
    expect(p.url).toBe('')
    expect(generateCode(p, 'python')).not.toContain('example.com/data')
  })
})

describe('Python output', () => {
  it('writes JSON bodies as Python literals', () => {
    expect(toPythonLiteral({ ok: true, off: false, none: null, n: 1.5, list: [1, 'x'] })).toBe(
      '{\n    "ok": True,\n    "off": False,\n    "none": None,\n    "n": 1.5,\n    "list": [\n        1,\n        "x",\n    ],\n}',
    )
    const code = generatePython(parseCurl(`curl https://x.test -H "Content-Type: application/json" -d '{"active": true, "note": null}'`))
    expect(code).toContain('payload = {\n    "active": True,\n    "note": None,\n}')
    expect(code).toContain('requests.post(url, headers=headers, json=payload)')
    expect(code).not.toMatch(/json=\{/)
  })

  it('matches the worked example on the tool page', () => {
    const ex = meta.guide!.example!
    expect(generatePython(parseCurl(ex.input))).toBe(ex.output)
  })
})

describe('escaping', () => {
  const tricky = parseCurl(`curl -u "o'brien:p\\"w" https://x.test/a -H "X-Note: it's \\\\ ok" -d 'it"s'`)

  it('parsed the tricky command', () => {
    expect(tricky.auth?.username).toBe("o'brien")
    expect(tricky.headers['X-Note']).toContain("it's")
  })

  it('escapes quotes in Axios single-quoted strings', () => {
    const code = generateNodeAxios(tricky)
    expect(code).toContain("username: 'o\\'brien'")
    expect(code).toContain("'X-Note': 'it\\'s")
    // The generated object literal must be valid JavaScript.
    const obj = code.slice(code.indexOf('{'), code.indexOf('};') + 1)
    expect(() => new Function(`return ${obj}`)).not.toThrow()
  })

  it('produces valid JavaScript for fetch', () => {
    const code = generateJsFetch(tricky).replace(/^fetch\(/, 'f(')
    expect(() => new Function('f', code)).not.toThrow()
  })

  it('escapes quotes and backslashes in PHP single-quoted strings', () => {
    const code = generatePhp(tricky)
    expect(code).toContain("CURLOPT_USERPWD => 'o\\'brien:")
    expect(code).toContain("'X-Note: it\\'s \\\\")
  })

  it('uses an escaped Go string when the body has a backtick', () => {
    const code = generateGo(parseCurl("curl https://x.test -d 'a`b'"))
    expect(code).toContain('strings.NewReader("a`b")')
  })

  it('adds # marks to Rust raw strings when the body contains "#', () => {
    const code = generateRust(parseCurl(`curl https://x.test -d 'x"#y'`))
    expect(code).toContain('.body(r##"x"#y"##)')
  })
})
