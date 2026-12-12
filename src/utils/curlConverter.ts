/**
 * cURL command parser and code generators for the cURL to Code tool.
 * Pure functions: everything runs in the browser and nothing is sent anywhere.
 */

export type TargetLanguage = 'js-fetch' | 'node-axios' | 'python' | 'go' | 'rust' | 'php'

export interface ParsedCurl {
  /** Empty when the command has no http:// or https:// URL. */
  url: string
  method: string
  headers: Record<string, string>
  body?: string
  auth?: { username: string; password: string }
}

export const MISSING_URL_MESSAGE = 'Add a URL that starts with http:// or https:// to convert this command.'

export function parseCurl(cmd: string): ParsedCurl {
  let cleaned = cmd.trim()
  if (cleaned.startsWith('curl')) {
    cleaned = cleaned.slice(4).trim()
  }

  // Remove line continuations \
  cleaned = cleaned.replace(/\\\r?\n/g, ' ')

  const methodMatch = cleaned.match(/(?:-X|--request)\s+['"]?([A-Z]+)['"]?/i)
  let method = methodMatch ? methodMatch[1].toUpperCase() : 'GET'

  const headers: Record<string, string> = {}
  const headerRegex = /(?:-H|--header)\s+(['"])(.*?)\1|(?:-H|--header)\s+([^\s'"]+)/g
  let match: RegExpExecArray | null
  while ((match = headerRegex.exec(cleaned)) !== null) {
    const headerStr = match[2] || match[3]
    if (headerStr) {
      const colonIdx = headerStr.indexOf(':')
      if (colonIdx !== -1) {
        const key = headerStr.slice(0, colonIdx).trim()
        const val = headerStr.slice(colonIdx + 1).trim()
        headers[key] = val
      }
    }
  }

  const uaMatch = cleaned.match(/(?:-A|--user-agent)\s+(['"])(.*?)\1/i)
  if (uaMatch) {
    headers['User-Agent'] = uaMatch[2]
  }

  // Basic auth: cURL splits user:password on the first colon only,
  // so a password may itself contain colons.
  let auth: ParsedCurl['auth']
  const authMatch = cleaned.match(/(?:-u|--user)\s+(['"]?)(.*?)\1(?:\s|$)/i)
  if (authMatch) {
    const userPass = authMatch[2]
    const colonIdx = userPass.indexOf(':')
    auth = colonIdx === -1
      ? { username: userPass, password: '' }
      : { username: userPass.slice(0, colonIdx), password: userPass.slice(colonIdx + 1) }
  }

  let body: string | undefined
  const bodyRegex = /(?:-d|--data|--data-raw|--data-binary)\s+(['"])([\s\S]*?)\1|(?:-d|--data|--data-raw|--data-binary)\s+([^\s'"]+)/i
  const bodyMatch = bodyRegex.exec(cleaned)
  if (bodyMatch) {
    body = bodyMatch[2] !== undefined ? bodyMatch[2] : bodyMatch[3]
    if (method === 'GET') method = 'POST'
  }

  let url = ''
  const urlMatch = /(https?:\/\/[^\s'"]+)|(?:['"])(https?:\/\/[^'"]+)(?:['"])/i.exec(cleaned)
  if (urlMatch) {
    url = urlMatch[1] || urlMatch[2]
  }

  return { url, method, headers, body, auth }
}

// ── String literals per language ────────────────────────────────────────────

/** Double-quoted literal valid in JavaScript, Python and Go. */
const dq = (s: string): string => JSON.stringify(s)

/** Single-quoted JavaScript literal. */
function jsSq(s: string): string {
  return `'${s
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/[\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16)}`)}'`
}

/** Single-quoted PHP literal: only \\ and \' are escapes there. */
function phpSq(s: string): string {
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
}

/** Double-quoted Rust literal (Rust has no \b, \f or \uXXXX escapes). */
function rustStr(s: string): string {
  let out = '"'
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0
    if (ch === '\\') out += '\\\\'
    else if (ch === '"') out += '\\"'
    else if (ch === '\n') out += '\\n'
    else if (ch === '\r') out += '\\r'
    else if (ch === '\t') out += '\\t'
    else if (code < 0x20 || code === 0x7f) out += `\\u{${code.toString(16)}}`
    else out += ch
  }
  return `${out}"`
}

/** Rust raw string with enough # marks that the body can't close it early. */
function rustRaw(s: string): string {
  let hashes = '#'
  while (s.includes(`"${hashes}`)) hashes += '#'
  return `r${hashes}"${s}"${hashes}`
}

/** Go literal: a raw string when possible, else an escaped one. */
function goStr(s: string): string {
  return s.includes('`') || s.includes('\r') ? dq(s) : `\`${s}\``
}

/** Convert a parsed JSON value to Python source (True/False/None, dicts, lists). */
export function toPythonLiteral(value: unknown, indent = 0): string {
  const pad = '    '.repeat(indent + 1)
  const close = '    '.repeat(indent)
  if (value === null) return 'None'
  if (value === true) return 'True'
  if (value === false) return 'False'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'string') return dq(value)
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    return `[\n${value.map(v => `${pad}${toPythonLiteral(v, indent + 1)},`).join('\n')}\n${close}]`
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length === 0) return '{}'
    return `{\n${entries.map(([k, v]) => `${pad}${dq(k)}: ${toPythonLiteral(v, indent + 1)},`).join('\n')}\n${close}}`
  }
  return 'None'
}

function parseJson(body: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(body) }
  } catch {
    return { ok: false }
  }
}

function basicToken(auth: NonNullable<ParsedCurl['auth']>): string {
  const bytes = new TextEncoder().encode(`${auth.username}:${auth.password}`)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

// ── Generators ──────────────────────────────────────────────────────────────

export function generateJsFetch(parsed: ParsedCurl): string {
  const headers = { ...parsed.headers }
  if (parsed.auth) {
    headers['Authorization'] = `Basic ${basicToken(parsed.auth)}`
  }

  let code = `fetch(${dq(parsed.url)}, {\n`
  code += `  method: ${dq(parsed.method)},\n`

  if (Object.keys(headers).length > 0) {
    code += `  headers: {\n`
    for (const [k, v] of Object.entries(headers)) {
      code += `    ${dq(k)}: ${dq(v)},\n`
    }
    code += `  },\n`
  }

  if (parsed.body) {
    const json = parseJson(parsed.body)
    code += json.ok
      ? `  body: JSON.stringify(${JSON.stringify(json.value)}),\n`
      : `  body: ${dq(parsed.body)},\n`
  }

  code += `})\n`
  code += `  .then(response => response.json())\n`
  code += `  .then(data => console.log(data))\n`
  code += `  .catch(error => console.error('Error:', error));`

  return code
}

export function generateNodeAxios(parsed: ParsedCurl): string {
  let code = `import axios from 'axios';\n\n`
  code += `const config = {\n`
  code += `  method: ${jsSq(parsed.method.toLowerCase())},\n`
  code += `  url: ${jsSq(parsed.url)},\n`

  if (parsed.auth) {
    code += `  auth: {\n    username: ${jsSq(parsed.auth.username)},\n    password: ${jsSq(parsed.auth.password)}\n  },\n`
  }

  if (Object.keys(parsed.headers).length > 0) {
    code += `  headers: {\n`
    for (const [k, v] of Object.entries(parsed.headers)) {
      code += `    ${jsSq(k)}: ${jsSq(v)},\n`
    }
    code += `  },\n`
  }

  if (parsed.body) {
    const json = parseJson(parsed.body)
    code += json.ok
      ? `  data: ${JSON.stringify(json.value, null, 4).replace(/\n/g, '\n  ')}\n`
      : `  data: ${jsSq(parsed.body)}\n`
  }

  code += `};\n\n`
  code += `axios(config)\n`
  code += `  .then(response => console.log(response.data))\n`
  code += `  .catch(error => console.error(error));`

  return code
}

export function generatePython(parsed: ParsedCurl): string {
  let code = `import requests\n\n`
  code += `url = ${dq(parsed.url)}\n`

  if (Object.keys(parsed.headers).length > 0) {
    code += `headers = {\n`
    for (const [k, v] of Object.entries(parsed.headers)) {
      code += `    ${dq(k)}: ${dq(v)},\n`
    }
    code += `}\n`
  }

  const args: string[] = ['url']
  if (Object.keys(parsed.headers).length > 0) args.push('headers=headers')

  if (parsed.body) {
    const json = parseJson(parsed.body)
    if (json.ok) {
      code += `payload = ${toPythonLiteral(json.value)}\n`
      args.push('json=payload')
    } else {
      code += `data = ${dq(parsed.body)}\n`
      args.push('data=data')
    }
  }

  if (parsed.auth) {
    args.push(`auth=(${dq(parsed.auth.username)}, ${dq(parsed.auth.password)})`)
  }

  code += `\nresponse = requests.${parsed.method.toLowerCase()}(${args.join(', ')})\n`
  code += `print(response.status_code)\n`
  code += `print(response.text)`

  return code
}

export function generateGo(parsed: ParsedCurl): string {
  let code = `package main\n\nimport (\n\t"fmt"\n\t"io"\n\t"net/http"\n`
  if (parsed.body) code += `\t"strings"\n`
  code += `)\n\nfunc main() {\n`

  if (parsed.body) {
    code += `\tbody := strings.NewReader(${goStr(parsed.body)})\n`
    code += `\treq, err := http.NewRequest(${dq(parsed.method)}, ${dq(parsed.url)}, body)\n`
  } else {
    code += `\treq, err := http.NewRequest(${dq(parsed.method)}, ${dq(parsed.url)}, nil)\n`
  }

  code += `\tif err != nil {\n\t\tpanic(err)\n\t}\n`

  for (const [k, v] of Object.entries(parsed.headers)) {
    code += `\treq.Header.Set(${dq(k)}, ${dq(v)})\n`
  }

  if (parsed.auth) {
    code += `\treq.SetBasicAuth(${dq(parsed.auth.username)}, ${dq(parsed.auth.password)})\n`
  }

  code += `\tclient := &http.Client{}\n`
  code += `\tresp, err := client.Do(req)\n`
  code += `\tif err != nil {\n\t\tpanic(err)\n\t}\n`
  code += `\tdefer resp.Body.Close()\n\n`
  code += `\trespBody, _ := io.ReadAll(resp.Body)\n`
  code += `\tfmt.Println(string(respBody))\n}`

  return code
}

export function generateRust(parsed: ParsedCurl): string {
  let code = `use reqwest::header::HeaderMap;\n\n#[tokio::main]\nasync fn main() -> Result<(), Box<dyn std::error::Error>> {\n`
  code += `    let client = reqwest::Client::new();\n`
  code += `    let mut headers = HeaderMap::new();\n`

  for (const [k, v] of Object.entries(parsed.headers)) {
    code += `    headers.insert(${rustStr(k.toLowerCase())}, ${rustStr(v)}.parse()?);\n`
  }

  code += `\n    let res = client.${parsed.method.toLowerCase()}(${rustStr(parsed.url)})\n`
  code += `        .headers(headers)\n`

  if (parsed.auth) {
    code += `        .basic_auth(${rustStr(parsed.auth.username)}, Some(${rustStr(parsed.auth.password)}))\n`
  }

  if (parsed.body) {
    code += `        .body(${rustRaw(parsed.body)})\n`
  }

  code += `        .send()\n        .await?;\n\n`
  code += `    let body = res.text().await?;\n`
  code += `    println!("{}", body);\n`
  code += `    Ok(())\n}`

  return code
}

export function generatePhp(parsed: ParsedCurl): string {
  let code = `<?php\n\n$curl = curl_init();\n\n`
  code += `curl_setopt_array($curl, [\n`
  code += `  CURLOPT_URL => ${phpSq(parsed.url)},\n`
  code += `  CURLOPT_RETURNTRANSFER => true,\n`
  code += `  CURLOPT_CUSTOMREQUEST => ${phpSq(parsed.method)},\n`

  if (parsed.body) {
    code += `  CURLOPT_POSTFIELDS => ${phpSq(parsed.body)},\n`
  }

  if (Object.keys(parsed.headers).length > 0) {
    code += `  CURLOPT_HTTPHEADER => [\n`
    for (const [k, v] of Object.entries(parsed.headers)) {
      code += `    ${phpSq(`${k}: ${v}`)},\n`
    }
    code += `  ],\n`
  }

  if (parsed.auth) {
    code += `  CURLOPT_USERPWD => ${phpSq(`${parsed.auth.username}:${parsed.auth.password}`)},\n`
  }

  code += `]);\n\n`
  code += `$response = curl_exec($curl);\n`
  code += `curl_close($curl);\n`
  code += `echo $response;\n`

  return code
}

const GENERATORS: Record<TargetLanguage, (p: ParsedCurl) => string> = {
  'js-fetch': generateJsFetch,
  'node-axios': generateNodeAxios,
  python: generatePython,
  go: generateGo,
  rust: generateRust,
  php: generatePhp,
}

export function generateCode(parsed: ParsedCurl, lang: TargetLanguage): string {
  return (GENERATORS[lang] ?? generateJsFetch)(parsed)
}
