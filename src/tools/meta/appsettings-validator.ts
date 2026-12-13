import { lazy } from 'react'
import { ToolMeta } from '../tool-meta'

export const APPSETTINGS_VALIDATOR_META: ToolMeta = {
  slug: 'appsettings-validator',
  name: 'appsettings.json Validator & Formatter',
  category: 'json-tools',
  tag: 'appsettings',
  icon: 'FileCheck2',
  description: 'Validate and format ASP.NET Core appsettings.json files: syntax, duplicate keys, log levels, Kestrel URLs and secrets, plus environment variable export.',
  keywords: ['appsettings.json', 'appsettings', 'asp.net core', '.net', 'configuration', 'iconfiguration', 'validator', 'formatter', 'jsonc', 'environment variables', 'kestrel', 'logging'],
  status: 'stable',
  isNew: true,
  complexity: 'moderate',
  toolComponent: lazy(() => import('../../components/tools/json-tools/AppSettingsValidator')),
  about: {
    summary:
      'The appsettings.json Validator & Formatter reads a .NET configuration file the way the JSON configuration provider does, comments and trailing commas included, and reports the problems that stop an app from starting or silently change its settings. It also pretty-prints the file and lists every key as IConfiguration sees it.',
    useCases: [
      'Finding the cause of "Could not parse the JSON file" or "A duplicate key was found" at startup.',
      'Reviewing appsettings.Production.json before a deployment for invalid log levels or secrets committed to source control.',
      'Turning settings into environment variables (Logging__LogLevel__Default) for Docker, Kubernetes or Azure App Service.',
    ],
    features: [
      'Accepts // and /* */ comments and trailing commas, and points to the line and column of a syntax error.',
      'Finds keys that collide when flattened, including keys that differ only in case, which .NET rejects.',
      'Checks Logging LogLevel values, Kestrel endpoint URLs and passwords, API keys or tokens stored in the file.',
      'Outputs formatted JSON (2 or 4 spaces), environment variables with __ separators, or the flat list of configuration keys.',
    ],
    tip: 'Configuration keys are case-insensitive: "Logging" and "logging" are the same section, so a duplicate setting under the second spelling is an error, not a separate value.',
  },
  seo: {
    title: 'appsettings.json Validator: Free Online .NET Config Checker | ToolBox4Devs',
    description:
      'Validate ASP.NET Core appsettings.json online: syntax with comments, duplicate keys, log levels and secrets. Format it or export keys as environment variables.',
  },
  guide: {
    sections: [
      {
        heading: 'What does the appsettings.json validator check?',
        paragraphs: [
          'ASP.NET Core loads appsettings.json with the JSON configuration provider, which is more lenient than strict JSON: it allows comments and trailing commas. It then **flattens** the file into keys such as `Logging:LogLevel:Default`, and these keys are case-insensitive. That is why a file can be valid JSON and still fail at startup: two keys that differ only in case flatten to the same path, and .NET throws "A duplicate key was found". The validator parses the file the same way and reports the line of each problem.',
          'Beyond syntax it checks values that .NET only rejects when they are used. A log level must be one of Trace, Debug, Information, Warning, Error, Critical or None, so "Info" breaks logging. Kestrel endpoint URLs must start with http:// or https://. Keys named Password, Secret, ApiKey or Token, and connection strings containing a password, are flagged because they should live in user secrets, environment variables or a vault. For plain JSON use the [JSON Formatter](/json-formatter); to audit .env files use the [.env Auditor](/env-auditor).',
        ],
        table: {
          head: ['Severity', 'Examples'],
          rows: [
            ['Error', 'Syntax error, duplicate key, unknown log level such as "Info", Kestrel URL without http(s)://'],
            ['Warning', 'Two spellings of one section, empty key, password or token in the file'],
            ['Note', 'Key containing ":", null value, AllowedHosts set to "*"'],
          ],
        },
      },
    ],
    steps: [
      { name: 'Paste your settings', text: 'Paste appsettings.json or an environment file such as appsettings.Development.json. Comments and trailing commas are fine.' },
      { name: 'Read the findings', text: 'Errors, warnings and notes are listed with their line number and configuration key.' },
      { name: 'Fix and re-check', text: 'Edit the input; the report updates as you type until it says .NET can load the file.' },
      { name: 'Export the result', text: 'Copy the formatted JSON, the environment variables (with __ instead of :) or the flat list of keys.' },
    ],
    faqs: [
      {
        question: 'Can appsettings.json contain comments?',
        answer:
          'Yes. The .NET JSON configuration provider accepts // and /* */ comments and trailing commas. This validator accepts them too; the formatted output is standard JSON without the comments.',
      },
      {
        question: 'Why does .NET say "A duplicate key was found"?',
        answer:
          'Configuration keys are case-insensitive and nested objects are flattened with colons, so "Logging": { "LogLevel": … } and "logging": { "LogLevel": … } produce the same keys. Merge the two sections into one.',
      },
      {
        question: 'How do I override appsettings.json with environment variables?',
        answer:
          'Replace each colon with a double underscore: Logging:LogLevel:Default becomes Logging__LogLevel__Default. The "Environment variables" output lists every key in that form.',
      },
      {
        question: 'Which log level names are valid?',
        answer:
          'Trace, Debug, Information, Warning, Error, Critical and None (any letter case), or the numbers 0 to 6. Short names such as Info or Warn are not recognised and cause an error when logging starts.',
      },
    ],
    example: {
      title: 'Check a file with a wrong log level and a section written twice.',
      input: `{
  "Logging": {
    "LogLevel": {
      "Default": "Info"
    }
  },
  "logging": { "LogLevel": { "Default": "Warning" } }
}`,
      output: `Error (line 4): "Info" is not a log level, so the app fails at startup. Use one of: Trace, Debug, Information, Warning, Error, Critical, None.
Error (line 7): Duplicate key "Logging:LogLevel:Default" (also on line 4). Keys are case-insensitive, and .NET fails to load the file with "A duplicate key was found".
Warning (line 7): "logging" and "Logging" are the same section (keys are case-insensitive); their settings are merged into one.`,
      inputLabel: 'appsettings.json',
      outputLabel: 'Findings',
    },
  },
}
