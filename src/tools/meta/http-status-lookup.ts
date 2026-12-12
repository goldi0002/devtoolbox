import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const HTTP_STATUS_LOOKUP_META: ToolMeta = {
  slug: 'http-status-lookup',
  name: 'HTTP Status Lookup',
  description: 'Search common HTTP response codes and their meanings while debugging APIs. Runs entirely in your browser.',
  category: 'web-tools',
  tag: 'http',
  toolComponent: lazy(() => import('../../components/tools/web-tools/HttpStatusLookup')),
  keywords: [
    'http status codes',
    'http code lookup',
    'rest api status codes',
    '404 meaning',
    '429 too many requests',
    '500 internal server error',
  ],
  about: {
    summary:
      'HTTP Status Lookup keeps the most common response codes close at hand so you can debug faster without opening a docs tab. Search by code, name or description, filter by class, and open any code to see what it means, why you might get it and how to handle it.',
    useCases: [
      'Checking what a response code means during API or frontend debugging',
      'Quickly confirming the difference between similar codes such as 401 vs 403 or 301 vs 308',
      'Copying a status line or a link to a code into documentation, tickets, or test cases',
    ],
    features: [
      'Search by numeric code, name or description, with a / shortcut to focus the search box',
      'Class filters for 1xx to 5xx with counts, and a Most used row',
      'Detail panel with meaning, when to use it, typical causes, how to handle it and related codes',
      'Copyable status line and curl hint, plus shareable links such as #404',
    ],
    tip: 'If you keep seeing 304 responses in DevTools, that often means browser caching is working exactly as intended rather than your request failing.',
  },
  guide: {
    "steps": [
      {
        "name": "Search or filter",
        "text": "Type a code or words into Search by code or status text (press / to focus it), or use the class buttons and the Most used row."
      },
      {
        "name": "Scan the list",
        "text": "Each row shows the code, name, class and a one-line description. Search matches all of them."
      },
      {
        "name": "Open a code",
        "text": "Select a row to see its meaning, when to use it, typical causes, how to handle it and related codes. On small screens the details open under the row."
      },
      {
        "name": "Copy or share",
        "text": "Copy the status line, such as HTTP/1.1 404 Not Found, or share the page link with #404 on the end."
      }
    ],
    "faqs": [
      {
        "question": "Which status codes are included?",
        "answer": "A selection of common codes from 1xx to 5xx, such as 301, 401, 404, 429, 500 and 503. Rarer codes are not listed."
      },
      {
        "question": "What does the search match?",
        "answer": "It matches the code, name, class or description text, ignoring case. A query like 4xx matches a whole class."
      },
      {
        "question": "Can I link to a specific code?",
        "answer": "Yes. Selecting a code adds it to the address, for example /http-status-lookup#404, and opening that link selects the code."
      },
      {
        "question": "Is anything sent to a server?",
        "answer": "No. The list is built into the page and searched in your browser."
      }
    ],
    "example": {
      "title": "Look up a 404 response.",
      "input": "404",
      "output": "404 Not Found\nClient error\nHTTP/1.1 404 Not Found",
      "inputLabel": "Search",
      "outputLabel": "Details"
    }
  },
  addedAt: '2026-03-18',
  complexity: 'simple',
  featured: false,
  isNew: true,
  status: 'stable',
  seo: {
    title: 'HTTP Status Codes: Free Online HTTP Status Code Lookup | ToolBox4Devs',
    description: 'Look up any HTTP status code from 1xx to 5xx: what it means, when to use it, common causes and how to handle it, with related codes. A fast reference for APIs.',
  },
}
