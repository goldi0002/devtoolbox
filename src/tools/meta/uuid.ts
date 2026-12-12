import { lazy } from "react";
import type { ToolMeta } from "../tool-meta";
export const UUID_META: ToolMeta = {
    slug: 'uuid',
    name: 'UUID Generator',
    description: 'Generate v4, v7, nil and max UUIDs one at a time or in bulk up to 1000, format them, and inspect any UUID.',
    category: 'generate-tools',
    tag: 'generate',
    keywords: ['uuid', 'uuid4', 'uuid v4', 'generate uuid4', 'guid', 'unique', 'id', 'generate'],
    toolComponent: lazy(() => import('../../components/tools/generate-tools/UuidGenerator')),
    about: {
        summary:
            'UUID Generator creates version 4 UUIDs (Universally Unique Identifiers) using cryptographically secure random values. UUIDs are 128-bit identifiers used across databases, APIs, and distributed systems to uniquely identify records without a central coordination authority.',
        useCases: [
            'Generating primary keys for database records',
            'Creating unique identifiers for API resources or events',
            'Seeding test data with realistic-looking IDs',
            'Generating correlation IDs for distributed tracing',
            'Creating unique filenames, session tokens, or idempotency keys',
        ],
        features: [
            'Generates version 4 (random), version 7 (time-ordered), nil and max UUIDs',
            'Bulk generation — up to 1000 UUIDs at once, with a Ctrl+Enter shortcut',
            'Uses crypto.getRandomValues for cryptographic randomness',
            'Copy the first UUID or the whole batch, or download it as a .txt file',
            'Uppercase, hyphen, brace and quote options, plus comma, space and JSON array output',
            'Inspect any pasted UUID for version, variant and embedded timestamp (v1, v6, v7)',
        ],
        tip: 'UUID v4 is randomly generated with no embedded timestamp or machine identity — making it safe to use in public-facing systems without leaking any server information.',
    },
    addedAt: '2026-03-14',
    complexity: 'simple',
    featured: false,
    isNew: true,
    status: 'stable',
    seo: {
        title: 'UUID Generator: Free Online UUID v4 & v7 Generator | ToolBox4Devs',
        description: 'Generate random UUID v4 or time-ordered UUID v7 values, one or up to 1,000 at once, with uppercase, braces and JSON output. Uses secure browser randomness.',
        extraKeywords: [
            'generate uuid4',
            'uuid4 generator',
            'uuid generator',
            'guid generator',
            'unique id generator',
            'generate uuid online',
            'bulk uuid generator',
            'random uuid generator',
            'crypto uuid generator',
            'uuid v4 generator',
            'uuid generator online',
            'uuid generator free',
            'uuid generator tool',
            'uuid generator browser',
            'uuid generator no backend',
            'uuid generator client-side',
            'uuid generator secure',
            'uuid generator random',
            'uuid generator bulk',
            'uuid generator uppercase',
            'uuid generator lowercase',
            'uuid generator copy',
            'uuid generator batch',
            'uuid generator version 4',
        ],
    },
    guide: {
        sections: [
          {
            "heading": "UUID v4 or v7: which one should I use?",
            "paragraphs": [
              "A UUID is a 128-bit identifier written as 32 hex digits in five groups, for example `550e8400-e29b-41d4-a716-446655440000`. The first digit of the third group is the version.",
              "Version 4 is 122 random bits, which makes collisions practically impossible but scatters new rows across a database index. Version 7, defined in RFC 9562, starts with a 48-bit Unix timestamp in milliseconds followed by random bits, so IDs created later sort later. That keeps B-tree indexes compact and inserts fast, which is why v7 is a good default for database primary keys. Decode the timestamp in a v7 ID with the [ULID & UUID v7 tool](/ulid-uuidv7-generator)."
            ],
            "table": {
              "head": [
                "",
                "UUID v4",
                "UUID v7"
              ],
              "rows": [
                [
                  "Contents",
                  "122 random bits",
                  "48-bit millisecond timestamp + 74 random bits"
                ],
                [
                  "Sort order",
                  "Random",
                  "By creation time"
                ],
                [
                  "Reveals creation time",
                  "No",
                  "Yes, to the millisecond"
                ],
                [
                  "Good for",
                  "Tokens, public IDs, anything that should not leak time",
                  "Database primary keys, logs, event IDs"
                ]
              ]
            }
          }
        ],
        "steps": [
            {
                "name": "Generate a single UUID",
                "text": "Pick a version (v4 random or v7 time-ordered) and press Generate or Ctrl+Enter."
            },
            {
                "name": "Or generate a batch",
                "text": "Set a count of up to 1000 to create many UUIDs at once, then choose case, hyphens, wrapping and output style."
            },
            {
                "name": "Copy what you need",
                "text": "Copy the first UUID or the whole batch, or download it as a .txt file."
            },
            {
                "name": "Use it in your code or database",
                "text": "Paste the IDs into seed data, fixtures, config files or a UUID column."
            }
        ],
        "faqs": [
            {
                "question": "What is a version 4 UUID?",
                "answer": "A 128-bit identifier in which 122 bits are random. It is written as 36 characters in the pattern 8-4-4-4-12, and the third group always starts with 4."
            },
            {
                "question": "Can two UUIDs ever be the same?",
                "answer": "In theory yes, in practice no. With 122 random bits you would need to generate billions of UUIDs per second for decades before a collision became likely."
            },
            {
                "question": "Are these UUIDs cryptographically random?",
                "answer": "Yes. They are generated from crypto.getRandomValues, the browser's secure random source, not Math.random."
            },
            {
                "question": "Should I use UUID v4 as a database primary key?",
                "answer": "It works well for uniqueness across services, but random values fragment B-tree indexes on large tables. If insert order matters, consider a time-ordered ID such as UUID v7 or ULID."
            }
        ],
        "example": {
            "title": "A version 4 UUID. Yours will differ, because every value is random.",
            "input": "Click Generate",
            "output": "3f2b8c1e-9d4a-4f6b-8a2e-5c7d9e1f0a3b",
            "inputLabel": "Action",
            "outputLabel": "Result"
        }
    },
}