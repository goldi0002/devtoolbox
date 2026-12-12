import { lazy } from 'react'
import { ToolMeta } from '../tool-meta'

export const JSON_TO_ZOD_META: ToolMeta = {
  slug: 'json-to-zod',
  name: 'JSON to Zod Schema Generator',
  category: 'json-tools',
  tag: 'JSON → Zod',
  description: 'Convert JSON payloads into strongly-typed Zod schemas and TypeScript types.',
  keywords: ['json', 'zod', 'schema', 'typescript', 'validator', 'inference', 'generator', 'type'],
  status: 'stable',
  featured: true,
  isNew: true,
  toolComponent: lazy(() => import('../../components/tools/json-tools/JsonToZod')),
  about: {
    summary: 'The JSON to Zod Schema Generator converts a JSON object or array into a Zod schema and the TypeScript type inferred from it. Paste a real API response or config sample and get code you can use to validate data at runtime, so a malformed response fails with a clear error instead of breaking your app later.',
    useCases: [
      'Building API request and response runtime validators.',
      'Generating Zod schemas for forms from API payload samples.',
      'Converting legacy JSON config objects to runtime validated schemas.'
    ],
    features: [
      'Automatic type inference for strings, integers, floats, booleans, arrays, and objects.',
      'Generates exported z.infer TypeScript interface declarations.',
      '100% private and client-side processing.'
    ],
    tip: 'Customize the exported schema variable name using the input field above the editor.'
  },
  guide: {
    sections: [
      {
        "heading": "Why validate JSON with Zod?",
        "paragraphs": [
          "TypeScript types disappear when your code is compiled, so they cannot check data that arrives at runtime from an API, a form or a file. A Zod schema does: `schema.parse(data)` returns typed data or throws an error that lists every field that is wrong, and `safeParse` returns the result without throwing. `z.infer<typeof schema>` gives you the matching TypeScript type, so the type and the runtime check never drift apart.",
          "A generated schema is a starting point. Add rules your sample cannot show, such as `.email()`, `.min(1)` or `.optional()` for fields that are not always present. For plain interfaces without runtime checks, use [JSON to Model](/json-model); for a language-neutral contract, use the [JSON Schema Generator](/json-schema-generator)."
        ]
      }
    ],
    "steps": [
      {
        "name": "Paste JSON",
        "text": "Enter a JSON object or array under JSON Input."
      },
      {
        "name": "Name the schema",
        "text": "Change the variable name in the input field above the editor to suit your code."
      },
      {
        "name": "Copy the output",
        "text": "Copy the Generated Zod Schema (TypeScript) code into your project."
      },
      {
        "name": "Use the inferred type",
        "text": "The output also exports a TypeScript type built with z.infer from the schema."
      }
    ],
    "faqs": [
      {
        "question": "How are numbers typed?",
        "answer": "Whole numbers become z.number().int(), and other numbers become z.number()."
      },
      {
        "question": "How are arrays handled?",
        "answer": "Arrays become z.array(...) around the element type. When the elements have different types, the element type is a z.union."
      },
      {
        "question": "Does the output need extra packages?",
        "answer": "Yes. The generated code imports z from 'zod', so zod must be installed in your project."
      },
      {
        "question": "Is my JSON sent anywhere?",
        "answer": "No. The conversion runs in your browser."
      }
    ],
    "example": {
      "title": "Name the schema user and convert an object with an array.",
      "input": "{\"name\":\"Ada\",\"age\":36,\"tags\":[\"a\"]}",
      "output": "import { z } from 'zod'\n\nexport const user = z.object({\n  name: z.string(),\n  age: z.number().int(),\n  tags: z.array(z.string()),\n})\n\nexport type User = z.infer<typeof user>",
      "inputLabel": "JSON Input",
      "outputLabel": "Generated Zod Schema (TypeScript)"
    }
  },
  seo: {
    title: 'JSON to Zod: Free Online Zod Schema Generator | ToolBox4Devs',
    description: 'Paste a JSON sample and get a Zod schema plus its z.infer TypeScript type. Nested objects, arrays, integers and floats are inferred for you. Runs in browser.',
  },
}
