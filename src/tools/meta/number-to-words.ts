import { lazy } from 'react'
import type { ToolMeta } from '../tool-meta'

export const NUMBER_TO_WORDS_META: ToolMeta = {
  slug: 'number-to-words',
  name: 'Number to Words Converter',
  description: 'Convert numbers into English words — supports decimals, negative values, and magnitudes up to 999 trillion.',
  category: 'data-tools',
  tag: 'data',
  keywords: [
    'number to words',
    'numbers to english',
    'spell out numbers',
    'number to text',
    'integer to words',
    'decimal to words',
    'write numbers in words',
    'amount in words',
  ],
  toolComponent: lazy(() => import('../../components/tools/data-tools/NumberToWords')),
  about: {
    summary: 'The Number to Words Converter spells any number out in English words, including decimals and negative values, with support for magnitudes up to 999 trillion. All conversion happens locally in your browser — perfect for checks, invoices, and educational use.',
    useCases: [
      'Writing amounts in words for cheques, invoices, and contracts.',
      'Helping with numeracy and English-language learning.',
      'Generating human-readable labels from numeric identifiers.',
      'Verbalizing numeric values for accessibility and voice scripts.',
    ],
    features: [
      'Handles integers, decimals, and negative numbers.',
      'Supports magnitudes from units up to trillions.',
      'Decimal digits spelled individually (e.g. 1.25 → one point two five).',
      'Live word count and validation feedback.',
    ],
    tip: 'Decimal portions are spelled digit-by-digit (1.25 → "one point two five"), which is the standard for financial and technical contexts.',
  },
  guide: {
    sections: [
      {
        "heading": "How are large numbers named in English?",
        "paragraphs": [
          "English groups digits in threes, and each group gets a scale word: thousand (10^3), million (10^6), billion (10^9) and trillion (10^12), the short scale used in the US, UK and most English-speaking countries today. So 1,234,567 is \"one million two hundred thirty-four thousand five hundred sixty-seven\".",
          "Compound numbers from twenty-one to ninety-nine are hyphenated, as in \"thirty-four\". On cheques and contracts, amounts are often written with the cents as a fraction, such as \"one hundred twenty-five and 50/100 dollars\", so check which style your document needs. To convert between number bases instead, use the [Number Base Converter](/base-converter)."
        ]
      }
    ],
    "steps": [
      {
        "name": "Enter a number",
        "text": "Type digits with an optional minus sign and decimal point, for example 1234.56."
      },
      {
        "name": "Read the words",
        "text": "The English wording appears below as you type."
      },
      {
        "name": "Check the stats",
        "text": "Word count and whether the input has a decimal are shown next to the output."
      },
      {
        "name": "Copy the result",
        "text": "Copy the spelled-out text for your cheque, invoice or script."
      }
    ],
    "faqs": [
      {
        "question": "How are decimals spelled?",
        "answer": "Each digit after the point is spoken on its own, so 0.5 is 'zero point five' and 1.25 is 'one point two five'."
      },
      {
        "question": "How large a number can I convert?",
        "answer": "Up to 999,999,999,999,999 (999 trillion). Larger values show a range error."
      },
      {
        "question": "Are negative numbers supported?",
        "answer": "Yes. A leading minus sign adds the word 'negative' at the start."
      },
      {
        "question": "Why is my input rejected?",
        "answer": "Only digits, one optional leading minus and one decimal point are accepted. Commas, spaces, currency symbols and exponent notation are not."
      }
    ],
    "example": {
      "title": "Spell out a decimal number.",
      "input": "1234.56",
      "output": "one thousand two hundred thirty-four point five six",
      "inputLabel": "Number",
      "outputLabel": "English words"
    }
  },
  addedAt: '2026-08-21',
  complexity: 'simple',
  isNew: true,
  status: 'stable',
  seo: {
    title: 'Number to Words: Free Online Number to Words Converter | ToolBox4Devs',
    description: 'Convert numbers to English words, including negatives and decimals, up to 999 trillion: 1250 becomes one thousand two hundred fifty. Free, runs in your browser.',
    extraKeywords: [
      'number to english words',
      'spell number in words',
      'convert number to text',
      'amount in words converter',
      'number spelling',
    ],
  },
}
