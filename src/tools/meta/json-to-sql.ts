import { lazy } from "react"
import { ToolMeta } from "../tool-meta"

export const JSON_TO_SQL_META: ToolMeta = {
  slug: 'json-to-sql',
  name: 'JSON to SQL Schema & Query Converter',
  category: 'data-tools',
  tag: 'SQL',
  description: 'Convert JSON objects and arrays into SQL CREATE TABLE and INSERT INTO statements with automatic data type detection and multi-dialect support.',
  keywords: ['json to sql', 'json to create table', 'json to insert', 'sql generator', 'json to postgres', 'json to mysql', 'json to sqlite'],
  status: 'stable',
  isNew: true,
  toolComponent: lazy(() => import('../../components/tools/data-tools/JsonToSql')),
  seo: {
    title: 'JSON to SQL Converter: Free Online JSON to SQL INSERT Tool | ToolBox4Devs',
    description: 'Convert JSON to SQL CREATE TABLE and INSERT statements for PostgreSQL, MySQL, SQLite, SQL Server and Oracle, with column types inferred from your data.',
    extraKeywords: ['json to ddl', 'sql insert generator', 'json to sql table', 'database schema from json', 'sql batch insert'],
  },
  about: {
    summary: 'The JSON to SQL Converter turns a JSON array of objects (or a single object) into a CREATE TABLE statement and INSERT statements for PostgreSQL, MySQL, SQLite, SQL Server or Oracle, with column types inferred from every row.',
    useCases: [
      'Bootstrapping database tables and test seed data from API JSON responses',
      'Migrating NoSQL documents or JSON dumps into relational databases (PostgreSQL, MySQL, SQLite, SQL Server)',
      'Generating mock data INSERT scripts for integration tests',
      'Creating database schemas with automatically inferred column types'
    ],
    features: [
      'Dialect switch for PostgreSQL, MySQL, SQLite, SQL Server and Oracle with matching identifier quoting, types, boolean and timestamp literals',
      'Column types inferred from every row (INTEGER, BIGINT, floating point, BOOLEAN, timestamp, text, JSON), shown in a table beside the script',
      'Text values are escaped per dialect: quotes doubled, backslashes doubled for MySQL, N prefix for SQL Server',
      'Options for CREATE TABLE, INSERT, DROP TABLE, a transaction wrapper, batched multi-row INSERTs (500 rows each) and snake-case names',
      'Row, column, statement and size counts, line and column of JSON errors, copy and .sql download',
      'Inputs over 5 MB are refused instead of freezing the tab'
    ],
    notes: [
      'A column named id is only marked PRIMARY KEY when every row has a unique value for it',
      'Mixed types in one column (for example numbers and strings) are stored as text so no value is lost',
      'All transformations execute 100% locally in browser memory'
    ],
    tip: 'Keep Batch inserts on for large arrays: rows are grouped 500 per INSERT, which loads much faster than one statement per row.'
  },
  guide: {
    "steps": [
      {
        "name": "Paste JSON records",
        "text": "Paste a JSON array of objects, or a single object, into JSON input. Upload a .json file or use Load sample to try it."
      },
      {
        "name": "Pick the dialect and table name",
        "text": "Choose PostgreSQL, MySQL, SQLite, SQL Server or Oracle, and enter a table name. The SQL and the inferred column types update as you type."
      },
      {
        "name": "Choose what to include",
        "text": "Turn CREATE TABLE, INSERT, DROP TABLE, Transaction, Batch inserts and Snake-case names on or off."
      },
      {
        "name": "Copy or download the SQL",
        "text": "Copy the script from the output panel, or use Download .sql to save it as table.dialect.sql."
      }
    ],
    "faqs": [
      {
        "question": "How are column types chosen?",
        "answer": "The type comes from all values of a column. Whole numbers become integers (BIGINT past 32 bits), a mix of whole and decimal numbers becomes a floating point type, valid ISO date-times become timestamp types, and strings longer than 255 characters become text types. Columns that mix JSON types, such as numbers and strings, are stored as text. Columns that are only null get a text type."
      },
      {
        "question": "Which column becomes the primary key?",
        "answer": "A column named id, in any letter case, is marked PRIMARY KEY only if every row has a unique, non-null value and its type can be a key. Otherwise no key is written and a note explains why."
      },
      {
        "question": "How are special characters escaped?",
        "answer": "Single quotes in text are doubled. For MySQL, backslashes are doubled too, and SQL Server strings get the N prefix. Identifiers are quoted with the dialect's quote character, which is doubled if the name contains it. NUL characters cannot be stored in string literals and are removed, with a note. Objects and arrays are stored as JSON text."
      },
      {
        "question": "Why are Oracle inserts not batched?",
        "answer": "Oracle versions before 23ai do not accept multi-row VALUES, so the Batch inserts option is skipped and each record gets its own INSERT. Oracle scripts also have no BEGIN line, because Oracle starts a transaction on its own."
      },
      {
        "question": "What happens to timestamps?",
        "answer": "PostgreSQL and SQLite keep the text as written. For MySQL, SQL Server and Oracle, timestamps are converted to UTC with millisecond precision and no zone suffix, which those databases accept without extra settings."
      },
      {
        "question": "Is my data sent anywhere?",
        "answer": "No. The SQL is generated in your browser and nothing is executed against a database. Review the script before you run it."
      }
    ],
    "example": {
      "title": "Generate a PostgreSQL table and insert statement with the default options.",
      "input": "[{ \"id\": 1, \"email\": \"ada@example.com\" }]",
      "output": "BEGIN;\n\nDROP TABLE IF EXISTS \"users\";\n\nCREATE TABLE \"users\" (\n  \"id\" INTEGER PRIMARY KEY,\n  \"email\" VARCHAR(255)\n);\n\nINSERT INTO \"users\" (\"id\", \"email\") VALUES\n  (1, 'ada@example.com');\n\nCOMMIT;",
      "inputLabel": "JSON input",
      "outputLabel": "SQL"
    }
  },
}
