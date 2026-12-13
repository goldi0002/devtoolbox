import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const TIMESTAMP_CONVERTER_META: ToolMeta = {
  slug: 'timestamp-converter',
  name: 'Timestamp Converter',
  description: 'Convert Unix timestamps, ISO dates, and local date strings instantly in your browser.',
  category: 'data-tools',
  tag: 'data',
  keywords: [
    'timestamp converter',
    'unix timestamp converter',
    'epoch converter',
    'iso date converter',
    'date to unix timestamp',
    'timestamp to date',
  ],
  toolComponent: lazy(() => import('../../components/tools/data-tools/TimestampConverter')),
  about: {
    summary: 'Timestamp Converter parses Unix timestamps in seconds or milliseconds, plus ISO and browser-readable date strings, then shows the equivalent UTC, ISO, and local-time formats. It is useful when debugging APIs, logs, JWT claims, and scheduled jobs.',
    useCases: [
      'Checking exp and iat values from JWT payloads',
      'Converting log timestamps into local time during incident debugging',
      'Verifying scheduled job times across UTC and local zones',
      'Turning a human-readable date into epoch milliseconds for scripts and tests',
    ],
    features: [
      'Accepts Unix seconds, Unix milliseconds, ISO strings, and standard date strings',
      'Shows UTC, ISO 8601, local date/time, and raw Unix outputs together',
      'One-click copy for every output format',
      'Runs completely client-side in the browser with no backend calls',
    ],
    tip: 'Most JWT exp values are Unix seconds, while many JavaScript APIs use milliseconds. This tool shows both so you can spot unit mistakes quickly.',
  },
  addedAt: '2026-03-18',
  complexity: 'simple',
  featured: false,
  isNew: true,
  status: 'stable',
  seo: {
    title: 'Timestamp Converter: Free Online Unix Epoch Converter | ToolBox4Devs',
    description: 'Convert Unix timestamps in seconds or milliseconds to a readable date in UTC and local time, and dates or ISO 8601 strings back to epoch time. In your browser.',
    extraKeywords: [
      'epoch time converter',
      'unix time to date',
      'date to epoch milliseconds',
      'timestamp formatter online',
    ],
  },
  guide: {
    sections: [
      {
        "heading": "Unix timestamps in seconds or milliseconds?",
        "paragraphs": [
          "A Unix timestamp counts the time since 1 January 1970 00:00:00 UTC, the Unix epoch. Most Unix tools, databases and JWT claims use seconds; JavaScript `Date.now()`, Java `System.currentTimeMillis()` and many JSON APIs use milliseconds. A current timestamp in seconds has 10 digits and one in milliseconds has 13, which is how this tool tells them apart: a whole number of up to 10 digits is read as seconds, and a longer one as milliseconds.",
          "Timestamps have no time zone; the zone only matters when you display one as a date. Systems that store seconds in a signed 32-bit integer overflow after 2147483647, on 19 January 2038, the \"Year 2038 problem\"."
        ],
        "table": {
          "head": [
            "Timestamp",
            "UTC date and time",
            "Note"
          ],
          "rows": [
            [
              "0",
              "1970-01-01 00:00:00",
              "The Unix epoch"
            ],
            [
              "1000000000",
              "2001-09-09 01:46:40",
              "First 10-digit timestamp"
            ],
            [
              "1700000000",
              "2023-11-14 22:13:20",
              ""
            ],
            [
              "2147483647",
              "2038-01-19 03:14:07",
              "Largest signed 32-bit value"
            ],
            [
              "1700000000000",
              "2023-11-14 22:13:20",
              "The same instant in milliseconds"
            ]
          ]
        }
      }
    ],
    "steps": [
      {
        "name": "Enter a timestamp or date",
        "text": "Paste Unix seconds, Unix milliseconds, an ISO 8601 string or a regular date string."
      },
      {
        "name": "Or use the current time",
        "text": "Click \"Use current time\" to load the present moment."
      },
      {
        "name": "Read every format at once",
        "text": "See Unix seconds, milliseconds, ISO 8601, UTC and your local date and time side by side."
      },
      {
        "name": "Copy the one you need",
        "text": "Each format has its own copy button."
      }
    ],
    "faqs": [
      {
        "question": "What is a Unix timestamp?",
        "answer": "The number of seconds since 1 January 1970 00:00:00 UTC, not counting leap seconds. It is the same everywhere in the world, which makes it a common way to store time."
      },
      {
        "question": "How do I tell seconds from milliseconds?",
        "answer": "Current timestamps in seconds have 10 digits, and in milliseconds 13. JavaScript's Date.now() returns milliseconds; most Unix tools, databases and JWT claims use seconds."
      },
      {
        "question": "Are Unix timestamps affected by time zones?",
        "answer": "No. A timestamp is always UTC. Time zones only matter when it is displayed, which is why this tool shows both UTC and your local time."
      },
      {
        "question": "What is the year 2038 problem?",
        "answer": "Systems that store timestamps as signed 32-bit integers overflow on 19 January 2038. Software using 64-bit timestamps is not affected."
      }
    ],
    "example": {
      "title": "Convert a Unix timestamp in seconds.",
      "input": "1710460800",
      "output": "Unix milliseconds: 1710460800000\nISO 8601: 2024-03-15T00:00:00.000Z\nUTC: Fri, 15 Mar 2024 00:00:00 GMT",
      "inputLabel": "Unix seconds",
      "outputLabel": "Converted"
    }
  },
}
