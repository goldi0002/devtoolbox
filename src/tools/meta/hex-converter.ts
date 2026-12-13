import { lazy } from "react";
import type { ToolMeta } from "../tool-meta";

export const HEX_CONVERTER_META: ToolMeta = {
    slug: 'hex-converter',
    name: 'Hex Converter',
    description: 'Convert text to hexadecimal and hexadecimal back to text.',
    category: 'encode-tools',
    tag: 'encode',
    toolComponent: lazy(() => import('../../components/tools/encode-tools/HexConverter')),
    keywords: [
        'hex converter',
        'text to hex',
        'hex to text',
        'hexadecimal converter',
        'string to hex'
    ],
    about: {
        summary: 'Hex Converter turns text into hexadecimal and hexadecimal back into text. Each character is first encoded as UTF-8 bytes, and every byte is written as two hex digits from 00 to ff, the same form you see in hex dumps, packet captures, escaped strings and byte arrays in code.',
        useCases: ['Encoding payloads', 'Decoding hex strings from logs'],
        features: ['Text to Hex', 'Hex to Text', 'Client-side processing']
    },
    isNew: true,
    status: 'stable',
    seo: {
        title: 'Hex Converter: Free Online Hex to Text & Text to Hex | ToolBox4Devs',
        description: 'Hex converter for text: encode text to hexadecimal or decode hex back to readable UTF-8 text, with or without spaces. For hex to decimal, use base converter.',
    },
    guide: {
      sections: [
        {
          "heading": "How do I convert hex to decimal or binary?",
          "paragraphs": [
            "Hexadecimal is base 16: the digits 0 to 9 stand for zero to nine and the letters a to f for ten to fifteen. One hex digit holds exactly four bits, so two digits hold one byte, which is why hex is the usual way to show raw bytes.",
            "This tool converts **text**. To convert a single number, such as `ff` to decimal `255` or binary `11111111`, use the [Number Base Converter](/base-converter), which shows decimal, hex, binary and octal side by side. The table shows a few bytes in each notation."
          ],
          "table": {
            "head": [
              "Hex",
              "Decimal",
              "Binary",
              "ASCII character"
            ],
            "rows": [
              [
                "20",
                "32",
                "00100000",
                "space"
              ],
              [
                "30",
                "48",
                "00110000",
                "0 (the digit zero)"
              ],
              [
                "41",
                "65",
                "01000001",
                "A"
              ],
              [
                "61",
                "97",
                "01100001",
                "a"
              ],
              [
                "0a",
                "10",
                "00001010",
                "line feed (LF, \\n)"
              ],
              [
                "7f",
                "127",
                "01111111",
                "DEL (last ASCII code)"
              ],
              [
                "ff",
                "255",
                "11111111",
                "none (never valid in UTF-8)"
              ]
            ]
          }
        },
        {
          "heading": "Why do some characters become several hex bytes?",
          "paragraphs": [
            "ASCII characters, code points below 128, take one byte in UTF-8, so `A` is `41`. Every other character takes two to four bytes: `é` is `c3 a9`, `€` is `e2 82 ac` and the emoji 😀 is `f0 9f 98 80`.",
            "When decoding, the hex has to contain complete UTF-8 sequences. A sequence that is cut off, or bytes from a binary file such as an image, cannot be read as text and show up as the replacement character �. Look up single characters in the [ASCII table](/ascii-table)."
          ]
        }
      ],
      "steps": [
        {
          "name": "Enter your input",
          "text": "Type or paste plain text, or a hex string such as 48 69 21. Spaces and line breaks in hex input are ignored."
        },
        {
          "name": "Pick a direction",
          "text": "Click Text to Hex to encode the text as UTF-8 bytes, or Hex to Text to decode hex back into text."
        },
        {
          "name": "Copy the result",
          "text": "The output appears below the input. Text to Hex writes each byte as two lowercase digits separated by spaces."
        }
      ],
      "faqs": [
        {
          "question": "How are non-English characters converted?",
          "answer": "Text is encoded as UTF-8 first, so characters outside ASCII become several bytes. For example ✓ becomes e2 9c 93."
        },
        {
          "question": "Why do I get \"length must be even\"?",
          "answer": "Every byte is two hex digits, so after spaces are removed the hex must have an even number of characters. A missing or extra digit causes this error."
        },
        {
          "question": "What does a � in the decoded text mean?",
          "answer": "The bytes are not valid UTF-8 text, for example binary data. Each invalid sequence is shown as the replacement character �."
        },
        {
          "question": "Can I use a 0x prefix?",
          "answer": "No. Only the digits 0–9 and a–f (either case) and whitespace are accepted, so remove 0x prefixes and commas first."
        }
      ],
      "example": {
        "title": "Encode text containing a non-ASCII character.",
        "input": "Hi ✓",
        "output": "48 69 20 e2 9c 93",
        "inputLabel": "Text",
        "outputLabel": "Hex (UTF-8 bytes)"
      }
    },
}
