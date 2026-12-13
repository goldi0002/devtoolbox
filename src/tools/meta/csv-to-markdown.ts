import { lazy } from "react";
import type { ToolMeta } from "../tool-meta";

export const CSV_TO_MARKDOWN_META: ToolMeta = {
    slug: 'csv-to-markdown',
    name: 'CSV to Markdown',
    description: 'Convert CSV or TSV data into a well-formatted Markdown table instantly.',
    category: 'text-tools',
    tag: 'text',
    toolComponent: lazy(() => import('../../components/tools/text-tools/CsvToMarkdown')),
    keywords: [
        'csv to markdown',
        'tsv to markdown',
        'csv to md',
        'markdown table generator',
        'csv to table',
        'convert csv to markdown'
    ],
    about: {
        summary: 'CSV to Markdown converts comma- or tab-separated data into a Markdown pipe table that renders on GitHub, GitLab, Notion, Obsidian and most documentation sites. Paste rows exported from Excel, Google Sheets or a database query, and get a table you can drop straight into a README, pull request, issue or wiki page.',
        useCases: ['Creating tables for GitHub READMEs', 'Formatting data for Markdown documentation'],
        features: ['Support for headers', 'Handles CSV and TSV formats']
    },
    isNew: true,
    status: 'stable',
    guide: {
      sections: [
        {
          "heading": "How does a Markdown table work?",
          "paragraphs": [
            "A Markdown table is a header row, a separator row of dashes, and one line per data row, with cells separated by pipes: `| name | age |`, then `| --- | --- |`, then the rows. Colons in the separator set the alignment: `:---` for left, `:---:` for centred and `---:` for right.",
            "Markdown tables cannot merge cells or hold line breaks, and a pipe inside a cell has to be escaped as `\\|`. To go the other way, from a table in a README back to data, use [Markdown Table to JSON](/markdown-table-to-json); for big spreadsheets, open them in the [Large CSV Viewer](/csv-txt-viewer)."
          ]
        }
      ],
      "steps": [
        {
          "name": "Paste CSV or TSV",
          "text": "Paste comma- or tab-separated data into CSV / TSV Input."
        },
        {
          "name": "Set the header option",
          "text": "Leave First row is header ticked to use the first row as column names, or untick it to add an empty header row."
        },
        {
          "name": "Click Convert",
          "text": "Click Convert to build the table. The result appears in output.md."
        },
        {
          "name": "Use the Markdown",
          "text": "Copy the table into a README, issue or document."
        }
      ],
      "faqs": [
        {
          "question": "Are quoted fields supported?",
          "answer": "Yes. Fields are parsed with PapaParse, so a comma inside quotes stays in the same cell."
        },
        {
          "question": "Are pipe characters escaped?",
          "answer": "No. A | inside a cell is written as-is, which can break the Markdown table."
        },
        {
          "question": "What happens with rows of different lengths?",
          "answer": "The number of columns comes from the first row. Other rows are written as they are, so a row with a different number of cells can misalign the table."
        },
        {
          "question": "Is my data uploaded?",
          "answer": "No. The conversion runs in your browser."
        }
      ],
      "example": {
        "title": "Turn a three-column CSV into a Markdown table.",
        "input": "name,age,city\nAlice,28,New York",
        "output": "| name | age | city |\n| --- | --- | --- |\n| Alice | 28 | New York |",
        "inputLabel": "CSV / TSV Input",
        "outputLabel": "output.md"
      }
    },
    seo: {
        title: 'CSV to Markdown: Free Online CSV to Markdown Table Converter | ToolBox4Devs',
        description: 'Convert CSV or TSV data into a clean, aligned Markdown table for GitHub READMEs, issues and docs, with the first row as the header. Free, runs in your browser.',
    },
}
