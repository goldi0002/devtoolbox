import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const JSON_FLATTEN_META: ToolMeta = {
  slug: 'json-flatten',
  name: 'JSON Flatten / Unflatten',
  description: 'Flatten nested JSON into single-level path keys like a.b.0.c, or rebuild the nested structure from flat keys, with a custom delimiter and safe escaping.',
  category: 'json-tools',
  tag: 'json',
  icon: 'Network',
  keywords: [
    'json flatten',
    'json unflatten',
    'flatten json',
    'unflatten json',
    'json dot notation',
    'json path keys',
    'nested json to flat',
    'flat json to nested',
  ],
  toolComponent: lazy(() => import('../../components/tools/json-tools/JsonFlatten')),
  about: {
    summary: 'JSON Flatten / Unflatten converts a nested JSON document into a single-level object whose keys are paths such as user.tags.0, and converts such flat keys back into the original nested structure. Pick dot or bracket notation for arrays and any delimiter you like. Keys that contain the delimiter are escaped so the round trip stays lossless. Everything runs in your browser; nothing is uploaded.',
    useCases: [
      'Preparing nested JSON for flat key-value stores, environment-style configs or spreadsheet columns.',
      'Building i18n or settings files from flat key lists, and expanding them back.',
      'Comparing or grepping deeply nested documents by full path.',
      'Rebuilding a nested payload from form fields named like address.city.',
    ],
    features: [
      'Dot (a.0.b) or bracket (a[0].b) notation for array indexes.',
      'Any non-empty delimiter, including multi-character ones such as ::.',
      'Empty objects and arrays are kept as {} and [] leaves, or can be dropped.',
      'Keys containing the delimiter, a backslash or a bracket are escaped with a backslash and restored on unflatten.',
      'Unflatten refuses __proto__, constructor and prototype keys, reports path conflicts, and caps depth, entry count and array index.',
    ],
    tip: 'Use bracket notation if your data has object keys that are plain numbers, or if you want array positions to be visible at a glance. In dot notation, numeric object keys are escaped (\\0) so they are not mistaken for array indexes.',
  },
  addedAt: '2026-12-04',
  complexity: 'simple',
  isNew: true,
  status: 'stable',
  seo: {
    title: 'JSON Flatten: Free Online JSON Flatten & Unflatten Tool | ToolBox4Devs',
    description: 'Flatten nested JSON into dot-path keys like user.address.city, or unflatten path keys back to nested JSON. Custom delimiters and bracket array notation.',
    extraKeywords: [
      'flatten json online',
      'unflatten json online',
      'json to dot notation',
      'nested json to flat key value',
      'json key path converter',
    ],
  },
  guide: {
    steps: [
      {
        name: 'Choose a direction',
        text: 'Pick Flatten to turn nested JSON into path keys, or Unflatten to rebuild nesting from an object of flat keys. Example buttons load a sample for each.',
      },
      {
        name: 'Set the notation and delimiter',
        text: 'Dot notation writes array positions as a.0.b; bracket notation writes a[0].b. The delimiter (default .) separates object keys. Use the same settings to flatten and to unflatten.',
      },
      {
        name: 'Decide about empty containers',
        text: 'With Keep empty {} / [] on, an empty object or array stays as a leaf value so it survives the round trip. Turn it off to drop them from the flat result.',
      },
      {
        name: 'Copy the result',
        text: 'Paste JSON on the left; the result appears on the right with copy and download buttons. Syntax errors, path conflicts and refused keys are shown under the output.',
      },
    ],
    faqs: [
      {
        question: 'How are keys that contain the delimiter handled?',
        answer: 'Inside a key, a backslash becomes \\\\, each character of the delimiter gets a backslash in front, and in bracket notation [ does too. So {"a.b": 1} flattens to "a\\.b" and unflattens back to the same key.',
      },
      {
        question: 'Is the round trip lossless?',
        answer: 'For objects and arrays with at least one entry, yes, when you use the same options both ways. Two exceptions: a document whose top level is an empty object or array flattens to {}, and unflattening a gap such as a.2 without a.0 and a.1 fills the missing array items with null. Numbers pass through JSON.parse, so integers beyond 2^53 lose precision here; use the JSON Key Sorter if you need them kept verbatim.',
      },
      {
        question: 'Is unflatten safe against prototype pollution?',
        answer: 'Yes. A path containing __proto__, constructor or prototype is refused with an error rather than assigned, and properties are defined directly on plain objects. Depth is capped at 64 levels, entries at 100,000 and array indexes at 100,000.',
      },
      {
        question: 'What happens when paths conflict?',
        answer: 'If one path is a value and another goes below it (for example a and a.b), or the same node would be both an object and an array, you get a conflict error instead of silently overwriting data.',
      },
      {
        question: 'Is my JSON uploaded anywhere?',
        answer: 'No. Parsing and conversion run in your browser and nothing is sent to a server.',
      },
    ],
    example: {
      title: 'Flatten a nested record, including a key with a dot and an empty object.',
      input: '{"user":{"name":"Ada","tags":["a","b"]},"a.b":1,"empty":{}}',
      output: '{\n  "user.name": "Ada",\n  "user.tags.0": "a",\n  "user.tags.1": "b",\n  "a\\\\.b": 1,\n  "empty": {}\n}',
      inputLabel: 'Nested JSON',
      outputLabel: 'Flat JSON',
    },
  },
}
