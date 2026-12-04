import { describe, expect, it } from 'vitest'
import {
  MAX_DEPTH,
  MAX_EXPRESSION_LENGTH,
  MAX_RESULTS,
  queryJsonPath,
  queryJsonPathText,
  type JsonValue,
} from '../utils/jsonPath'

const store: JsonValue = {
  store: {
    book: [
      { category: 'reference', author: 'Nigel Rees', title: 'Sayings', price: 8.95 },
      { category: 'fiction', author: 'Evelyn Waugh', title: 'Sword', price: 12.99 },
      { category: 'fiction', author: 'Herman Melville', title: 'Moby Dick', isbn: '0-553', price: 8.99 },
      { category: 'fiction', author: 'J. R. R. Tolkien', title: 'Rings', isbn: '0-395', price: 22.99 },
    ],
    bicycle: { color: 'red', price: 19.95 },
  },
  'first name': 'Ada',
  tags: ['a', 'b', 'c', 'd', 'e'],
}

function run(expr: string, data: JsonValue = store) {
  const r = queryJsonPath(data, expr)
  if (!r.ok) throw new Error(r.error)
  return r
}
const values = (expr: string, data?: JsonValue) => run(expr, data).matches.map(m => m.value)
const paths = (expr: string, data?: JsonValue) => run(expr, data).matches.map(m => m.path)
const errorOf = (expr: string, data: JsonValue = store) => {
  const r = queryJsonPath(data, expr)
  return r.ok ? null : r.error
}

describe('basic selectors', () => {
  it('returns the root for $', () => {
    expect(run('$').matches).toEqual([{ path: '$', value: store }])
  })
  it('selects dot and bracket keys', () => {
    expect(values('$.store.bicycle.color')).toEqual(['red'])
    expect(values("$['store']['bicycle']['color']")).toEqual(['red'])
    expect(values('$["store"].bicycle.color')).toEqual(['red'])
  })
  it('quotes awkward keys in the reported path', () => {
    expect(paths("$['first name']")).toEqual(["$['first name']"])
    expect(values("$['first name']")).toEqual(['Ada'])
  })
  it('handles escapes in quoted keys', () => {
    expect(values("$['it\\'s']", { "it's": 1 })).toEqual([1])
    expect(paths("$['it\\'s']", { "it's": 1 })).toEqual(["$['it\\'s']"])
  })
  it('returns no matches for missing keys without error', () => {
    expect(run('$.nope').matches).toEqual([])
    expect(run('$.store.nope.deeper').matches).toEqual([])
  })
  it('does not read inherited properties', () => {
    expect(run('$.constructor').matches).toEqual([])
    expect(run('$.toString').matches).toEqual([])
  })
  it('can read an own __proto__ key from parsed JSON', () => {
    const r = queryJsonPathText('{"__proto__": 5}', '$.__proto__')
    expect(r.ok && r.matches.map(m => m.value)).toEqual([5])
  })
  it('does not index into strings or numbers', () => {
    expect(run('$.tags[0].x').matches).toEqual([])
    expect(run("$['first name'][0]").matches).toEqual([])
  })
})

describe('indexes', () => {
  it('selects by index with paths', () => {
    expect(run('$.tags[1]').matches).toEqual([{ path: '$.tags[1]', value: 'b' }])
  })
  it('supports negative indexes', () => {
    expect(values('$.tags[-1]')).toEqual(['e'])
    expect(paths('$.tags[-2]')).toEqual(['$.tags[3]'])
  })
  it('ignores out-of-range indexes', () => {
    expect(run('$.tags[5]').matches).toEqual([])
    expect(run('$.tags[-6]').matches).toEqual([])
  })
  it('supports unions of indexes and names', () => {
    expect(values('$.tags[0,2]')).toEqual(['a', 'c'])
    expect(values("$.store.bicycle['color','price']")).toEqual(['red', 19.95])
  })
})

describe('wildcards', () => {
  it('[*] and .* list array items and object members', () => {
    expect(values('$.tags[*]')).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(values('$.store.bicycle.*')).toEqual(['red', 19.95])
    expect(paths('$.store.bicycle[*]')).toEqual(['$.store.bicycle.color', '$.store.bicycle.price'])
  })
  it('yields nothing for primitives', () => {
    expect(run('$.tags[0].*').matches).toEqual([])
  })
  it('chains after a wildcard', () => {
    expect(values('$.store.book[*].title')).toEqual(['Sayings', 'Sword', 'Moby Dick', 'Rings'])
  })
})

describe('recursive descent', () => {
  it('finds a key at any depth', () => {
    expect(values('$..price')).toEqual([8.95, 12.99, 8.99, 22.99, 19.95])
  })
  it('reports full paths', () => {
    expect(paths('$..color')).toEqual(['$.store.bicycle.color'])
  })
  it('supports ..* and ..[n]', () => {
    expect(run('$..*').matches.length).toBeGreaterThan(20)
    expect(values('$..[0]')).toEqual([store && (store as { store: { book: JsonValue[] } }).store.book[0], 'a'])
  })
  it('includes the node itself for ..key on nested same-name keys', () => {
    expect(values('$..a', { a: { a: 1 } })).toEqual([{ a: 1 }, 1])
  })
  it('refuses documents nested deeper than the cap', () => {
    let deep: JsonValue = 1
    for (let i = 0; i < MAX_DEPTH + 20; i++) deep = [deep]
    expect(errorOf('$..x', deep)).toMatch(/nested deeper/)
  })
})

describe('slices', () => {
  it('handles start:end', () => {
    expect(values('$.tags[1:3]')).toEqual(['b', 'c'])
    expect(paths('$.tags[1:3]')).toEqual(['$.tags[1]', '$.tags[2]'])
  })
  it('handles open ends and negatives', () => {
    expect(values('$.tags[:2]')).toEqual(['a', 'b'])
    expect(values('$.tags[3:]')).toEqual(['d', 'e'])
    expect(values('$.tags[-2:]')).toEqual(['d', 'e'])
    expect(values('$.tags[:-3]')).toEqual(['a', 'b'])
    expect(values('$.tags[:]')).toHaveLength(5)
  })
  it('handles steps, including negative and zero', () => {
    expect(values('$.tags[::2]')).toEqual(['a', 'c', 'e'])
    expect(values('$.tags[::-1]')).toEqual(['e', 'd', 'c', 'b', 'a'])
    expect(values('$.tags[3:0:-1]')).toEqual(['d', 'c', 'b'])
    expect(values('$.tags[::0]')).toEqual([])
  })
  it('clamps out-of-range bounds', () => {
    expect(values('$.tags[2:99]')).toEqual(['c', 'd', 'e'])
    expect(values('$.tags[-99:2]')).toEqual(['a', 'b'])
    expect(values('$.tags[4:2]')).toEqual([])
  })
  it('does not slice objects', () => {
    expect(run('$.store.bicycle[0:1]').matches).toEqual([])
  })
})

describe('filters', () => {
  it('compares numbers', () => {
    expect(values('$.store.book[?(@.price < 10)].title')).toEqual(['Sayings', 'Moby Dick'])
    expect(values('$.store.book[?(@.price <= 8.95)].title')).toEqual(['Sayings'])
    expect(values('$.store.book[?(@.price > 20)].title')).toEqual(['Rings'])
    expect(values('$.store.book[?(@.price >= 22.99)].title')).toEqual(['Rings'])
  })
  it('compares equality of strings, numbers, booleans and null', () => {
    expect(values("$.store.book[?(@.category == 'reference')].author")).toEqual(['Nigel Rees'])
    expect(values('$.store.book[?(@.category != "fiction")].author')).toEqual(['Nigel Rees'])
    expect(values('$[?(@.ok == true)].id', [{ id: 1, ok: true }, { id: 2, ok: false }])).toEqual([1])
    expect(values('$[?(@.v == null)].id', [{ id: 1, v: null }, { id: 2 }, { id: 3, v: 0 }])).toEqual([1])
  })
  it('does not coerce types in comparisons', () => {
    expect(values('$[?(@ == 1)]', [1, '1', true])).toEqual([1])
    expect(values('$[?(@ < 5)]', [1, '1', 9])).toEqual([1])
  })
  it('supports && and ||', () => {
    expect(values("$.store.book[?(@.category == 'fiction' && @.price < 10)].title")).toEqual(['Moby Dick'])
    expect(values("$.store.book[?(@.price < 9 || @.price > 20)].title")).toEqual(['Sayings', 'Moby Dick', 'Rings'])
  })
  it('gives && higher precedence than ||, and honours parentheses', () => {
    const data: JsonValue = [{ a: 1, b: 0, c: 1 }, { a: 0, b: 0, c: 1 }, { a: 1, b: 1, c: 0 }]
    expect(values('$[?(@.a == 1 || @.b == 1 && @.c == 1)]', data)).toHaveLength(1 + 0 + 1)
    expect(values('$[?((@.a == 1 || @.b == 1) && @.c == 1)]', data)).toHaveLength(1)
  })
  it('supports existence tests', () => {
    expect(values('$.store.book[?(@.isbn)].title')).toEqual(['Moby Dick', 'Rings'])
    expect(values('$.store.book[?(!@.isbn)].title')).toEqual(['Sayings', 'Sword'])
  })
  it('treats a missing field as not matching ordered comparisons', () => {
    expect(values('$[?(@.n < 5)]', [{ n: 1 }, {}, { n: 9 }])).toEqual([{ n: 1 }])
    expect(values('$[?(@.n != 1)]', [{ n: 1 }, {}])).toEqual([{}])
  })
  it('works without the surrounding parentheses', () => {
    expect(values('$.store.book[?@.price > 20].title')).toEqual(['Rings'])
  })
  it('filters object members as well as array items', () => {
    expect(values('$.m[?(@.n > 1)].n', { m: { x: { n: 1 }, y: { n: 2 } } })).toEqual([2])
  })
  it('supports nested paths and root references', () => {
    expect(values('$.items[?(@.owner.name == "Ada")].id', { items: [{ id: 1, owner: { name: 'Ada' } }, { id: 2, owner: { name: 'Bo' } }] })).toEqual([1])
    expect(values('$.items[?(@.price <= $.limit)].id', { limit: 5, items: [{ id: 1, price: 3 }, { id: 2, price: 9 }] })).toEqual([1])
  })
  it('reports full paths for filter matches', () => {
    expect(paths('$.store.book[?(@.price > 20)]')).toEqual(['$.store.book[3]'])
  })
  it('works under recursive descent', () => {
    expect(values('$..[?(@.price > 19)].price')).toEqual([19.95, 22.99])
  })
  it('compares strings lexicographically and arrays/objects by deep equality', () => {
    expect(values('$[?(@ > "b")]', ['a', 'c', 'd'])).toEqual(['c', 'd'])
    expect(values('$[?(@.t == $.want)].id', { want: [1, 2], 0: 0 }).length).toBe(0)
    expect(values('$.x[?(@.t == $.want)].id', { want: [1, 2], x: [{ id: 1, t: [1, 2] }, { id: 2, t: [2, 1] }] })).toEqual([1])
  })
  it('does not execute code in filters', () => {
    expect(errorOf('$[?(process.exit(1))]', [1])).toMatch(/Invalid JSONPath/)
    expect(errorOf('$[?(@.a.constructor("return 1")())]', [{ a: 1 }])).toMatch(/Invalid JSONPath/)
    expect(errorOf('$[?(alert(1))]', [1])).toMatch(/Invalid JSONPath/)
  })
})

describe('errors', () => {
  it('rejects an empty expression', () => {
    expect(errorOf('')).toMatch(/Enter a JSONPath/)
    expect(errorOf('   ')).toMatch(/Enter a JSONPath/)
  })
  it('requires a leading $', () => {
    expect(errorOf('store.book')).toMatch(/start with \$/)
    expect(errorOf('@.a')).toMatch(/start with \$/)
  })
  it('reports unterminated brackets and strings', () => {
    expect(errorOf('$.tags[0')).toMatch(/Missing closing "\]"/)
    expect(errorOf("$['abc]")).toMatch(/Unterminated string/)
    expect(errorOf('$[]')).toMatch(/Empty brackets/)
  })
  it('reports stray characters and bad dots', () => {
    expect(errorOf('$.')).toMatch(/Expected a key name/)
    expect(errorOf('$.a b')).toMatch(/Unexpected character/)
    expect(errorOf('$.a..')).toMatch(/Expected a key name/)
    expect(errorOf('$[?(@.a ==)]')).toMatch(/Invalid JSONPath/)
    expect(errorOf('$[?(@.a < 1]')).toMatch(/Missing closing "\)"/)
  })
  it('rejects unknown words and over-long expressions', () => {
    expect(errorOf('$[?(foo == 1)]')).toMatch(/Unknown word/)
    expect(errorOf('$' + '.a'.repeat(MAX_EXPRESSION_LENGTH))).toMatch(/longer than/)
  })
  it('rejects absurdly nested filter groups', () => {
    expect(errorOf('$[?' + '('.repeat(200) + '@.a' + ')'.repeat(200) + ']')).toMatch(/nested too deeply/)
  })
  it('rejects unsafe integers', () => {
    expect(errorOf('$[99999999999999999999]')).toMatch(/too large/)
  })
})

describe('limits', () => {
  it('truncates huge result sets', () => {
    const big = Array.from({ length: MAX_RESULTS + 10 }, (_, i) => i)
    const r = run('$[*]', big)
    expect(r.matches).toHaveLength(MAX_RESULTS)
    expect(r.truncated).toBe(true)
  })
  it('is not truncated for small results', () => {
    expect(run('$.tags[*]').truncated).toBe(false)
  })
  it('stops queries that blow up combinatorially', () => {
    const big = Array.from({ length: 2000 }, (_, i) => i)
    const r = queryJsonPath(big, '$[?(@ == $[?(@ == $[?(@ == $[*])])])]')
    expect(r.ok).toBe(false)
  })
})

describe('queryJsonPathText', () => {
  it('reports invalid JSON', () => {
    const r = queryJsonPathText('{"a":', '$.a')
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toMatch(/^Invalid JSON/)
  })
  it('reports empty JSON', () => {
    const r = queryJsonPathText('  ', '$')
    expect(!r.ok && r.error).toMatch(/Enter some JSON/)
  })
  it('evaluates against parsed text', () => {
    const r = queryJsonPathText('{"a":[1,2,3]}', '$.a[-1]')
    expect(r).toEqual({ ok: true, matches: [{ path: '$.a[2]', value: 3 }], truncated: false })
  })
})

describe('guide example', () => {
  it('produces exactly the output shown on the tool page', () => {
    const r = queryJsonPathText(
      '{"store":{"book":[{"title":"Sayings","price":8.95},{"title":"Sword","price":12.99},{"title":"Moby Dick","price":8.99}]}}',
      '$.store.book[?(@.price < 10)].title',
    )
    expect(r.ok && r.matches.map(m => `${m.path} = ${JSON.stringify(m.value)}`).join('\n')).toBe(
      '$.store.book[0].title = "Sayings"\n$.store.book[2].title = "Moby Dick"',
    )
  })
})
