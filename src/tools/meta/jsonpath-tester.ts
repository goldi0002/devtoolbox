import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const JSONPATH_TESTER_META: ToolMeta = {
  slug: 'jsonpath-tester',
  name: 'JSONPath Tester',
  description: 'Test JSONPath expressions against your JSON and see every match with its path, the match count and clear errors.',
  category: 'json-tools',
  tag: 'json',
  keywords: [
    'jsonpath tester',
    'jsonpath evaluator',
    'jsonpath online',
    'jsonpath query',
    'jsonpath filter',
    'json query tester',
    'test jsonpath',
  ],
  toolComponent: lazy(() => import('../../components/tools/json-tools/JsonPathTester')),
  about: {
    summary: 'JSONPath Tester runs a JSONPath expression against a JSON document as you type and lists every match with its normalised path and value. It uses its own small evaluator, with no eval, so filters are parsed rather than executed. Everything runs in your browser; nothing is uploaded.',
    useCases: [
      'Building and debugging a JSONPath before putting it in code, a config or a CI check.',
      'Finding where a value lives in a large API response.',
      'Checking what a filter such as [?(@.price < 10)] really selects.',
      'Learning JSONPath syntax with instant feedback.',
    ],
    features: [
      'Supports $, .key, [\'key\'], [n] with negative indexes, [*], .*, .. recursive descent and [start:end:step] slices.',
      'Filters with ==, !=, <, <=, >, >=, && , ||, ! and existence tests like @.isbn.',
      'Each match shows its path, such as $.store.book[0].title, and its value.',
      'Shows the match count and clear messages for invalid JSON (with line and column, and a Jump to error button) or an invalid expression (with the failing position marked).',
      'Switch between a list of matches and the matched values as one JSON array, with a copy button for each.',
      'A syntax cheat sheet lists only what the evaluator supports; every example can be tried with one click.',
      'Copy the matched values as a JSON array, or the paths with their values.',
    ],
    tip: 'Start with $..key to find every place a field appears, then narrow it down with a path or a filter.',
  },
  addedAt: '2026-12-04',
  complexity: 'simple',
  isNew: true,
  status: 'stable',
  seo: {
    title: 'JSONPath Tester: Free Online JSONPath Expression Evaluator | ToolBox4Devs',
    description: 'Test JSONPath expressions against your JSON and see each match with its path. Supports filters like ?(@.price < 10), slices and recursive descent. In browser.',
    extraKeywords: [
      'jsonpath online tester',
      'jsonpath expression tester',
      'jsonpath filter examples',
      'jsonpath evaluator online',
      'jsonpath recursive descent',
    ],
  },
  guide: {
    steps: [
      {
        name: 'Paste your JSON',
        text: 'Put the document in the JSON field. If it is not valid JSON, the parser error is shown with its line and column, Jump to error selects the spot, and no query runs. Load sample data fills in a bookstore document.',
      },
      {
        name: 'Type a JSONPath expression',
        text: 'Start with $ for the root, then add .key, [\'key\'], [0], [*] or .. as needed. Results update as you type. The example chips and the syntax cheat sheet fill in working expressions.',
      },
      {
        name: 'Read the matches',
        text: 'Each match lists its path and value, and the counter shows how many were found. Zero matches with no error means the expression is valid but selects nothing.',
      },
      {
        name: 'Copy what you need',
        text: 'Copy values gives a JSON array of the matched values. Copy paths and values gives one path = value line per match.',
      },
    ],
    faqs: [
      {
        question: 'Which JSONPath syntax is supported?',
        answer: 'The root $, .key and [\'key\'], array indexes (negative counts from the end), [*] and .* wildcards, .. recursive descent, [start:end:step] slices, unions like [0,2] or [\'a\',\'b\'], and filters like [?(@.price < 10 && @.stock)]. Script expressions and functions are not supported.',
      },
      {
        question: 'Can filters run code?',
        answer: 'No. Filters are parsed into a small expression tree and evaluated by the tool itself; eval and new Function are never used, so something like process.exit() is rejected as an invalid expression.',
      },
      {
        question: 'How are values compared in a filter?',
        answer: 'Types are not coerced: 1 does not equal "1". < <= > >= only compare two numbers or two strings, and a missing field never satisfies them. A bare @.key is true when that key exists.',
      },
      {
        question: 'Are there limits?',
        answer: 'Expressions are capped at 1000 characters, documents at 100 levels of nesting for recursive descent, queries at a fixed work budget, and at most 5000 matches are shown. Beyond that you get a message instead of a frozen page.',
      },
      {
        question: 'Is my JSON uploaded anywhere?',
        answer: 'No. Parsing and evaluation run in your browser and nothing is sent to a server.',
      },
    ],
    example: {
      title: 'Find the titles of books cheaper than 10.',
      input: '{"store":{"book":[{"title":"Sayings","price":8.95},{"title":"Sword","price":12.99},{"title":"Moby Dick","price":8.99}]}}\n---\n$.store.book[?(@.price < 10)].title',
      output: '$.store.book[0].title = "Sayings"\n$.store.book[2].title = "Moby Dick"',
      inputLabel: 'JSON --- JSONPath',
      outputLabel: '2 matches',
    },
  },
}
