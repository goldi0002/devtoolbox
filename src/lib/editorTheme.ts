import { EditorView } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

/**
 * Editor chrome and syntax colours driven by CSS variables, so every code
 * editor follows the active app theme (the `--syn-*` values live in global.css).
 */
const chrome = EditorView.theme({
  '&': { backgroundColor: 'transparent', color: 'rgb(var(--color-bright-rgb))', height: '100%' },
  '.cm-content': { caretColor: 'rgb(var(--color-accent-rgb))', padding: '10px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'rgb(var(--color-accent-rgb))' },
  '&.cm-focused': { outline: 'none' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'rgb(var(--color-subtle-rgb))', border: 'none' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'rgb(var(--color-border-rgb) / 0.35)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'rgb(var(--color-accent-rgb) / 0.22) !important',
  },
  '.cm-foldPlaceholder': { backgroundColor: 'rgb(var(--color-border-rgb))', border: 'none', color: 'rgb(var(--color-dim-rgb))' },
})

const highlight = HighlightStyle.define([
  { tag: [t.propertyName, t.attributeName], color: 'var(--syn-key)', fontStyle: 'italic' },
  { tag: [t.string, t.special(t.string)], color: 'var(--syn-string)' },
  { tag: [t.number, t.integer, t.float], color: 'var(--syn-number)' },
  { tag: [t.bool, t.null, t.atom, t.keyword], color: 'var(--syn-keyword)', fontStyle: 'italic' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--syn-comment)' },
  { tag: [t.tagName, t.typeName, t.className], color: 'var(--syn-key)' },
  { tag: [t.function(t.variableName), t.definition(t.variableName)], color: 'var(--syn-fn)' },
  { tag: [t.punctuation, t.bracket, t.separator, t.operator], color: 'rgb(var(--color-dim-rgb))' },
])

/** Syntax colours alone, for editors that bring their own chrome. */
export const appSyntaxHighlighting = syntaxHighlighting(highlight)

export const appEditorTheme = [chrome, appSyntaxHighlighting]
