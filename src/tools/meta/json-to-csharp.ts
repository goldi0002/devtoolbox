import { lazy } from 'react'
import { ToolMeta } from '../tool-meta'

export const JSON_TO_CSHARP_META: ToolMeta = {
  slug: 'json-to-csharp',
  name: 'JSON to C# Class Generator',
  category: 'json-tools',
  tag: 'JSON → C#',
  icon: 'FileCode',
  description: 'Generate C# classes or records from JSON, with nullable reference types and System.Text.Json or Newtonsoft.Json attributes.',
  keywords: ['json to c#', 'json to csharp', 'c# class', 'c# record', 'poco', 'dto', 'system.text.json', 'newtonsoft', 'json.net', '.net', 'nullable'],
  status: 'stable',
  isNew: true,
  complexity: 'moderate',
  toolComponent: lazy(() => import('../../components/tools/json-tools/JsonToCSharp')),
  about: {
    summary:
      'The JSON to C# Class Generator turns a JSON sample into C# types you can deserialize into: classes with properties, records with init-only properties, or positional records. Nested objects become their own types, arrays become List<T>, and the property names map back to the JSON keys through attributes.',
    useCases: [
      'Creating DTOs for an HTTP API response before calling ReadFromJsonAsync or JsonSerializer.Deserialize.',
      'Writing typed models for a webhook payload or a JSON config file.',
      'Moving a project from Newtonsoft.Json to System.Text.Json and regenerating models with the right attributes.',
    ],
    features: [
      'Three output styles: class, record with init properties, or positional record.',
      'System.Text.Json [JsonPropertyName] or Newtonsoft.Json [JsonProperty] attributes, or none.',
      'Nullable reference types on or off: null values and keys missing from some array items become nullable.',
      'Detects int, long, double, bool, Guid, DateTime and DateTimeOffset, merges the fields of every item in an array, and turns keys like "first-name" or "class" into valid C# names.',
    ],
    tip: 'Paste a sample with several array items: keys missing from some items are marked nullable, so the model fits every item.',
  },
  seo: {
    title: 'JSON to C# Class Generator: Free Online JSON to C# Converter | ToolBox4Devs',
    description:
      'Convert JSON to C# classes or records. Choose System.Text.Json or Newtonsoft attributes and nullable types; nested objects and arrays become typed models.',
  },
  guide: {
    sections: [
      {
        heading: 'How does JSON map to C# types?',
        paragraphs: [
          'Each JSON object becomes a C# type and each key becomes a PascalCase property. Numbers become `int` when every value is a whole number that fits, `long` for bigger whole numbers and `double` otherwise; `true`/`false` become `bool`; strings stay `string` unless they look like a GUID or an ISO 8601 date, which become `Guid`, `DateTime` or `DateTimeOffset` (dates with a `Z` or an offset). Arrays become `List<T>`, and an array of objects is merged into one item type that holds every key seen.',
          'Because C# names follow different rules than JSON keys, each property carries an attribute with the original name: `[JsonPropertyName("created_at")]` for System.Text.Json or `[JsonProperty("created_at")]` for Newtonsoft.Json. With nullable reference types enabled, null values and keys that are missing from some items get a `?`, and required references get an initializer such as `string.Empty` so the code compiles without warnings. To get TypeScript, Go, Python or Rust models from the same JSON, use the [JSON Model Generator](/json-model); to check the JSON first, use the [JSON Formatter](/json-formatter).',
        ],
        table: {
          head: ['JSON value', 'C# type'],
          rows: [
            ['42', 'int'],
            ['3000000000', 'long'],
            ['19.99', 'double'],
            ['"2026-03-14T09:30:00Z"', 'DateTimeOffset'],
            ['"3f2504e0-4f89-11d3-9a0c-0305e82c3301"', 'Guid'],
            ['null', 'object? (or the type seen in other items, made nullable)'],
          ],
        },
      },
    ],
    steps: [
      { name: 'Paste your JSON', text: 'Paste a JSON object, or an array of objects, into the input. A sample order is loaded so you can see the output straight away.' },
      { name: 'Name the root type', text: 'Set the root type name (for example Order) and, if you want one, a namespace.' },
      { name: 'Choose the style', text: 'Pick class, record or positional record, then System.Text.Json, Newtonsoft.Json or no attributes.' },
      { name: 'Set the options and copy', text: 'Turn nullable reference types and date/Guid detection on or off, then copy the generated C# into your project.' },
    ],
    faqs: [
      {
        question: 'Should I use System.Text.Json or Newtonsoft.Json attributes?',
        answer:
          'Use System.Text.Json for new .NET projects: it is built in and used by ASP.NET Core by default. Choose Newtonsoft.Json if your project already references Newtonsoft (Json.NET) or calls JsonConvert.',
      },
      {
        question: 'What is the difference between a class, a record and a positional record?',
        answer:
          'A class has mutable get/set properties. A record has init-only properties and value-based equality. A positional record declares its properties in a primary constructor, such as record User(int Id, string Name), which is shortest but requires every value when you create it.',
      },
      {
        question: 'How are null values and missing keys handled?',
        answer:
          'A key whose value is null, or that is missing from some items of an array, becomes nullable (string?, int?). If a key is only ever null, the type is object? because the JSON gives no clue to the real type.',
      },
      {
        question: 'Is my JSON uploaded anywhere?',
        answer: 'No. The C# code is generated in your browser, so API responses with private data never leave your computer.',
      },
    ],
    example: {
      title: 'Generate a C# class for a user object with System.Text.Json attributes.',
      input: '{"id":7,"name":"Ada","email":null,"createdAt":"2026-03-14T09:30:00Z","tags":["admin"]}',
      output: `using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

#nullable enable

public class User
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("email")]
    public object? Email { get; set; }

    [JsonPropertyName("createdAt")]
    public DateTimeOffset CreatedAt { get; set; }

    [JsonPropertyName("tags")]
    public List<string> Tags { get; set; } = new();
}`,
      inputLabel: 'JSON (root type name: User)',
      outputLabel: 'C# class',
    },
  },
}
