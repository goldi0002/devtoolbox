import { describe, expect, it } from 'vitest'
import {
  BATCH_SIZE,
  DEFAULT_OPTIONS,
  MAX_INPUT_BYTES,
  SAMPLE_JSON,
  downloadName,
  generateSql,
  isTimestampString,
  normalizeIdentifier,
  quoteIdentifier,
  quoteString,
  type SqlDialect,
  type SqlOptions,
} from '../utils/jsonToSql'

const DIALECTS: SqlDialect[] = ['postgres', 'mysql', 'sqlite', 'sqlserver', 'oracle']

function run(json: string, over: Partial<SqlOptions> = {}) {
  const result = generateSql(json, { ...DEFAULT_OPTIONS, transaction: false, includeDrop: false, ...over })
  if (result.ok !== true) throw new Error(`expected ok, got ${JSON.stringify(result)}`)
  return result
}

function fail(json: string, over: Partial<SqlOptions> = {}) {
  const result = generateSql(json, { ...DEFAULT_OPTIONS, ...over })
  if (result.ok !== false) throw new Error(`expected failure, got ${JSON.stringify(result)}`)
  return result.error
}

describe('quoteString', () => {
  it('doubles single quotes in every dialect', () => {
    for (const d of DIALECTS) {
      expect(quoteString("O'Brien", d)).toMatch(/'O''Brien'$/)
      expect(quoteString("'; DROP TABLE users; --", d)).toMatch(/^N?'''; DROP TABLE users; --'$/)
      expect(quoteString("''", d)).toMatch(/^N?''''''$/)
    }
  })

  it('doubles backslashes only for MySQL', () => {
    expect(quoteString('C:\\dir\\file', 'mysql')).toBe("'C:\\\\dir\\\\file'")
    expect(quoteString("\\'", 'mysql')).toBe("'\\\\'''")
    expect(quoteString('C:\\dir', 'postgres')).toBe("'C:\\dir'")
    expect(quoteString('C:\\dir', 'sqlite')).toBe("'C:\\dir'")
    expect(quoteString('C:\\dir', 'oracle')).toBe("'C:\\dir'")
  })

  it('uses the N prefix for SQL Server so Unicode survives', () => {
    expect(quoteString('héllo 日本', 'sqlserver')).toBe("N'héllo 日本'")
    expect(quoteString('x', 'postgres')).toBe("'x'")
  })

  it('keeps newlines, tabs and emoji as they are and removes NUL characters with a count', () => {
    expect(quoteString('a\nb\tc 😀', 'postgres')).toBe("'a\nb\tc 😀'")
    const ctx = { nulRemoved: 0 }
    expect(quoteString('a\0b\0', 'postgres', ctx)).toBe("'ab'")
    expect(ctx.nulRemoved).toBe(2)
  })
})

describe('identifiers', () => {
  it('quotes per dialect and doubles the closing quote', () => {
    expect(quoteIdentifier('a"b', 'postgres')).toBe('"a""b"')
    expect(quoteIdentifier('a"b', 'sqlite')).toBe('"a""b"')
    expect(quoteIdentifier('a"b', 'oracle')).toBe('"a""b"')
    expect(quoteIdentifier('a`b', 'mysql')).toBe('`a``b`')
    expect(quoteIdentifier('a]b[', 'sqlserver')).toBe('[a]]b[]')
  })

  it('normalizes names to lowercase with underscores and never returns an empty name', () => {
    expect(normalizeIdentifier('First Name')).toBe('first_name')
    expect(normalizeIdentifier('a-b.c')).toBe('a_b_c')
    expect(normalizeIdentifier('Café')).toBe('café')
    expect(normalizeIdentifier('  ')).toBe('col')
    expect(normalizeIdentifier('')).toBe('col')
  })

  it('cannot be broken out of by a hostile key', () => {
    const r = run('[{"x\\"; DROP TABLE t; --": 1}]', { normalizeNames: false })
    expect(r.sql).toContain('"x""; DROP TABLE t; --" INTEGER')
    const n = run('[{"x\\"; DROP TABLE t; --": 1}]')
    expect(n.sql).not.toContain('"; DROP')
  })

  it('keeps original names when normalization is off', () => {
    const r = run('[{"First Name": "Ada"}]', { normalizeNames: false, tableName: 'My Table' })
    expect(r.sql).toContain('CREATE TABLE "My Table" (\n  "First Name" VARCHAR(255)')
  })

  it('makes colliding column names unique', () => {
    const r = run('[{"A b": 1, "a_b": 2, "A-B": 3}]')
    expect(r.columns.map((c) => c.name)).toEqual(['a_b', 'a_b_2', 'a_b_3'])
    const raw = run('[{"Name": 1, "name": 2}]', { normalizeNames: false })
    expect(raw.columns.map((c) => c.name)).toEqual(['Name', 'name_2'])
  })
})

describe('type inference', () => {
  it('looks at every row, not only the first', () => {
    const r = run('[{"n": 1}, {"n": 2.5}]')
    expect(r.columns[0].sqlType).toBe('DOUBLE PRECISION')
    const r2 = run('[{"n": null}, {"n": 7}]')
    expect(r2.columns[0].sqlType).toBe('INTEGER')
    expect(r2.columns[0].nullable).toBe(true)
  })

  it('picks BIGINT beyond 32 bits and a float type beyond 2^53', () => {
    expect(run('[{"n": 2147483648}]').columns[0].sqlType).toBe('BIGINT')
    expect(run('[{"n": 1e21}]').columns[0].sqlType).toBe('DOUBLE PRECISION')
    expect(run('[{"n": 5}]', { dialect: 'oracle' }).columns[0].sqlType).toBe('NUMBER(10)')
  })

  it('stores mixed types as text and keeps every value', () => {
    const r = run('[{"v": 1}, {"v": "x"}, {"v": true}, {"v": {"a": 1}}]')
    expect(r.columns[0].kind).toBe('text')
    expect(r.columns[0].mixed).toBe(true)
    expect(r.sql).toContain("('1'),\n  ('x'),\n  ('true'),\n  ('{\"a\":1}')")
    expect(r.notes.join(' ')).toContain('more than one JSON type')
  })

  it('uses a long text type once a value exceeds 255 characters', () => {
    const long = 'x'.repeat(256)
    expect(run(`[{"t": "${long}"}]`).columns[0].sqlType).toBe('TEXT')
    expect(run(`[{"t": "${long}"}]`, { dialect: 'mysql' }).columns[0].sqlType).toBe('LONGTEXT')
    expect(run(`[{"t": "${long}"}]`, { dialect: 'sqlserver' }).columns[0].sqlType).toBe('NVARCHAR(MAX)')
    expect(run(`[{"t": "${'x'.repeat(255)}"}]`).columns[0].sqlType).toBe('VARCHAR(255)')
  })

  it('treats objects and arrays as JSON columns per dialect', () => {
    const json = '[{"o": {"a": 1}, "l": [1, 2]}]'
    expect(run(json).columns.map((c) => c.sqlType)).toEqual(['JSONB', 'JSONB'])
    expect(run(json, { dialect: 'mysql' }).columns[0].sqlType).toBe('JSON')
    expect(run(json, { dialect: 'sqlite' }).columns[0].sqlType).toBe('TEXT')
    expect(run(json, { dialect: 'oracle' }).columns[0].sqlType).toBe('CLOB')
  })

  it('only treats real ISO timestamps as timestamps', () => {
    expect(isTimestampString('2026-08-18T10:30:00Z')).toBe(true)
    expect(isTimestampString('2026-08-18 10:30:00.123+02:00')).toBe(true)
    expect(isTimestampString('2026-13-45T10:30:00Z')).toBe(false)
    expect(isTimestampString('2026-02-30T10:30:00Z')).toBe(false)
    expect(isTimestampString('2026-08-18')).toBe(false)
    expect(isTimestampString('hello')).toBe(false)
    expect(run('[{"d": "2026-02-30T10:30:00Z"}]').columns[0].kind).toBe('text')
    // One non-timestamp string makes the column plain text.
    expect(run('[{"d": "2026-08-18T10:30:00Z"}, {"d": "later"}]').columns[0].kind).toBe('text')
  })

  it('gives all-null and all-missing columns a text type', () => {
    const r = run('[{"a": 1, "b": null}, {"a": 2}]')
    expect(r.columns[1].kind).toBe('text')
    expect(r.columns[1].nullable).toBe(true)
    expect(r.columns[1].filled).toBe(0)
  })
})

describe('literals per dialect', () => {
  const json = '[{"b": true, "n": -0, "f": 1.5, "s": "it\'s", "z": null, "o": {"k": "it\'s"}}, {"b": false, "n": 2, "f": 2, "s": "x", "z": null, "o": null}]'

  it('writes booleans as TRUE/FALSE only where the type exists', () => {
    expect(run(json).sql).toContain('(TRUE,')
    expect(run(json, { dialect: 'mysql' }).sql).toContain('(TRUE,')
    for (const d of ['sqlite', 'sqlserver', 'oracle'] as const) {
      const sql = run(json, { dialect: d }).sql
      expect(sql).toContain('(1,')
      expect(sql).toContain('(0,')
      expect(sql).not.toContain('TRUE')
    }
  })

  it('escapes quotes inside JSON values and writes negative zero as 0', () => {
    const sql = run(json).sql
    expect(sql).toContain(`'{"k":"it''s"}'`)
    expect(sql).toContain('(TRUE, 0, 1.5, \'it\'\'s\', NULL,')
  })

  it('prefixes Unicode strings for SQL Server and doubles backslashes for MySQL in rows', () => {
    expect(run('[{"s": "日本\\\\x"}]', { dialect: 'sqlserver' }).sql).toContain("N'日本\\x'")
    expect(run('[{"s": "a\\\\b"}]', { dialect: 'mysql' }).sql).toContain("'a\\\\b'")
  })

  it('normalizes timestamps for MySQL, SQL Server and Oracle but not PostgreSQL or SQLite', () => {
    const j = '[{"t": "2026-08-18T10:30:00+02:00"}, {"t": "2026-08-18T10:30:00.123456Z"}]'
    expect(run(j).sql).toContain("('2026-08-18T10:30:00+02:00')")
    expect(run(j, { dialect: 'sqlite' }).sql).toContain("('2026-08-18T10:30:00+02:00')")
    for (const d of ['mysql', 'sqlserver'] as const) {
      const sql = run(j, { dialect: d }).sql
      expect(sql).toContain("('2026-08-18 08:30:00')")
      expect(sql).toContain("('2026-08-18 10:30:00.123')")
    }
    expect(run(j, { dialect: 'oracle' }).sql).toContain("TIMESTAMP '2026-08-18 08:30:00'")
  })

  it('handles rows with missing keys and inherited property names', () => {
    const r = run('[{"a": 1, "constructor": "c"}, {"a": 2}]')
    expect(r.sql).toContain('(1, \'c\'),\n  (2, NULL)')
    expect(run('[{"__proto__": 1}, {"x": 2}]').columns.map((c) => c.name)).toEqual(['__proto__', 'x'])
  })
})

describe('statement structure', () => {
  it('builds a CREATE TABLE and a batched INSERT for PostgreSQL', () => {
    const r = run('[{"id": 1, "email": "a@x.io"}, {"id": 2, "email": null}]', { includeDrop: true, transaction: true })
    expect(r.sql).toBe(
      [
        'BEGIN;',
        'DROP TABLE IF EXISTS "users";',
        'CREATE TABLE "users" (\n  "id" INTEGER PRIMARY KEY,\n  "email" VARCHAR(255)\n);',
        'INSERT INTO "users" ("id", "email") VALUES\n  (1, \'a@x.io\'),\n  (2, NULL);',
        'COMMIT;',
      ].join('\n\n') + '\n',
    )
    expect(r.stats).toMatchObject({ rows: 2, columns: 2, statements: 5 })
  })

  it('uses each dialect transaction syntax and quoting', () => {
    const opts = { includeDrop: true, transaction: true }
    const s = (d: SqlDialect) => run('[{"id": 1}]', { ...opts, dialect: d }).sql
    expect(s('mysql')).toMatch(/^START TRANSACTION;\n\nDROP TABLE IF EXISTS `users`;/)
    expect(s('sqlite')).toMatch(/^BEGIN;/)
    expect(s('sqlserver')).toMatch(/^BEGIN TRANSACTION;\n\nDROP TABLE IF EXISTS \[users\];/)
    // Oracle has no BEGIN statement; only COMMIT is written.
    expect(s('oracle')).not.toMatch(/BEGIN|START TRANSACTION/)
    expect(s('oracle')).toMatch(/COMMIT;\n$/)
  })

  it('writes one INSERT per row when batching is off or for Oracle', () => {
    const json = '[{"a": 1}, {"a": 2}]'
    expect(run(json, { batch: false }).sql).toContain('VALUES (1);\nINSERT INTO "users" ("a") VALUES (2);')
    expect(run(json, { dialect: 'oracle' }).sql).toContain('VALUES (1);\nINSERT INTO "users" ("a") VALUES (2);')
  })

  it('splits batches at the batch size', () => {
    const rows = Array.from({ length: BATCH_SIZE + 1 }, (_, i) => ({ a: i }))
    const r = run(JSON.stringify(rows))
    expect(r.sql.match(/^INSERT INTO/gm)).toHaveLength(2)
    expect(r.stats.statements).toBe(3)
  })

  it('can omit CREATE or INSERT, and refuses to output nothing', () => {
    const json = '[{"a": 1}]'
    expect(run(json, { includeCreate: false }).sql).not.toContain('CREATE')
    expect(run(json, { includeInsert: false }).sql).not.toContain('INSERT')
    expect(fail(json, { includeCreate: false, includeInsert: false }).message).toContain('Nothing to generate')
  })

  it('does not write DROP without CREATE', () => {
    expect(run('[{"a": 1}]', { includeCreate: false, includeDrop: true }).sql).not.toContain('DROP')
  })

  it('accepts a single object and a leading BOM, and defaults the table name', () => {
    expect(run('{"a": 1}').stats.rows).toBe(1)
    expect(run('\uFEFF{"a": 1}').stats.rows).toBe(1)
    expect(run('{"a": 1}', { tableName: '   ' }).table).toBe('records')
  })
})

describe('primary key', () => {
  it('marks a unique, complete id column', () => {
    expect(run('[{"ID": 1}, {"ID": 2}]').columns[0].primaryKey).toBe(true)
    expect(run('[{"id": "a"}, {"id": "b"}]').sql).toContain('"id" VARCHAR(255) PRIMARY KEY')
  })

  it('skips it when values repeat, are missing or cannot be a key, and explains why', () => {
    const dup = run('[{"id": 1}, {"id": 1}]')
    expect(dup.columns[0].primaryKey).toBe(false)
    expect(dup.notes.join(' ')).toContain('not unique')
    const missing = run('[{"id": 1}, {"x": 1}]')
    expect(missing.columns[0].primaryKey).toBe(false)
    expect(missing.notes.join(' ')).toContain('some rows have no value')
    const bool = run('[{"id": true}]')
    expect(bool.columns[0].primaryKey).toBe(false)
    expect(bool.notes.join(' ')).toContain('cannot be a key')
    expect(run('[{"id": null}]').sql).not.toContain('PRIMARY KEY')
  })

  it('marks at most one key even when two names normalize to id', () => {
    const r = run('[{"id": 1, "ID": 2}]')
    expect(r.columns.filter((c) => c.primaryKey)).toHaveLength(1)
  })
})

describe('errors', () => {
  it('reports empty input as empty', () => {
    expect(generateSql('  \n', DEFAULT_OPTIONS)).toEqual({ ok: 'empty' })
  })

  it('reports invalid JSON with a position, excerpt and hint', () => {
    const error = fail('[\n  {"a": 1,},\n]')
    expect(error.line).toBe(2)
    expect(error.excerpt).toContain('"a": 1,')
    expect(error.hint).toContain('trailing comma')
    expect(fail("{'a': 1}").hint).toContain('double quotes')
    expect(fail('{"a": 1} {"a": 2}').message).toBeTruthy()
  })

  it('explains inputs that are valid JSON but not rows', () => {
    expect(fail('[]').message).toContain('empty')
    expect(fail('42').message).toContain('a number')
    expect(fail('"hi"').message).toContain('a string')
    expect(fail('null').message).toContain('null')
    expect(fail('[{"a": 1}, 5]').message).toContain('Item 1')
    expect(fail('[{"a": 1}, null]').message).toContain('null')
    expect(fail('[[1, 2]]').message).toContain('an array')
    expect(fail('[{}]').message).toContain('no keys')
  })

  it('refuses input above the size limit', () => {
    const error = fail(`[${'1,'.repeat(MAX_INPUT_BYTES / 2)}1]`)
    expect(error.message).toContain('limit')
    expect(error.hint).toBeTruthy()
  })
})

describe('notes and helpers', () => {
  it('warns about NUL characters, duplicate keys and large numbers', () => {
    expect(run('[{"s": "a\\u0000b"}]').notes.join(' ')).toContain('1 NUL character was removed')
    expect(run('[{"a": 1, "a": 2}]').notes.join(' ')).toContain('Duplicate key')
    expect(run('[{"a": 12345678901234567890}]').notes.join(' ')).toContain('beyond JavaScript precision')
  })

  it('adds dialect specific notes', () => {
    expect(run('[{"a": 1}]', { dialect: 'mysql' }).notes.join(' ')).toContain('Backslashes')
    expect(run('[{"a": 1}]', { dialect: 'oracle', includeDrop: true }).notes.join(' ')).toContain('23ai')
  })

  it('generates the bundled sample in every dialect', () => {
    for (const d of DIALECTS) {
      const r = run(SAMPLE_JSON, { dialect: d })
      expect(r.stats.rows).toBe(3)
      expect(r.sql).toContain('o')
      expect(r.sql).toMatch(/o''brien/)
    }
  })

  it('builds a safe download name', () => {
    expect(downloadName('users', 'postgres')).toBe('users.postgres.sql')
    expect(downloadName('a/b c', 'mysql')).toBe('a_b_c.mysql.sql')
  })
})
