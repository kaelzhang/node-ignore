// - issues
// - options
// - static methods
// - .test()

const {test} = require('tap')
const ignore = require('..')
const {
  checkEnv,
  SHOULD_TEST_WINDOWS
} = require('./fixtures/cases')

const {isPathValid} = ignore

const _test = checkEnv('IGNORE_ONLY_OTHERS')
  ? test
  : () => {}

_test('each separate .add() call strips at most one leading BOM on its first entry (#178)', t => {
  const ig = ignore()
  .add('\uFEFFfirst')
  .add('\uFEFFsecond')
  .add(['\uFEFFthird', '\uFEFFfourth'])
  .add({pattern: '\uFEFFfifth', mark: 'custom'})

  t.equal(ig.ignores('first'), true)
  t.equal(ig.checkIgnore('first').rule.pattern, '\uFEFFfirst')

  t.equal(ig.ignores('second'), true)
  t.equal(ig.checkIgnore('second').rule.pattern, '\uFEFFsecond')

  t.equal(ig.ignores('third'), true)
  t.equal(ig.checkIgnore('third').rule.pattern, '\uFEFFthird')

  t.equal(ig.ignores('fourth'), false)
  t.equal(ig.ignores('\uFEFFfourth'), true)
  t.equal(ig.checkIgnore('\uFEFFfourth').rule.pattern, '\uFEFFfourth')

  t.equal(ig.ignores('fifth'), true)
  t.equal(ig.checkIgnore('fifth').rule.pattern, '\uFEFFfifth')
  t.equal(ig.checkIgnore('fifth').rule.mark, 'custom')

  t.same(ignore().add('\uFEFF!keep').test('keep'), {
    ignored: false,
    unignored: true
  })

  t.end()
})

_test('.add(<Ignore>)', t => {
  const a = ignore().add(['.abc/*', '!.abc/d/'])
  const b = ignore().add(a).add('!.abc/e/')

  const paths = [
    '.abc/a.js',    // filtered out
    '.abc/d/e.js',  // included
    '.abc/e/e.js'   // included by b, filtered out by a
  ]

  t.same(a.filter(paths), ['.abc/d/e.js'])
  t.same(b.filter(paths), ['.abc/d/e.js', '.abc/e/e.js'])
  t.end()
})

_test('include expands one file at the directive position', t => {
  const calls = []
  const ig = ignore({
    include (filename) {
      calls.push(filename)
      return '\uFEFF!inside.log\r\n*.tmp\r\n#!include:nested'
    }
  }).add('*.log\n#!include:shared rules\n!keep.tmp')

  t.same(calls, ['shared rules'])
  t.equal(ig.ignores('inside.log'), false)
  t.equal(ig.ignores('keep.tmp'), false)
  t.equal(ig.checkIgnore('other.tmp').rule.pattern, '*.tmp')
  t.end()
})

_test('include is optional and works with individual rules', t => {
  const calls = []
  const ig = ignore({
    include (filename) {
      calls.push(filename)
      return filename === 'missing' ? undefined : filename
    }
  })
  const plain = ignore().add('#!include:off')
  t.equal(plain.ignores('#!include:off'), false)

  ig.add({pattern: '\uFEFF#!include:one', mark: '1'})
  .add([plain, '#!include:two', '#!include:missing', '#!include:', '\\#!include:literal'])
  t.same(calls, ['one', 'two', 'missing'])
  t.same(ig.filter(['one', 'two', 'missing', '#!include:literal']), ['missing'])
  t.end()
})

_test('include preserves the filename after the colon', t => {
  const calls = []
  const ig = ignore({
    include (filename) {
      calls.push(filename)
      return 'match'
    }
  }).add('#!include: rules with spaces  \r\n#!include:  \n#!include:')
  t.same(calls, [' rules with spaces  ', '  '])
  t.equal(ig.ignores('match'), true)
  t.end()
})

_test('include reads an ordinary pattern once and keeps its mark', t => {
  let reads = 0
  const entry = {
    get pattern () {
      return ++ reads === 1 ? '*.log' : '*.tmp'
    },
    mark: 'source'
  }
  const ig = ignore({include: () => ''}).add(entry)
  t.equal(reads, 1)
  t.equal(ig.checkIgnore('file.log').rule.mark, 'source')
  t.equal(ig.ignores('file.tmp'), false)
  t.end()
})

_test('include keeps order across files and previous adds', t => {
  const files = {first: '!keep.log\nonly.tmp', second: 'keep.log\n!only.tmp'}
  const ig = ignore({include: name => files[name]}).add('*.log')
  t.equal(ig.ignores('keep.log'), true)
  ig.add('#!include:first\n#!include:second\n!keep.log')
  t.same(ig.filter(['keep.log', 'only.tmp', 'other.log']), ['keep.log', 'only.tmp'])
  t.end()
})

_test('a failed include leaves the previous rules and matching results intact', t => {
  const ig = ignore({
    include (filename) {
      if (filename === 'missing') {
        throw new Error('missing rules')
      }
      return '*.tmp'
    }
  }).add('original')

  t.equal(ig.ignores('cached.tmp'), false)
  t.throws(() => ig.add('!original\n#!include:shared\n#!include:missing'), /missing rules/)
  t.equal(ig.ignores('original'), true)
  t.equal(ig.ignores('cached.tmp'), false)
  t.equal(ig.ignores('new.tmp'), false)
  ig.add('#!include:shared')
  t.equal(ig.ignores('cached.tmp'), true)
  t.end()
})

_test('fixes babel class', t => {
  const {constructor} = ignore()

  try {
    constructor()
  } catch (e) {
    t.end()
    return
  }

  t.equal('there should be an error', 'no error found')
  t.end()
})

_test('#32', t => {
  const KEY_IGNORE = typeof Symbol !== 'undefined'
    ? Symbol.for('node-ignore')
    : 'node-ignore'

  const a = ignore().add(['.abc/*', '!.abc/d/'])

  // aa is actually not an IgnoreBase instance
  const aa = {}

  /* eslint no-underscore-dangle: ["off"] */
  aa._rules = {
    _rules: a._rules._rules.slice()
  }
  aa[KEY_IGNORE] = true

  const b = ignore().add(aa).add('!.abc/e/')

  const paths = [
    '.abc/a.js',    // filtered out
    '.abc/d/e.js',  // included
    '.abc/e/e.js'   // included by b, filtered out by a
  ]

  t.same(a.filter(paths), ['.abc/d/e.js'])
  t.same(b.filter(paths), ['.abc/d/e.js', '.abc/e/e.js'])
  t.end()
})

_test('options.ignorecase', t => {
  const ig = ignore({
    ignorecase: false
  })

  ig.add('*.[jJ][pP]g')

  t.equal(ig.ignores('a.jpg'), true)
  t.equal(ig.ignores('a.JPg'), true)
  t.equal(ig.ignores('a.JPG'), false)
  t.end()
})

_test('special case: internal cache respects ignorecase', t => {
  const rule = '*.[jJ][pP]g'

  const ig = ignore({
    ignorecase: false
  })

  ig.add(rule)

  t.equal(ig.ignores('a.JPG'), false)

  const ig2 = ignore({
    ignorecase: true
  })

  ig2.add(rule)

  t.equal(ig2.ignores('a.JPG'), true)

  t.end()
})

_test('special case: invalid paths, throw', t => {
  const ig = ignore()

  const emptyMessage = 'path must be a string, but got ""'

  t.throws(() => ig.ignores(''), emptyMessage)

  t.throws(
    () => ig.ignores(false),
    'path must be a string, but got `false`'
  )

  t.throws(
    () => ig.ignores('/a'),
    'path must be `path.relative()`d, but got "/a"'
  )

  if (SHOULD_TEST_WINDOWS) {
    t.throws(
      () => ig.ignores('c:\\a'),
      'path must be `path.relative()`d, but got "c:\\a"'
    )

    t.throws(
      () => ig.ignores('C:\\a'),
      'path must be `path.relative()`d, but got "C:\\a"'
    )
  }

  t.throws(() => ig.filter(['']), emptyMessage)

  t.throws(() => [''].filter(ig.createFilter()), emptyMessage)

  t.end()
})

_test('isPathValid', t => {
  const paths = [
    '.',
    './foo',
    '../foo',
    '/foo',
    false,
    'foo'
  ]

  if (SHOULD_TEST_WINDOWS) {
    paths.push(
      '..\\foo',
      '.\\foo',
      '\\foo',
      '\\\\foo',
      'C:\\foo',
      'd:\\foo'
    )
  }

  t.same(
    paths.filter(isPathValid),
    [
      'foo'
    ]
  )

  t.end()
})

const IGNORE_TEST_CASES = [
  [
    // Description
    'test: no rule',
    // patterns
    null,
    // path
    'foo',
    // ignored, unignored
    [false, false]
  ],
  [
    'test: has rule, no match',
    'bar',
    'foo',
    [false, false]
  ],
  [
    'test: only negative',
    '!foo',
    'foo',
    [false, true]
  ],
  [
    'test: ignored then unignored',
    ['foo', '!foo'],
    'foo',
    [false, true]
  ],
  [
    'test: dir ignored then unignored -> not matched',
    ['foo', '!foo'],
    'foo/bar',
    [false, false]
  ],
  [
    'test: ignored by wildcard, then unignored',
    ['*.js', '!a/a.js'],
    'a/a.js',
    [false, true]
  ]
]

if (!SHOULD_TEST_WINDOWS) {
  IGNORE_TEST_CASES.push([
    `test: file which named '...'`,
    null,
    '...',
    [false, false]
  ])
}

IGNORE_TEST_CASES.forEach(([d, patterns, path, [ignored, unignored]]) => {
  _test(d, t => {
    const ig = ignore()
    if (patterns) {
      ig.add(patterns)
    }

    t.same(ig.test(path), {
      ignored, unignored
    })

    t.end()
  })
})

// A bracket expression is held aside behind a NUL placeholder while the
// pattern is compiled, so a NUL written in the pattern itself must not be
// mistaken for one of those placeholders
_test('a literal NUL is not a bracket placeholder', t => {
  const ig = ignore().add('a\u00000\u0000[bc]')

  t.equal(ig.ignores('a\u00000\u0000b'), true)
  t.equal(ig.ignores('a\u00000\u0000c'), true)
  t.equal(ig.ignores('a\u00000\u0000d'), false)
  t.equal(ig.ignores('[bc]'), false)

  t.end()
})

// A path is normally its own prefix, so the walk up to the root cuts each
// parent out of it. Two accepted shapes break that: an empty segment in the
// middle ('a//b', whose parent is 'a/', not 'a//'), and a leading separator,
// which reaches the walk because `checkIgnore` does not put the path it is
// given through the relative-path check. Both fall back to taking the path
// apart, and neither has a fixture because `git check-ignore` will not take
// them as arguments.
_test('a path with an empty segment walks to the right parent', t => {
  t.equal(ignore().add('a').ignores('a//b'), true)
  t.equal(ignore().add('a/').ignores('a//b'), true)
  t.equal(ignore().add('b').ignores('a//b'), true)

  // 'a/' is ignored, so nothing under it can be brought back
  t.equal(ignore().add(['a', '!a/b']).ignores('a//b'), true)

  t.end()
})

_test('checkIgnore() takes a path a walk cannot cut up', t => {
  // A lone separator has no parent, and asking for one used to hand back
  //   itself -- `lastIndexOf` searches from 0 rather than reporting no match
  //   when it is given a negative place to start, and the walk never ended.
  t.equal(ignore().add('a').checkIgnore('/').ignored, false)
  t.equal(ignore().add('*').checkIgnore('/').ignored, true)

  t.equal(ignore().add('a').checkIgnore('/a/').ignored, true)
  t.equal(ignore().add('a').checkIgnore('a//b/').ignored, true)

  t.end()
})

if (SHOULD_TEST_WINDOWS) {
  _test('checkIgnore() keeps rule details for Windows directory paths', t => {
    const ig = ignore().add({pattern: 'foo/bar/*', mark: 'exclude'})
    const expected = {
      ignored: true,
      unignored: false,
      rule: {pattern: 'foo/bar/*', mark: 'exclude', negative: false}
    }

    t.same(ig.checkIgnore('foo\\bar\\'), expected)
    t.same(ig.checkIgnore('foo\\bar/'), expected)
    t.same(ig.checkIgnore('foo/bar/'), expected)

    ig.add('!foo/bar/*')

    const unignored = {ignored: false, unignored: true}

    t.same(ig.checkIgnore('foo\\bar\\'), unignored)
    t.same(ig.checkIgnore('foo\\bar/'), unignored)
    t.same(ig.checkIgnore('foo/bar/'), unignored)

    t.end()
  })
}

_test('options.allowRelativePaths = true', t => {
  const ig = ignore({
    allowRelativePaths: true
  })

  ig.add('foo')

  t.equal(ig.ignores('../foo/bar.js'), true)

  t.throws(() => ignore().ignores('../foo/bar.js'))

  t.end()
})

_test('options.allowRelativePaths = false (default value)', t => {
  const ig = ignore()

  ig.add('foo')

  t.throws(() => ig.ignores('../foo/bar.js'), 'path.relative')
  t.throws(() => ig.ignores('/foo/bar.js'), 'path.relative')

  t.end()
})

// A pattern can hold many wildcards in one segment, and matching a path that
// never satisfies it should still take time in proportion to the path, not to
// the number of wildcards. The budget sits far above a linear match and far
// below the alternative, so only a real change in that proportion trips it.
_test('a wildcard-heavy pattern matches in linear time', t => {
  const ig = ignore().add(`${'*a'.repeat(12)}b`)

  const started = process.hrtime.bigint()
  const ignored = ig.ignores('a'.repeat(64))
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6

  t.equal(ignored, false)
  t.ok(elapsedMs < 500, `matched in ${elapsedMs.toFixed(1)}ms`)

  const ranged = ignore().add(`${'*[ -z]'.repeat(10)}!`)
  const rangedStarted = process.hrtime.bigint()
  const rangedIgnored = ranged.ignores('a'.repeat(48))
  const rangedDirIgnored = ignore()
  .add(`${'*[ -z]'.repeat(10)}!/*`)
  .checkIgnore(`${'a'.repeat(48)}/`).ignored
  const rangedMs = Number(process.hrtime.bigint() - rangedStarted) / 1e6

  t.equal(rangedIgnored, false)
  t.equal(rangedDirIgnored, false)
  t.ok(rangedMs < 500, `ranged matched in ${rangedMs.toFixed(1)}ms`)

  const compileStarted = process.hrtime.bigint()
  const unclosed = ignore().add(`[${'[:'.repeat(16000)}a]`)
  const escaped = ignore().add(`${'\\['.repeat(16000)}/`)
  t.equal(unclosed.ignores('a'), true)
  t.equal(escaped.ignores('a'), false)
  const compileMs = Number(process.hrtime.bigint() - compileStarted) / 1e6
  t.ok(compileMs < 500, `compiled in ${compileMs.toFixed(1)}ms`)
  t.equal(ignore().add('*a*[').ignores('aaa'), false)

  t.end()
})

_test('a globstar-heavy pattern matches in linear time', t => {
  const path = `a${'/a'.repeat(35)}`
  const checks = [
    () => ignore().add(`a${'/**/a'.repeat(8)}/**/b`).ignores(path),
    () => ignore().add(`${'**/a/**'.repeat(7)}b`).ignores(`${'a/'.repeat(35)}c`),
    () => ignore().add(`a${'/**'.repeat(10)}/b`).ignores(path),
    () => ignore().add('**/a/**/').ignores(`${'x/'.repeat(120)}a`),
    () => ignore().add(`a${'/**/a'.repeat(8)}/**/b/*`).checkIgnore(`${path}/`).ignored
  ]

  checks.forEach((run, index) => {
    const started = process.hrtime.bigint()
    const ignored = run()
    const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6

    t.equal(ignored, false)
    t.ok(elapsedMs < 500, `case ${index} matched in ${elapsedMs.toFixed(1)}ms`)
  })

  const lax = ignore({allowRelativePaths: true}).add('**/a/**/b')
  t.equal(lax.ignores('/a/b'), true)
  t.equal(lax.ignores('x//a/b'), true)
  t.equal(
    ignore({
      ignorecase: false,
      allowRelativePaths: true
    }).add(['***/a*/***/a', '!/a*/']).ignores('a//ab/a'),
    true
  )
  t.equal(
    ignore({allowRelativePaths: true}).add('**/a/**/b/*').checkIgnore('/a/b/').ignored,
    true
  )
  t.equal(ignore().add('**')._rules._rules[0].regex.source.indexOf('(?!)'), - 1)

  t.end()
})

_test('a deeply nested path walks its ancestors', t => {
  const prefix = 'a/'.repeat(8000)
  const ig = ignore().add(['node_modules', '*.log', 'blocked', '!**/keep.log'])

  t.equal(ig.ignores(`${prefix}readme.md`), false)
  t.equal(ig.ignores(`${prefix}app.log`), true)
  t.equal(ig.test(`${prefix}keep.log`).unignored, true)
  t.equal(ig.checkIgnore(`${prefix}dir/`).ignored, false)
  t.same(ig.filter([`${prefix}blocked/app.txt`, `${prefix}ok.txt`]), [`${prefix}ok.txt`])

  const blockedIg = ignore().add(['a/a/a/stop', '!**/keep.txt'])
  t.equal(blockedIg.ignores(`${prefix}stop/sub/keep.txt`), false)
  t.equal(blockedIg.ignores(`a/a/a/stop/${'x/'.repeat(8000)}keep.txt`), true)

  t.end()
})

_test('a CRLF string keeps rule.pattern free of the line-ending CR (#176)', t => {
  const ig = ignore().add('foo\r\nbar \r\na\r\r\nd\r')

  t.equal(ig.checkIgnore('foo').rule.pattern, 'foo')
  t.equal(ig.checkIgnore('bar').rule.pattern, 'bar ')
  t.equal(ig.checkIgnore('a\r').rule.pattern, 'a\r')
  t.equal(ig.checkIgnore('d').rule.pattern, 'd')

  t.end()
})

_test('an unpaired trailing backslash adds no rule in any input form (#176)', t => {
  const ig = ignore().add('kept')

  t.equal(ig.ignores('kept'), true)

  /* eslint no-underscore-dangle: ["off"] */
  const ruleCount = ig._rules._rules.length
  const cacheBefore = ig._ignoreCache

  ig.add('one\\\r\n')
  ig.add(['two\\\r\n'])
  ig.add('three\\\\\\')

  t.equal(ig._rules._rules.length, ruleCount)
  t.equal(ig._ignoreCache, cacheBefore)

  t.end()
})

_test('checkIgnore() and non-string inputs validate paths consistently (#176, #177)', t => {
  const ig = ignore().add('foo')
  const lax = ignore({
    allowRelativePaths: true
  }).add('*')

  t.throws(
    () => ig.checkIgnore(''),
    {
      name: 'TypeError',
      message: 'path must not be empty'
    }
  )

  t.throws(
    () => ig.checkIgnore(false),
    {
      name: 'TypeError',
      message: 'path must be a string, but got `false`'
    }
  )

  t.throws(
    () => ig.checkIgnore(null),
    {
      name: 'TypeError',
      message: 'path must be a string, but got `null`'
    }
  )

  t.throws(
    () => ig.ignores(123),
    {
      name: 'TypeError',
      message: 'path must be a string, but got `123`'
    }
  )

  t.throws(
    () => ig.checkIgnore(123),
    {
      name: 'TypeError',
      message: 'path must be a string, but got `123`'
    }
  )

  if (SHOULD_TEST_WINDOWS) {
    t.throws(
      () => ig.checkIgnore('C:\\a'),
      {
        name: 'RangeError',
        message: 'path should be a `path.relative()`d string, but got "C:\\a"'
      }
    )
  }

  t.same(lax.checkIgnore(''), {
    ignored: false,
    unignored: false
  })

  t.same(lax.checkIgnore(false), {
    ignored: false,
    unignored: false
  })

  t.same(lax.checkIgnore(123), {
    ignored: false,
    unignored: false
  })

  t.equal(isPathValid(123), false)

  t.end()
})
