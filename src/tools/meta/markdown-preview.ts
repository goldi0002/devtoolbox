import { lazy } from "react";
import type { ToolMeta } from "../tool-meta";
export const MARKDOWN_PREVIEW_META: ToolMeta = {
    slug: 'markdown-preview',
    name: 'Markdown Preview',
    description: 'Write Markdown on the left and see a live preview on the right.',
    category: 'web-tools',
    tag: 'web',
    keywords: ['markdown', 'preview', 'render', 'format', 'md'],
    toolComponent: lazy(() => import('../../components/tools/web-tools/MarkdownPreview')),
    about: {
        summary:
            'Markdown Preview renders your Markdown text into formatted HTML in real time. As you write Markdown syntax on the left, you see a live preview of how it will look when rendered — perfect for writing README files, documentation, or any Markdown content.',
        useCases: [
            'Writing and previewing README.md files for GitHub projects',
            'Creating documentation with headings, lists, code blocks, and more',
            'Drafting blog posts or articles in Markdown format',
            'Learning Markdown syntax with instant visual feedback',
            'Testing how different Markdown features render before using them in production',
        ],
        features: [
            'Live preview updates as you type your Markdown text',
            'Supports all standard Markdown syntax — headings, lists, links, images, code blocks, etc.',
            'Renders GitHub Flavored Markdown features like task lists and tables',
            'Copy the rendered HTML output with one click',
        ],
        tip: 'Use the preview to check how your Markdown will render on platforms like GitHub — especially for complex elements like tables or nested lists.',
    },
    guide: {
      sections: [
        {
          "heading": "Markdown syntax at a glance",
          "paragraphs": [
            "Markdown is plain text with a few conventions that turn into HTML: `#` to `######` for headings, `**bold**` and `*italic*`, `-` or `1.` for lists, `[text](https://example.com)` for links, `![alt](image.png)` for images, `>` for quotes, backticks for inline code and three backticks for a code block. GitHub Flavored Markdown adds pipe tables, task lists and strikethrough.",
            "Different sites render some details differently, so preview the text before you publish it. To get the HTML source rather than a preview, use [Markdown to HTML](/markdown-to-html); to build a table from spreadsheet data, use [CSV to Markdown](/csv-to-markdown)."
          ]
        }
      ],
      "steps": [
        {
          "name": "Write Markdown",
          "text": "Type Markdown in the Markdown input box."
        },
        {
          "name": "Check the preview",
          "text": "The preview updates as you type, so you can see headings, lists, links and tables."
        },
        {
          "name": "Test tables and links",
          "text": "Check that tables and links render the way you expect before you publish."
        },
        {
          "name": "Compare with your platform",
          "text": "Preview the same Markdown where it will be shown, because some platforms differ slightly."
        }
      ],
      "faqs": [
        {
          "question": "Is raw HTML rendered?",
          "answer": "No. HTML typed into the input is escaped, so it appears as text rather than as markup."
        },
        {
          "question": "Are unsafe links blocked?",
          "answer": "Yes. Links and images with unsafe addresses are not turned into live links or images."
        },
        {
          "question": "Does it support GitHub Flavored Markdown?",
          "answer": "It renders GFM tables, as well as the standard Markdown syntax."
        },
        {
          "question": "Is my Markdown sent anywhere?",
          "answer": "No. The rendering runs in your browser."
        }
      ],
      "example": {
        "title": "Render a heading that contains bold text.",
        "input": "# Hello **world**",
        "output": "<h1>Hello <strong>world</strong></h1>",
        "inputLabel": "Markdown",
        "outputLabel": "Rendered HTML"
      }
    },
    addedAt: '2026-03-17',
    complexity: 'simple',
    featured: false,
    isNew: true,
    status: 'stable',
    seo: {
        title: 'Markdown Preview: Free Online Markdown Editor & Viewer | ToolBox4Devs',
        description: 'Write Markdown and see a live preview with GitHub Flavored Markdown tables, task lists and code blocks, then copy the rendered HTML. Free, runs in your browser.',
        extraKeywords: [
            'markdown preview',
            'markdown renderer',
            'live markdown preview',
            'markdown editor with preview',
            'markdown to html preview',
            'github markdown preview',
            'markdown live preview online',
            'markdown preview tool',
            'markdown previewer online',
            'markdown previewer',
            'markdown preview online',
            'markdown previewer free',
            'markdown previewer tool',
            'markdown previewer online free',
            'markdown previewer online tool',
            'markdown previewer online free tool',
            'markdown previewer online free tool with live preview',
        ],
    },
}