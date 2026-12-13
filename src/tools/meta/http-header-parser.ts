import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const HTTP_HEADER_PARSER_META: ToolMeta = {
  slug: 'http-header-parser',
  name: 'HTTP Header Parser',
  description: 'Parse raw HTTP request or response headers into structured rows and JSON.',
  category: 'web-tools',
  tag: 'web',
  keywords: ['http header parser', 'raw headers', 'request headers', 'response headers', 'header to json'],
  toolComponent: lazy(() => import('../../components/tools/web-tools/HttpHeaderParser')),
  about: {
    summary: 'HTTP Header Parser helps you turn a pasted header block into a structured, readable view. It is useful during API debugging, reverse proxy troubleshooting, support investigations, and documentation work when you need a quick breakdown of raw headers.',
    useCases: [
      'Inspecting raw request headers copied from browser devtools or logs',
      'Converting header blocks into JSON for docs or scripts',
      'Checking authorization, cache, and content-type headers during API debugging',
    ],
    features: [
      'Recognizes request lines plus name/value header rows',
      'Generates a copyable JSON representation',
      'Runs fully client-side with no network requests',
    ],
    tip: 'If you paste a full request block, the first non-header line is shown separately as the request line.',
  },
  guide: {
    sections: [
      {
        "heading": "Which HTTP headers matter most when debugging?",
        "paragraphs": [
          "Most API problems show up in a handful of headers. `Content-Type` says how the body is encoded, for example `application/json`. `Authorization` carries credentials such as a Bearer token or Basic auth. `Cache-Control`, `ETag` and `Last-Modified` explain why a response was or was not cached. `Access-Control-Allow-Origin` and the other `Access-Control-*` headers decide whether a browser lets a cross-origin request through (CORS).",
          "Header names are case-insensitive in HTTP, and HTTP/2 sends them in lowercase. Look up the meaning of a status line with [HTTP Status Lookup](/http-status-lookup), decode a Bearer token with the [JWT Decoder](/jwt), and check a Basic header with the [Basic Auth Header tool](/basic-auth-header)."
        ]
      }
    ],
    "steps": [
      {
        "name": "Paste the header block",
        "text": "Paste raw request or response headers under Raw headers. Load sample fills in an example request."
      },
      {
        "name": "Check the request line",
        "text": "A first line without a colon, such as GET /path HTTP/1.1, is shown separately as the Request line."
      },
      {
        "name": "Review the table",
        "text": "Each header appears as a row with its name and value."
      },
      {
        "name": "Copy the JSON",
        "text": "Use the copy button in the JSON view to copy all headers as one JSON object."
      }
    ],
    "faqs": [
      {
        "question": "What happens to a repeated header name?",
        "answer": "The JSON view keeps the last value for that name, because each name becomes one key. The table still lists every row."
      },
      {
        "question": "Are header names case-sensitive in the JSON?",
        "answer": "Yes. Names are used exactly as written, so Content-Type and content-type become separate keys."
      },
      {
        "question": "Why are some lines not listed as headers?",
        "answer": "Only lines with a colon are listed as headers. The first line without a colon is shown as the request line, and blank lines are skipped."
      },
      {
        "question": "Is anything sent to a server?",
        "answer": "No. Parsing happens in your browser."
      }
    ],
    "example": {
      "title": "Parse a request line and two headers.",
      "input": "GET /api/users?page=2 HTTP/1.1\nContent-Type: application/json\nX-Request-Id: req_42",
      "output": "{\n  \"Content-Type\": \"application/json\",\n  \"X-Request-Id\": \"req_42\"\n}",
      "inputLabel": "Raw headers",
      "outputLabel": "JSON view"
    }
  },
  addedAt: '2026-03-20',
  complexity: 'simple',
  featured: false,
  isNew: true,
  status: 'stable',
  seo: {
    title: 'HTTP Header Parser: Free Online HTTP Headers to JSON | ToolBox4Devs',
    description: 'Paste raw HTTP request or response headers and get a clean table and JSON object. Handy for debugging APIs, proxies, caching and CORS. Runs in your browser.',
  },
}
