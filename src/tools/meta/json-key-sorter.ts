import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const JSON_KEY_SORTER_META: ToolMeta = {
  slug: 'json-key-sorter',
  name: 'JSON Key Sorter',
  description: 'Sort JSON object keys alphabetically (A to Z or Z to A), recursively or at the top level, while keeping every value exactly as written.',
  category: 'json-tools',
  tag: 'json',
  icon: 'ArrowDownAZ',
  keywords: [
    'json key sorter',
    'sort json keys',
    'json sort',
    'alphabetize json',
    'json canonical order',
    'sort json object',
    'json key order',
  ],
  toolComponent: lazy(() => import('../../components/tools/json-tools/JsonKeySorter')),
  about: {
    summary: 'JSON Key Sorter reorders the keys of every object in a JSON document alphabetically so diffs, commits and snapshots stay stable. It reads your text with its own parser, so number literals, string escapes and duplicate keys come out exactly as you wrote them, including integers too large for a JavaScript number. Everything runs in your browser; nothing is uploaded.',
    useCases: [
      'Making package.json, config or fixture files diff-friendly.',
      'Normalising API responses before comparing or snapshot testing.',
      'Spotting repeated keys in a hand-edited file.',
      'Sorting tag or ID lists inside a document.',
    ],
    features: [
      'Ascending or descending order, with an optional case-insensitive comparison.',
      'Sort every nested object, or only the top level.',
      'Optionally sort arrays that contain only primitive values; arrays of objects keep their order.',
      'Indent with 2 spaces, 4 spaces, a tab, or minify.',
      'Large integers, 1.50-style numbers and \\u escapes are preserved; duplicate keys are kept or reduced to the last one.',
    ],
    tip: 'Keep Sort arrays of primitives off unless order is meaningless. Array order is data in JSON, so by default only object keys are moved.',
  },
  addedAt: '2026-12-04',
  complexity: 'simple',
  isNew: true,
  status: 'stable',
  seo: {
    title: 'JSON Key Sorter: Free Online Sort JSON Keys Alphabetically | ToolBox4Devs',
    description: 'Sort JSON object keys A to Z or Z to A, recursively or at the top level only, with case-insensitive and indent options. Numbers and values stay unchanged.',
    extraKeywords: [
      'sort json keys online',
      'alphabetize json keys',
      'json sorter',
      'sort json object keys recursively',
      'json key order tool',
    ],
  },
  guide: {
    steps: [
      {
        name: 'Paste your JSON',
        text: 'Paste a JSON document or load an example. Syntax errors are reported with the line and column.',
      },
      {
        name: 'Choose the order',
        text: 'Pick A to Z or Z to A. Keys are compared by UTF-16 code unit, so uppercase letters sort before lowercase and "10" sorts before "2". Tick Ignore case to compare letters regardless of case; ties fall back to code-unit order.',
      },
      {
        name: 'Set the scope',
        text: 'Sort nested objects covers every object at any depth. Untick it to sort only the top-level object. Tick Sort arrays of primitives to also order arrays that contain only null, booleans, numbers and strings.',
      },
      {
        name: 'Pick the indent and copy',
        text: 'Choose 2 spaces, 4 spaces, tab or minified, then copy or download the sorted result.',
      },
    ],
    faqs: [
      {
        question: 'Are my values changed in any way?',
        answer: 'No. Numbers, strings (including escapes like \\u00e9) and nesting are written back as they appeared. Only the order of object keys, and optionally of primitive-only arrays, changes. Whitespace and the indent are the only other differences.',
      },
      {
        question: 'What about integers larger than 2^53?',
        answer: 'They are kept digit for digit, because the text is never converted to a JavaScript number. The tool shows how many such integers it found. Primitive arrays sort big integers exactly too.',
      },
      {
        question: 'How are duplicate keys handled?',
        answer: 'By default every duplicate is kept and equal keys stay in their original order, so nothing is lost. Choose Last one wins to behave like JSON.parse and keep only the final value for each repeated key. The number of duplicates is displayed.',
      },
      {
        question: 'Which JSON is accepted, and what are the limits?',
        answer: 'Strict JSON only: no comments, trailing commas or single quotes. Nesting deeper than 500 levels is rejected. Sorting is by code unit, not by locale, so accented letters sort after Z. In top-level mode a root array is not descended into, and sorting a root array of primitives needs the Sort arrays option.',
      },
      {
        question: 'Is my JSON uploaded anywhere?',
        answer: 'No. Parsing and sorting run in your browser and nothing is sent to a server.',
      },
    ],
    example: {
      title: 'Sort keys recursively and keep a big integer intact.',
      input: '{"b":1,"a":{"d":2,"c":9007199254740993}}',
      output: '{\n  "a": {\n    "c": 9007199254740993,\n    "d": 2\n  },\n  "b": 1\n}',
      inputLabel: 'JSON',
      outputLabel: 'Sorted JSON (2 spaces)',
    },
  },
}
