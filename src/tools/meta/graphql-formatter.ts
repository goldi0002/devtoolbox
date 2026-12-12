import { lazy } from "react"
import type { ToolMeta } from "../tool-meta"

export const GRAPHQL_FORMATTER_META: ToolMeta = {
  slug: 'graphql-formatter',
  name: 'GraphQL Query Formatter',
  description: 'Format, prettify, validate, and minify GraphQL queries, mutations, and schemas online with custom indentation.',
  category: 'web-tools',
  tag: 'graphql',
  toolComponent: lazy(() => import('../../components/tools/web-tools/GraphqlFormatter')),
  keywords: [
    'graphql formatter',
    'graphql prettifier',
    'graphql validator',
    'format graphql query',
    'minify graphql',
    'graphql query beautifier',
    'graphql schema formatter',
  ],
  about: {
    summary:
      'GraphQL Query Formatter cleans up messy GraphQL queries, mutations, and subscriptions into properly indented, structured code blocks. It validates matching braces/parentheses and generates minified query strings suitable for HTTP GET/POST payloads.',
    useCases: [
      'Formatting minified GraphQL queries copied from browser network logs or GraphiQL',
      'Minifying GraphQL queries to send inside JSON request bodies (`{"query": "..."}`)',
      'Checking for syntax errors like unclosed selections or missing braces',
      'Standardizing GraphQL query indentation before committing to git repos',
    ],
    features: [
      'Beautify queries with 2 or 4 space indentation',
      'Minify query strings into a single line for compact network payloads',
      'Structural syntax validation detecting unbalanced braces and parentheses',
      'Instant client-side formatting with zero server roundtrips',
    ],
    tip: 'Copy minified queries directly into cURL or Postman POST request bodies under the "query" string field!',
  },
  guide: {
    sections: [
      {
        "heading": "When should I minify a GraphQL query?",
        "paragraphs": [
          "A GraphQL request over HTTP is usually a POST with a JSON body such as `{\"query\": \"...\", \"variables\": {...}}`. Whitespace and commas in a query carry no meaning, so a minified query works exactly like the formatted one while making request bodies and GET URLs shorter. Keep the formatted version in your code and tools, where people read it.",
          "Pass changing values as variables (`query ($id: ID!) { user(id: $id) { name } }`) instead of pasting them into the query text. Format the JSON variables or a response with the [JSON Formatter](/json-formatter), and turn a captured request into code with [cURL to Code](/curl-converter)."
        ]
      }
    ],
    "steps": [
      {
        "name": "Paste a query",
        "text": "Paste a query, mutation or schema into Raw GraphQL Query Input, or pick a Sample Queries preset."
      },
      {
        "name": "Choose indentation",
        "text": "Select 2 Spaces or 4 Spaces in the Indent menu."
      },
      {
        "name": "Read the prettified query",
        "text": "Prettified GraphQL Query updates as you type."
      },
      {
        "name": "Copy the minified query",
        "text": "Use the Minified Query (For HTTP Requests) line as the query value in a JSON request body."
      }
    ],
    "faqs": [
      {
        "question": "What does the formatter check?",
        "answer": "Only that braces { } and parentheses ( ) are balanced. It does not check the query against a schema or validate field names."
      },
      {
        "question": "What happens to comments?",
        "answer": "Text from # to the end of a line is removed from the formatted and minified output."
      },
      {
        "question": "Is the query sent to a server?",
        "answer": "No. Formatting and minifying happen in your browser."
      }
    ],
    "example": {
      "title": "Minify a query for an HTTP request.",
      "input": "query { user { id name } }",
      "output": "query{user{id name}}",
      "inputLabel": "GraphQL query",
      "outputLabel": "Minified query"
    }
  },
  addedAt: '2026-07-26',
  complexity: 'simple',
  featured: true,
  isNew: true,
  status: 'stable',
  seo: {
    description: 'Format and beautify GraphQL queries, mutations and fragments with 2 or 4 space indents, or minify them to one line for HTTP requests. Runs in your browser.',
    extraKeywords: [
      'graphql query formatter online',
      'graphql prettifier free',
      'minify graphql query online',
      'format graphql query online',
    ],
    title: 'GraphQL Formatter: Free Online GraphQL Query Beautifier | ToolBox4Devs',
  }
}
