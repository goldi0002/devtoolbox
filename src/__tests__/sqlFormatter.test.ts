import { describe, it, expect } from 'vitest'
import {
  DEFAULT_FORMAT_OPTIONS,
  MAX_SQL_CHARS,
  SAMPLE_SQLS,
  extractLiterals,
  formatSql,
  formatSqlText,
  minifySqlText,
  tokenizeSql,
} from '../utils/sqlFormatter'

const fmt = (sql: string, o = {}) => formatSqlText(sql, o).text

describe('formatSqlText layout', () => {
  it('puts clauses and select items on their own lines', () => {
    expect(fmt('select id, name from users u where u.id = 1 order by name')).toBe(
      'SELECT\n  id,\n  name\nFROM users u\nWHERE u.id = 1\nORDER BY name',
    )
  })

  it('breaks AND / OR but not the AND of BETWEEN, and can be switched off', () => {
    const sql = "select a from t where x between 1 and 5 and y = 'z' or w = 2"
    expect(fmt(sql)).toBe("SELECT a\nFROM t\nWHERE x BETWEEN 1 AND 5\n  AND y = 'z'\n  OR w = 2")
    expect(fmt(sql, { breakLogic: false })).toBe("SELECT a\nFROM t\nWHERE x BETWEEN 1 AND 5 AND y = 'z' OR w = 2")
  })

  it('indents subqueries and CTEs', () => {
    const out = fmt('with r as (select a from t) select x from r where x > (select max(a) from r)')
    expect(out).toBe(
      ['WITH r AS (', '  SELECT a', '  FROM t', ')', 'SELECT x', 'FROM r', 'WHERE x > (', '  SELECT max(a)', '  FROM r', ')'].join('\n'),
    )
  })

  it('splits multiple statements with a blank line and counts them', () => {
    const r = formatSqlText('select 1; select 2;')
    expect(r.text).toBe('SELECT 1;\n\nSELECT 2;')
    expect(r.statements).toBe(2)
    expect(r.lines).toBe(3)
  })

  it('lists CREATE TABLE columns one per line', () => {
    expect(fmt('create table t (id int primary key, name text not null)')).toBe(
      'CREATE TABLE t (\n  id int PRIMARY KEY,\n  name text NOT NULL\n)',
    )
  })

  it('supports tabs and indent sizes', () => {
    expect(fmt('select a, b from t', { useTabs: true })).toBe('SELECT\n\ta,\n\tb\nFROM t')
    expect(fmt('select a, b from t', { indentSize: 4 })).toBe('SELECT\n    a,\n    b\nFROM t')
  })

  it('applies keyword case modes without touching identifiers', () => {
    const sql = 'Select Name From users Where users.order = 1 and "End" = 2'
    expect(fmt(sql, { keywordCase: 'lower' })).toContain('select Name\nfrom users\nwhere users.order = 1\n  and "End" = 2')
    expect(fmt(sql, { keywordCase: 'upper' })).toContain('SELECT Name\nFROM users\nWHERE users.order = 1\n  AND "End" = 2')
    expect(fmt(sql, { keywordCase: 'preserve' })).toContain('Select Name\nFrom users\nWhere users.order = 1\n  and "End" = 2')
  })

  it('keeps a column called key or by and left() as they are', () => {
    expect(fmt('select left(name, 2), key from t')).toContain('left(name, 2)')
    expect(fmt('select key, by from t')).toContain('key,')
  })

  it('does not break IS DISTINCT FROM or EXTRACT(.. FROM ..)', () => {
    expect(fmt('select extract(year from d) from t where a is distinct from b')).toBe(
      'SELECT extract(year FROM d)\nFROM t\nWHERE a IS DISTINCT FROM b',
    )
  })

  it('returns an empty result for blank input and refuses huge input', () => {
    expect(formatSqlText('  \n ').text).toBe('')
    const big = formatSqlText('a'.repeat(MAX_SQL_CHARS + 1))
    expect(big.tooLarge).toBe(true)
    expect(big.text).toBe('')
    expect(minifySqlText('a'.repeat(MAX_SQL_CHARS + 1)).tooLarge).toBe(true)
  })

  it('formats a large but allowed input quickly', () => {
    const sql = 'select a, b from t where x = 1 and y = 2;\n'.repeat(15000)
    const start = Date.now()
    const r = formatSqlText(sql)
    expect(r.statements).toBe(15000)
    expect(Date.now() - start).toBeLessThan(5000)
  })

  it('is stable: formatting the output again changes nothing', () => {
    for (const s of SAMPLE_SQLS) {
      const once = fmt(s.sql)
      expect(fmt(once)).toBe(once)
    }
  })
})

describe('string literals and comments are never altered', () => {
  const tricky = [
    "select 'select * from t where a and b' as q, \"order by\" from `from` where x = 'it''s  -- not a comment'",
    "select E'tab\\t\\'select\\' ', N'Ünï  and  or', $$ select  1 -- x\n from  y $$, $tag$ from $tag$ from t",
    "select '/* not a comment */' from t -- real comment with 'quote\nwhere a = 1",
    "select [order], [from table] from [dbo].[group by] where a = 'x  y'",
    "select 'a;b' ; select '--' ;",
  ]

  it.each(tricky)('keeps every literal byte for byte: %s', (sql) => {
    const literals = extractLiterals(sql)
    expect(literals.length).toBeGreaterThan(0)
    for (const mode of ['upper', 'lower', 'preserve'] as const) {
      for (const useTabs of [false, true]) {
        const r = formatSqlText(sql, { keywordCase: mode, useTabs })
        expect(r.unchanged).toBe(false)
        expect(extractLiterals(r.text)).toEqual(literals)
      }
    }
    const m = minifySqlText(sql)
    expect(m.unchanged).toBe(false)
    expect(extractLiterals(m.text)).toEqual(literals)
  })

  it('does not uppercase or break keywords inside strings', () => {
    expect(fmt("select 'from where select' from t")).toBe("SELECT 'from where select'\nFROM t")
  })

  it('does not mistake -- or /* inside strings for comments when minifying', () => {
    expect(minifySqlText("select '-- x', '/* y */' from t -- gone").text).toBe("select '-- x', '/* y */' from t")
  })

  it('keeps comments when formatting and puts a trailing semicolon after a line comment on its own line', () => {
    expect(fmt('-- head\nselect a -- why\nfrom t -- last')).toBe('-- head\nSELECT a -- why\nFROM t -- last')
    expect(fmt('select 1 -- c\n;')).toBe('SELECT 1 -- c\n;')
  })

  it('keeps same-line comments after select items next to their item', () => {
    expect(fmt('select a, -- first\n b from t')).toBe('SELECT\n  a, -- first\n  b\nFROM t')
  })

  it('treats an unterminated string as one literal and warns', () => {
    const r = formatSqlText("select 'oops from t")
    expect(r.text).toBe("SELECT 'oops from t")
    expect(r.warnings.join(' ')).toMatch(/Unterminated string/)
  })

  it('warns about unbalanced parentheses but still formats', () => {
    const r = formatSqlText('select (a from t')
    expect(r.warnings.join(' ')).toMatch(/Unbalanced parentheses/)
    expect(r.text).toContain('FROM')
  })
})

describe('minifySqlText', () => {
  it('strips comments, keeps hints and never glues neighbours together', () => {
    expect(minifySqlText('select/*x*/a from\n\n t /*+ INDEX(t i) */ -- tail').text).toBe('select a from t /*+ INDEX(t i) */')
  })

  it('reports statement count and lines', () => {
    const r = minifySqlText('select 1;\nselect 2;')
    expect(r.text).toBe('select 1; select 2;')
    expect(r.statements).toBe(2)
    expect(r.lines).toBe(1)
  })
})

describe('tokenizer', () => {
  it('splits words, strings, operators and params', () => {
    expect(tokenizeSql('a::int >= $1 and b = :name').map((t) => t.type)).toEqual([
      'word', 'op', 'word', 'op', 'param', 'word', 'word', 'op', 'param',
    ])
  })
})

describe('defaults', () => {
  it('match the legacy formatSql wrapper', () => {
    expect(formatSql('select a from t', true, 2)).toBe(fmt('select a from t', DEFAULT_FORMAT_OPTIONS))
  })
})
