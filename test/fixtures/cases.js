/* eslint quote-props: ["off"] */
const fs = require('fs')
const path = require('path')
const debug = require('debug')('node-ignore')
const ignore = require('../..')

function readPatterns (file) {
  file = path.join(__dirname, file)
  return fs.readFileSync(file).toString()
}

const IS_WINDOWS = process.platform === 'win32'
const SHOULD_TEST_WINDOWS = IS_WINDOWS || !!process.env.IGNORE_TEST_WIN32

// Not Windows, but want to mimic tests on Windows
if (!IS_WINDOWS && !!process.env.IGNORE_TEST_WIN32) {
  ignore[Symbol.for('setupWindows')]()
}

const cases = [
  /////////////////////////////////////////////////////////////////////
  // [
  //   'Example',
  //   [
  //     // ignore pattern
  //     'a'
  //   ],
  //   {
  //     // 1 indicates 'a' should be ignored
  //     'a': 1
  //   }
  // ],
  /////////////////////////////////////////////////////////////////////
  [
    '#153: reinclude issue',
    [
      '/a/**',
      '!/a/**/b.js ',
    ],
    {
      'a/c.d/b.js': 1, // not ok path: "a/c.d/b.js" should not be ignored
      'a/cd/b.js': 1,
    }
  ], [
    '#148',
    [
      '/.a/'
    ],
    {
      '.a': 0
    }
  ], [
    '#77: more cases for coverage',
    [
      '/*'
    ],
    {
      'a': 1,
      'a/': 1,
      'a/b/': 1
    }
  ],
  [
    '#77: directory ending with / not always correctly ignored',
    [
      'c/*',
      {pattern: 'foo/bar/*'}
    ],
    {
      'c/': 1,
      'c': 0,
      'foo/bar/': 1,
      'foo/bar': 0
    },
    false,
    false,
    // Only for checkIgnore
    ['checkIgnore']
  ], [
    '#108: gitignore rules with BOM',
    [
      readPatterns('.gitignore-with-BOM'),
    ],
    {
      'node_modules': 1
    }
  ],
  [
    'a wildcard reaches past a partial match of what follows it',
    [
      'f*o/*/*'
    ],
    {
      // The first `o` of `foo` is not the one `o/` needs: the wildcard has
      //   to carry on to the second one.
      'foo/b/c': 1,
      'fxo/b/c': 1,
      'foo/b': 0,
      'fo/b/c': 1,
      'fxo/b': 0
    }
  ],
  [
    'a wildcard reaches past a partial match of a multi-character separator',
    [
      'a*bc*d'
    ],
    {
      // `bc` first appears to start at index 2, where only `b` follows.
      'axbbcbcd': 1,
      'abcd': 1,
      'axbcxd': 1,
      'axbbd': 0
    }
  ],
  [
    '#166: a BOM-only line matches no files',
    '\uFEFF',
    {
      'a': 0,
      'tests/example/file.http': 0
    }
  ],
  [
    '#166: a BOM followed by spaces matches no files',
    '\uFEFF   ',
    {
      'a': 0,
      'tests/example/file.http': 0
    }
  ],
  [
    '#166: a BOM on a blank first line with LF',
    '\uFEFF\nnode_modules/\ndist/\n*.log\n',
    {
      'tests/example/file.http': 0,
      'node_modules/example/index.js': 1,
      'dist/index.js': 1,
      'debug.log': 1
    }
  ],
  [
    '#166: a BOM on a blank first line with CRLF',
    '\uFEFF\r\nnode_modules/\r\ndist/\r\n*.log\r\n',
    {
      'tests/example/file.http': 0,
      'node_modules/example/index.js': 1,
      'dist/index.js': 1,
      'debug.log': 1
    }
  ],
  [
    '#178: a BOM is stripped only from the first line',
    [
      '\uFEFF# comment',
      '\uFEFFname',
      '\uFEFF#comment',
      'negated',
      '\uFEFF!negated',
      '\uFEFF',
      '\uFEFF   '
    ],
    {
      '# comment': 0,
      '\uFEFF# comment': 0,
      'name': 0,
      '\uFEFFname': 1,
      '#comment': 0,
      '\uFEFF#comment': 1,
      'negated': 1,
      '!negated': 0,
      '\uFEFF!negated': 1,
      '\uFEFF': 1,
      'a/\uFEFF': 1
    }
  ],
  [
    '#178: a BOM after an initial blank line stays literal with LF',
    '\n\uFEFFafter-lf\n\uFEFF#hash\nnegated\n\uFEFF!negated',
    {
      'after-lf': 0,
      '\uFEFFafter-lf': 1,
      '#hash': 0,
      '\uFEFF#hash': 1,
      'negated': 1,
      '!negated': 0,
      '\uFEFF!negated': 1
    }
  ],
  [
    '#178: a BOM after an initial blank line stays literal with CRLF',
    '\r\n\uFEFFafter-crlf\r\n\uFEFF\r\n',
    {
      'after-crlf': 0,
      '\uFEFFafter-crlf': 1,
      '\uFEFF': 1
    }
  ],
  [
    '#178: a BOM after a BOM-only first line stays literal with CRLF',
    '\uFEFF\r\n\uFEFFafter-bom\r\n',
    {
      'after-bom': 0,
      '\uFEFFafter-bom': 1,
      '\uFEFF': 0
    }
  ],
  [
    '#178: only one leading BOM is stripped from the first line',
    '\uFEFF\uFEFFdouble\r\n\uFEFFsecond\r\n',
    {
      'double': 0,
      '\uFEFFdouble': 1,
      '\uFEFF\uFEFFdouble': 0,
      'second': 0,
      '\uFEFFsecond': 1
    }
  ],
  [
    'a lone "!" matches no files',
    [
      '*',
      '!',
      '! '
    ],
    {
      'a': 1,
      'a/b': 1
    }
  ],
  [
    'an array element that is only a line terminator is blank',
    [
      'a',
      '\r',
      ' \r',
      '\n'
    ],
    {
      'a': 1,
      'b': 0,
      'c/d': 0
    }
  ],
  [
    'a lone "!" left by a line terminator matches no files',
    [
      '*',
      '!\r',
      '! \r',
      '!\n'
    ],
    {
      'a': 1,
      'b/c': 1
    }
  ],
  [
    'a "!" followed by a tab negates the tab',
    [
      '*',
      '!\t'
    ],
    {
      'a': 1,
      '\t': 0
    }
  ],
  [
    'charactor ?',
    [
      'foo?bar'
    ],
    {
      'foo/bar': 0,
      'fooxbar': 1,
      'fooxxbar': 0
    }
  ],
  [
    '#57, normal * and normal consecutive *',
    [
      '**foo',
      '*bar',
      'ba*z',
      'folder/other-folder/**/**js'
    ],
    {
      'foo': 1,
      'a/foo': 1,
      'afoo': 1,
      'abfoo': 1,
      'abcfoo': 1,
      'bar': 1,
      'abar': 1,
      'baz': 1,
      'ba/z': 0,
      'baaaaaaz': 1,
      'folder/other-folder/dir/main.js': 1
    }
  ],
  [
    '#76 (invalid), comments with no heading whitespace',
    [
      'node_modules# comments'
    ],
    {
      'node_modules/a.js': 0
    }
  ],
  [
    '#59 and more cases about range notation',
    [
      'src/\\[foo\\]',              // 1 -> 0

      'src/\\[bar]',

      'src/[e\\\\]',
      's/[f\\\\\\\\]',

      's/[a-z0-9]',

      // The following special cases are not described in gitignore manual
      'src/[q',
      'src/\\[u',
      'src/[x\\]'
    ],
    {
      'src/[foo]': 1,

      'src/[bar]': 1,

      'src/e': 1,
      's/f': 1,

      's/a': 1,

      's/0': 1,

      'src/[q': 0,
      'src/[u': 1,
      'src/[x': 0,
      'src/[x]': 0,
      'src/x': 0
    }
  ],
  [
    'gitignore 2.22.1 example',
    [
      'doc/frotz/'
    ],
    {
      'doc/frotz/': 1,
      'a/doc/frotz/': 0
    }
  ],
  [
    '#56',
    [
      '/*/',
      '!/foo/'
    ],
    {
      'foo/bar.js': 0
    }
  ],
  [
    'object prototype',
    [
      '*',
      '!hasOwnProperty',
      '!a'
    ],
    {
      'hasOwnProperty': 0,
      'a/hasOwnProperty': 0,
      'toString': 1,
      'a/toString': 1
    }
  ],
  [
    'a and a/',
    [
      'a',
      'a2',
      'b/',
      'b2/'
    ],
    {
      'a': 1,
      'a2/': 1,
      'b': 0,
      'b2/': 1
    }
  ],
  [
    'ending question mark',
    [
      '*.web?'
    ],
    {
      'a.webp': 1,
      'a.webm': 1,
      // only match one characters
      'a.webam': 0,
      'a.png': 0
    }
  ],
  [
    'intermediate question mark',
    [
      'a?c'
    ],
    {
      'abc': 1,
      'acc': 1,
      'ac': 0,
      'abbc': 0
    }
  ],
  [
    'multiple question marks',
    [
      'a?b??'
    ],
    {
      'acbdd': 1,
      'acbddd': 0
    }
  ],
  [
    'normal *.[oa]',
    [
      '*.[oa]'
    ],
    {
      'a.js': 0,
      'a.a': 1,
      // test ending
      'a.aa': 0,
      'a.o': 1,
      'a.0': 0
    }
  ],
  [
    'multiple brackets',
    [
      '*.[ab][cd][ef]'
    ],
    {
      'a.ace': 1,
      'a.bdf': 1,
      'a.bce': 1,
      'a.abc': 0,
      'a.aceg': 0
    }
  ],
  [
    'special case: []',
    [
      '*.[]'
    ],
    {
      'a.[]': 0,
      'a.[]a': 0
    }
  ],
  [
    'mixed with numbers, characters and symbols: *.[0a_]',
    [
      '*.[0a_]'
    ],
    {
      'a.0': 1,
      'a.1': 0,
      'a.a': 1,
      'a.b': 0,
      'a._': 1,
      'a.=': 0
    }
  ],
  [
    'range: [a-z]',
    [
      '*.pn[a-z]'
    ],
    {
      'a.pn1': 0,
      'a.pn2': 0,
      'a.png': 1,
      'a.pna': 1
    }
  ],
  [
    'range: [0-9]',
    [
      '*.pn[0-9]'
    ],
    {
      'a.pn1': 1,
      'a.pn2': 1,
      'a.png': 0,
      'a.pna': 0
    }
  ],
  [
    'multiple ranges: [0-9a-z]',
    [
      '*.pn[0-9a-z]'
    ],
    {
      'a.pn1': 1,
      'a.pn2': 1,
      'a.png': 1,
      'a.pna': 1,
      'a.pn-': 0
    }
  ],
  [
    // [0-z] represents 0-0A-Za-z
    'special range: [0-z]',
    [
      '*.[0-z]'
    ],
    {
      'a.0': 1,
      'a.9': 1,
      'a.00': 0,
      'a.a': 1,
      'a.z': 1,
      'a.zz': 0
    }
  ],
  [
    // An out of order range matches nothing, but git tests the lower bound as
    //   a plain member before it ever looks at the `-`, so `a` still matches
    'special case: range out of order: [a-9]',
    [
      '*.[a-9]'
    ],
    {
      'a.0': 0,
      'a.-': 0,
      'a.9': 0,
      'a.a': 1
    }
  ],
  [
    'POSIX class: [[:digit:]]',
    [
      '[[:digit:]].log'
    ],
    {
      '1.log': 1,
      'a.log': 0
    }
  ],
  [
    'POSIX class: [[:alpha:]]',
    [
      '[[:alpha:]].log'
    ],
    {
      'a.log': 1,
      '1.log': 0
    }
  ],
  [
    'POSIX class: negated [![:digit:]]',
    [
      'x[![:digit:]]'
    ],
    {
      'xa': 1,
      'x1': 0
    }
  ],
  [
    'POSIX class combined with a set: [[:alnum:]_]',
    [
      '[[:alnum:]_].o'
    ],
    {
      'a.o': 1,
      '_.o': 1,
      '!.o': 0
    }
  ],
  [
    // An unknown class name is left as-is, matching Git (no match).
    'POSIX class: unknown name is inert',
    [
      '[[:foo:]]'
    ],
    {
      'foo': 0,
      'f': 0
    }
  ],
  [
    // Just treat it as normal character set
    'special case: range-like character set',
    [
      '*.[a-]'
    ],
    {
      'a.a': 1,
      'a.-': 1,
      'a.b': 0
    }
  ],
  [
    'special case: the combination of range and set',
    [
      '*.[a-z01]'
    ],
    {
      'a.a': 1,
      'a.b': 1,
      'a.z': 1,
      'a.0': 1,
      'a.1': 1,
      'a.2': 0
    }
  ],
  [
    'special case: 1 step range',
    [
      '*.[0-0]'
    ],
    {
      'a.0': 1,
      'a.1': 0,
      'a.-': 0
    }
  ],
  [
    // A class starting with `!` or `^` is negated and matches any
    //   character not in the set, same as fnmatch(3) / git check-ignore
    'negated class: [!a].txt',
    [
      '[!a].txt'
    ],
    {
      'a.txt': 0,
      'b.txt': 1
    }
  ],
  [
    'negated class with caret: [^a]',
    [
      '[^a]'
    ],
    {
      'a': 0,
      'b': 1
    }
  ],
  [
    'negated range: [!a-c].txt',
    [
      '[!a-c].txt'
    ],
    {
      'a.txt': 0,
      'b.txt': 0,
      'c.txt': 0,
      'd.txt': 1
    }
  ],
  [
    'negated numeric range: [!0-9]',
    [
      '[!0-9]'
    ],
    {
      '0': 0,
      '5': 0,
      '9': 0,
      'a': 1
    }
  ],
  [
    'negated class in the middle: x[!y]z',
    [
      'x[!y]z'
    ],
    {
      'xyz': 0,
      'xaz': 1,
      'xbz': 1
    }
  ],
  [
    'special case: similar, but not a character set',
    [
      '*.[a-'
    ],
    {
      'a.': 0,
      'a.[': 0,
      'a.a': 0,
      'a.-': 0
    }
  ],
  // A bracket expression has a sub-grammar of its own (gitignore(5) ->
  //   fnmatch(3) -> git/wildmatch.c).  Every expectation below is what
  //   `git check-ignore` answers, and test/git-check-ignore.test.js re-checks
  //   each of them against the real git binary.
  [
    'POSIX character classes: [[:alpha:]] and friends',
    [
      // A class name is looked up in a table, so a coverage report can not
      //   tell a wrong expansion from a right one: every class needs a row.
      'alnum[[:alnum:]]x',
      'alpha[[:alpha:]]x',
      'blank[[:blank:]]x',
      'cntrl[[:cntrl:]]x',
      'digit[[:digit:]]x',
      'graph[[:graph:]]x',
      'lower[[:lower:]]x',
      'print[[:print:]]x',
      'punct[[:punct:]]x',
      'space[[:space:]]x',
      'upper[[:upper:]]x',
      'xdigit[[:xdigit:]]x'
    ],
    {
      'alnum7x': 1,
      'alnum-x': 0,
      'alphazx': 1,
      'alpha0x': 0,
      'blank x': 1,
      'blank-x': 0,
      'cntrl\u0001x': 1,
      'cntrl\u001fx': 1,
      'cntrl\u007fx': 1,
      'cntrl x': 0,
      'cntrlax': 0,
      'digit0x': 1,
      'digitzx': 0,
      'graph-x': 1,
      'graph x': 0,
      'lowerzx': 1,
      'lower-x': 0,
      'print x': 1,
      'print-x': 1,
      'punct-x': 1,
      'punctzx': 0,
      'space x': 1,
      'space-x': 0,
      // git's sane-ctype classifies \v and \f as control, not space
      'space\u000bx': 0,
      'space\fx': 0,
      'upperQx': 1,
      'upper-x': 0,
      'xdigitfx': 1,
      'xdigitzx': 0
    }
  ],
  [
    'a POSIX class never matches a slash',
    [
      'a/b[[:print:]]c'
    ],
    {
      'a/b/c': 0,
      'a/b-c': 1
    }
  ],
  [
    // A literal member and a range that spans `/` are the two ways a plain
    //   class could let a separator in, a negated class is the third
    'no bracket expression matches a slash',
    [
      'lit[/]x',
      'range[.-0]x',
      'neg[!a]x',
      'caret[^a]x'
    ],
    {
      'lit/x': 0,
      'range/x': 0,
      'range.x': 1,
      'neg/x': 0,
      'neg-x': 1,
      'caret/x': 0,
      'caret-x': 1
    }
  ],
  [
    'negated POSIX class',
    [
      'neg[![:digit:]]x',
      'caret[^[:digit:]]x',
      'cntrl[![:cntrl:]]x'
    ],
    {
      'neg0x': 0,
      'negzx': 1,
      'neg-x': 1,
      'caret0x': 0,
      'caretzx': 1,
      'cntrlax': 1,
      'cntrl\u0001x': 0
    }
  ],
  [
    'POSIX class combined with literals and with another class',
    [
      'set[[:digit:]abc]x',
      'two[[:digit:][:upper:]]x'
    ],
    {
      'set0x': 1,
      'setbx': 1,
      'setzx': 0,
      'two0x': 1,
      'twoQx': 1,
      'two-x': 0
    }
  ],
  [
    'unknown POSIX class name matches nothing',
    [
      '*.[[:foo:]]'
    ],
    {
      'a.0': 0,
      'a.a': 0,
      'a.f]': 0,
      'a.[]': 0
    }
  ],
  [
    'Object.prototype names are not POSIX classes',
    [
      'object[[:__proto__:]]',
      'constructor[[:constructor:]]',
      'string[[:toString:]]'
    ],
    {
      'objecto]': 0,
      'objectO]': 0,
      'constructorf }]': 0,
      'stringt }]': 0,
      'nested/objecto]': 0,
      'objecta': 0
    }
  ],
  [
    'negated unknown POSIX classes match nothing',
    [
      'object[![:__proto__:]]',
      'string[![:toString:]]'
    ],
    {
      'objectx]': 0,
      'stringx }]': 0,
      'objectx': 0,
      'stringx': 0
    }
  ],
  [
    'unknown POSIX classes beside literals match nothing',
    [
      'object[a[:__proto__:]]',
      'string[a[:toString:]]'
    ],
    {
      'objecta]': 0,
      'stringa }]': 0,
      'objecta': 0,
      'stringa': 0
    }
  ],
  [
    '[:name] without the closing :] is a plain character set',
    [
      '*.[[:alpha]]'
    ],
    {
      'a.a]': 1,
      'a.[]': 1,
      'a.z]': 0,
      'a.a': 0
    }
  ],
  [
    '] as the first member of a class',
    [
      '*.[]]',
      'x[]a]y'
    ],
    {
      'a.]': 1,
      'a.a': 0,
      'x]y': 1,
      'xay': 1,
      'xby': 0
    }
  ],
  [
    '] as the first member of a negated class',
    [
      '*.[!]]'
    ],
    {
      'a.]': 0,
      'a.a': 1,
      'a.0': 1
    }
  ],
  [
    'escaped members of a class',
    [
      '*.[\\]]',
      'x[\\^]y',
      'n[a\\-c]m'
    ],
    {
      'a.]': 1,
      'a.a': 0,
      'x^y': 1,
      'xay': 0,
      'nam': 1,
      'n-m': 1,
      'ncm': 1,
      'nbm': 0
    }
  ],
  [
    'a regular expression metacharacter is a literal class member',
    [
      '*.[*]',
      'x[?]y',
      'n[a*b]m'
    ],
    {
      'a.*': 1,
      'a.a': 0,
      'a.]': 0,
      'a.[]': 0,
      'x?y': 1,
      'xay': 0,
      'nam': 1,
      'n*m': 1,
      'nzm': 0
    }
  ],
  [
    '[ as a literal class member',
    [
      '*.[[]'
    ],
    {
      'a.[': 1,
      'a.a': 0
    }
  ],
  [
    'escaped range bound',
    [
      '*.[a-\\c]'
    ],
    {
      'a.a': 1,
      'a.b': 1,
      'a.c': 1,
      'a.d': 0
    }
  ],
  [
    'unterminated class after an escaped backslash',
    [
      '*.[a\\\\\\'
    ],
    {
      'a.a': 0,
      'a.b': 0
    }
  ],
  [
    // #155
    'empty negated class: [!]',
    [
      '[!]'
    ],
    {
      '!': 0,
      'a': 0,
      ']': 0
    }
  ],
  [
    'unterminated POSIX class',
    [
      '*.[[:alpha:'
    ],
    {
      'a.a': 0,
      'a.z': 0,
      'a.[': 0
    }
  ],
  [
    // Every bracket expression is held aside behind a numbered placeholder
    //   while the replacers run, so past the ninth one the index is two
    //   digits, and a digit of the pattern itself can sit right against one
    'more than nine bracket expressions in one pattern',
    [
      '[a][b][c][d][e][f][g][h][i][j][k][l]',
      '[m]0[n]1[o]2[p]3[q]4[r]5[s]6[t]7[u]8[v]9[w]10[x]'
    ],
    {
      'abcdefghijkl': 1,
      'abcdefghijkX': 0,
      'm0n1o2p3q4r5s6t7u8v9w10x': 1,
      'm0n1o2p3q4r5s6t7u8v9w1x': 0
    }
  ],
  [
    'related to #38',
    [
      '*',
      '!abc*'
    ],
    {
      'a': 1,
      'abc': 0,
      'abcd': 0
    }
  ],
  [
    '#38',
    [
      '*',
      '!*/',
      '!foo/bar'
    ],
    {
      'a': 1,
      'b/c': 1,
      'foo/bar': 0,
      'foo/e': 1
    }
  ],
  [
    'intermediate "\\ " should be unescaped to " "',
    [
      'abc\\ d',
      'abc e',
      'a\\ b\\ c'
    ],
    {
      'abc d': 1,
      'abc e': 1,
      'abc/abc d': 1,
      'abc/abc e': 1,
      'abc/a b c': 1
    }
  ],
  [
    '#25',
    [
      '.git/*',
      '!.git/config',
      '.ftpconfig'
    ],
    {
      '.ftpconfig': 1,
      '.git/config': 0,
      '.git/description': 1
    }
  ],
  [
    '#26: .gitignore man page sample',
    [
      '# exclude everything except directory foo/bar',
      '/*',
      '!/foo',
      '/foo/*',
      '!/foo/bar'
    ],
    {
      'no.js': 1,
      'foo/no.js': 1,
      'foo/bar/yes.js': 0,
      'foo/bar/baz/yes.js': 0,
      'boo/no.js': 1
    }
  ],
  [
    'wildcard: special case, escaped wildcard',
    [
      '*.html',
      '!a/b/\\*/index.html'
    ],
    {
      'a/b/*/index.html': 0,
      'a/b/index.html': 1
    }
  ],
  [
    'wildcard: treated as a shell glob suitable for consumption by fnmatch(3)',
    [
      '*.html',
      '!b/\\*/index.html'
    ],
    {
      'a/b/*/index.html': 1,
      'a/b/index.html': 1
    }
  ],
  [
    'wildcard: with no escape',
    [
      '*.html',
      '!a/b/*/index.html'
    ],
    {
      'a/b/*/index.html': 0,
      'a/b/index.html': 1
    }
  ],
  [
    '#24: a negative pattern without a trailing wildcard',
    [
      '/node_modules/*',
      '!/node_modules',
      '!/node_modules/package'
    ],
    {
      'node_modules/a/a.js': 1,
      'node_modules/package/a.js': 0
    }
  ],
  [
    '#21: unignore with 1 globstar, reversed order',
    [
      '!foo/bar.js',
      'foo/*'
    ],
    {
      'foo/bar.js': 1,
      'foo/bar2.js': 1,
      'foo/bar/bar.js': 1
    }
  ],

  [
    '#21: unignore with 2 globstars, reversed order',
    [
      '!foo/bar.js',
      'foo/**'
    ],
    {
      'foo/bar.js': 1,
      'foo/bar2.js': 1,
      'foo/bar/bar.js': 1
    }
  ],

  [
    '#21: unignore with several groups of 2 globstars, reversed order',
    [
      '!foo/bar.js',
      'foo/**/**'
    ],
    {
      'foo/bar.js': 1,
      'foo/bar2.js': 1,
      'foo/bar/bar.js': 1
    }
  ],

  [
    '#21: unignore with 1 globstar',
    [
      'foo/*',
      '!foo/bar.js'
    ],
    {
      'foo/bar.js': 0,
      'foo/bar2.js': 1,
      'foo/bar/bar.js': 1
    }
  ],

  [
    '#21: unignore with 2 globstars',
    [
      'foo/**',
      '!foo/bar.js'
    ],
    {
      'foo/bar.js': 0,
      'foo/bar2.js': 1,
      'foo/bar/bar.js': 1
    }
  ],

  [
    'related to #21: several groups of 2 globstars',
    [
      'foo/**/**',
      '!foo/bar.js'
    ],
    {
      'foo/bar.js': 0,
      'foo/bar2.js': 1,
      'foo/bar/bar.js': 1
    }
  ],

  // description  patterns  paths/expect  only
  [
    'ignore dot files',
    [
      '.*'
    ],
    {
      '.a': 1,
      '.gitignore': 1
    }
  ],

  [
    '#14, README example broken in `3.0.3`',
    [
      '.abc/*',
      '!.abc/d/'
    ],
    {
      '.abc/a.js': 1,
      '.abc/d/e.js': 0
    }
  ],

  [
    '#14, README example broken in `3.0.3`, not negate parent folder',
    [
      '.abc/*',
      // .abc/d will be ignored
      '!.abc/d/*'
    ],
    {
      '.abc/a.js': 1,
      // so '.abc/d/e.js' will be ignored
      '.abc/d/e.js': 1
    }
  ],

  [
    'A blank line matches no files',
    [
      ''
    ],
    {
      'a': 0,
      'a/b/c': 0
    }
  ],
  [
    'A line starting with # serves as a comment.',
    ['#abc'],
    {
      '#abc': 0
    }
  ],
  [
    'Put a backslash ("\\") in front of the first hash for patterns that begin with a hash.',
    ['\\#abc'],
    {
      '#abc': 1
    }
  ],
  [
    '#155: spaces after a directory pattern do not anchor it to the root',
    ['bar/  '],
    {
      'bar/': 1,
      'bar/file': 1,
      'foo/bar/': 1,
      'foo/bar/file': 1,
      'foo/baz/bar/file': 1,
      'other/bar': 0,
      'foobar/': 0,
      'barfile': 0
    }
  ],
  [
    '#155: negated directory patterns ignore trailing spaces',
    ['bar/', '!bar/ '],
    {
      'bar/': 0,
      'bar/file': 0,
      'foo/bar/': 0,
      'foo/bar/file': 0
    }
  ],
  [
    '#155: a leading slash still anchors a directory pattern with trailing spaces',
    ['/bar/ '],
    {
      'bar/': 1,
      'bar/file': 1,
      'foo/bar/': 0,
      'foo/bar/file': 0
    }
  ],
  [
    '#155: normalization must not make invalid escapes match paths',
    ['line\\\r\n', 'dir\\/ '],
    {
      'lineundefined': 0,
      'nested/lineundefined': 0,
      'dir/file': 0,
      'nested/dir/file': 0
    }
  ],
  [
    '#155: a run of asterisks right after a literal prefix is regular asterisks (git >= 2.52)',
    [
      'foo**/bar'
    ],
    {
      'foobar': 0,
      'foo/bar': 1,
      'fooxx/bar': 1,
      'foo/x/bar': 0
    }
  ],
  [
    '#155: a**/b treats the asterisk run after a literal prefix as regular asterisks (git >= 2.52)',
    [
      'a**/b'
    ],
    {
      'axy/z/b': 0,
      'axy/b': 1,
      'a/b': 1
    }
  ],
  [
    'chained and adjacent globstars across multi-segment blocks',
    [
      'a/**/b/c/**/d',
      'x/**/**/a/a/**/b',
      '**/p/**/q/**',
      '**/r/**/',
      's/**/r/**/'
    ],
    {
      'a/b/c/d': 1,
      'a/b/x/b/c/y/d': 1,
      'a/b/x/b/y/d': 0,
      'x/a/a/b': 1,
      'x/a/a/a/b': 1,
      'x/a/b': 0,
      'p/q': 0,
      'pp/p/y/q/z': 1,
      'pp/pq/q/z': 0,
      'r/file': 0,
      'r/sub/file': 1,
      'z/r/file': 0,
      'z/r/sub/file': 1,
      's/r/file': 0,
      's/r/sub/file': 1,
      's/z/r/file': 0,
      's/z/r/sub/file': 1
    }
  ],
  [
    'bracket ranges touching or crossing "/" never match "/"',
    [
      'a[.-0]b',
      'c[/-2]d',
      'e[--/]f',
      'g[/]h',
      'i[/-/]j',
      'k[/-.]l',
      'm[+--]n',
      'p[[:\\][:alpha:]]q'
    ],
    {
      'a.b': 1,
      'a0b': 1,
      'a/b': 0,
      'c0d': 1,
      'c2d': 1,
      'c/d': 0,
      'e-f': 1,
      'e.f': 1,
      'e/f': 0,
      'g/h': 0,
      'gh': 0,
      'i/j': 0,
      'k/l': 0,
      'k.l': 0,
      'm,n': 1,
      'm/n': 0,
      'p]q': 1,
      'pbq': 1
    }
  ],
  [
    'adjacent root globstars with re-included directory',
    [
      '**/**',
      '!a/'
    ],
    {
      'a/file': 1,
      'x/y': 1
    }
  ],
  [
    'adjacent root globstars with re-included directory (checkIgnore)',
    [
      '**/**',
      '!a/'
    ],
    {
      'a/': 1,
      'a/file': 1
    },
    false,
    false,
    ['checkIgnore']
  ],
  [
    'anchored adjacent root globstars with re-included directory',
    [
      '/**/**',
      '!a/'
    ],
    {
      'a/file': 1,
      'x/y': 1
    }
  ],
  [
    'anchored adjacent root globstars with re-included directory (checkIgnore)',
    [
      '/**/**',
      '!a/'
    ],
    {
      'a/': 1,
      'a/file': 1
    },
    false,
    false,
    ['checkIgnore']
  ],
  [
    'adjacent directory-only root globstars with re-included directory',
    [
      '**/**/',
      '!a/'
    ],
    {
      'a/file': 0,
      'a/dir/': 1,
      'a/dir/c': 1
    }
  ],
  [
    'adjacent directory-only root globstars with re-included directory (checkIgnore)',
    [
      '**/**/',
      '!a/'
    ],
    {
      'a/': 1,
      'a/file': 0,
      'a/dir/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],
  [
    'anchored adjacent directory-only root globstars with re-included directory',
    [
      '/**/**/',
      '!a/'
    ],
    {
      'a/file': 0,
      'a/dir/': 1,
      'a/dir/c': 1
    }
  ],
  [
    'anchored adjacent directory-only root globstars with re-included directory (checkIgnore)',
    [
      '/**/**/',
      '!a/'
    ],
    {
      'a/': 1,
      'a/file': 0,
      'a/dir/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],
  [
    'Trailing spaces are ignored unless they are quoted with backslash ("\\")',
    [
      'abc\\  ', // only one space left -> (abc )
      'bcd  ',   // no space left -> (bcd)
      'cde \\ ', // two spaces -> (cde  )
      'def '     // no space left -> (def)
    ],
    {
      // nothing to do with backslashes
      'abc\\  ': 0,
      'abc  ': 0,
      'abc ': 1,
      'abc   ': 0,
      'bcd': 1,
      'bcd ': 0,
      'bcd  ': 0,
      'cde  ': 1,
      'cde ': 0,
      'cde   ': 0,
      'def': 1,
      'def ': 0
    }
  ],
  [
    'An optional prefix "!" which negates the pattern; any matching file excluded by a previous pattern will become included again',
    [
      'abc',
      '!abc'
    ],
    {
      // the parent folder is included again
      'abc/a.js': 0,
      'abc/': 0
    }
  ],
  [
    'issue #10: It is not possible to re-include a file if a parent directory of that file is excluded',
    [
      '/abc/',
      '!/abc/a.js'
    ],
    {
      'abc/a.js': 1,
      'abc/d/e.js': 1
    }
  ],
  [
    'we did not know whether the rule is a dir first',
    [
      'abc',
      '!bcd/abc/a.js'
    ],
    {
      'abc/a.js': 1,
      'bcd/abc/a.js': 1
    }
  ],
  [
    'Put a backslash ("\\") in front of the first "!" for patterns that begin with a literal "!"',
    [
      '\\!abc',
      '\\!important!.txt'
    ],
    {
      '!abc': 1,
      'abc': 0,
      'b/!important!.txt': 1,
      '!important!.txt': 1
    }
  ],

  [
    'If the pattern ends with a slash, it is removed for the purpose of the following description, but it would only find a match with a directory',
    [
      'abc/'
    ],
    {
      // actually, node-ignore have no idea about fs.Stat,
      // you should `glob({mark: true})`
      'abc': 0,
      'abc/': 1,

      // Actually, if there is only a trailing slash, git also treats it as a shell glob pattern
      // 'abc/' should make 'bcd/abc/' ignored.
      'bcd/abc/': 1
    }
  ],

  [
    'If the pattern does not contain a slash /, Git treats it as a shell glob pattern',
    [
      'a.js',
      'f/'
    ],
    {
      'a.js': 1,
      'b/a/a.js': 1,
      'a/a.js': 1,
      'b/a.jsa': 0,
      'f/': 1,
      'g/f/': 1
    }
  ],
  [
    'Otherwise, Git treats the pattern as a shell glob suitable for consumption by fnmatch(3) with the FNM_PATHNAME flag',
    [
      'a/a.js'
    ],
    {
      'a/a.js': 1,
      'a/a.jsa': 0,
      'b/a/a.js': 0,
      'c/a/a.js': 0
    }
  ],

  [
    'wildcards in the pattern will not match a / in the pathname.',
    [
      'Documentation/*.html'
    ],
    {
      'Documentation/git.html': 1,
      'Documentation/ppc/ppc.html': 0,
      'tools/perf/Documentation/perf.html': 0
    }
  ],

  [
    'A leading slash matches the beginning of the pathname',
    [
      '/*.c'
    ],
    {
      'cat-file.c': 1,
      'mozilla-sha1/sha1.c': 0
    }
  ],

  [
    'A leading "**" followed by a slash means match in all directories',
    [
      '**/foo'
    ],
    {
      'foo': 1,
      'a/foo': 1,
      'foo/a': 1,
      'a/foo/a': 1,
      'a/b/c/foo/a': 1
    }
  ],

  [
    'consecutive leading "**/" behave as a single "**/"',
    [
      '**/**/foo'
    ],
    {
      'foo': 1,
      'a/foo': 1,
      'a/b/foo': 1
    }
  ],

  [
    'a segment of three or more asterisks behaves as "**"',
    [
      '***/foo',
      'a/****',
      'b/***/c'
    ],
    {
      'foo': 1,
      'x/foo': 1,
      'x/y/foo': 1,
      'xfoo': 0,
      'x/xfoo': 0,
      'a/x': 1,
      'a/x/y': 1,
      'a': 0,
      'b/c': 1,
      'b/x/c': 1,
      'b/x/y/c': 1,
      'b/x': 0
    }
  ],

  [
    // A trailing run excludes what is inside the directory and not the
    //   directory itself, as `a/**` does, so a file inside can still be
    //   re-included. Were the directory excluded, `!a/keep` could not bring
    //   `a/keep` back.
    'a trailing run of asterisks lets a file inside be re-included',
    [
      'a/***',
      '!a/keep'
    ],
    {
      'a/keep': 0,
      'a/other': 1,
      'a/x/y': 1
    }
  ],

  [
    '"/**" matches every path, as "**" does',
    [
      '*',
      '!/**'
    ],
    {
      'a': 0,
      'b/c': 0,
      'b/d/e': 0
    }
  ],

  [
    '"/***" matches every path, as "/**" does',
    [
      'b/**',
      '!/***'
    ],
    {
      'a': 0,
      'b/c': 0,
      'b/d/e': 0
    }
  ],

  [
    // The oracle also checks that the rule reported for each ignored path is
    //   the one `git check-ignore -v` names: here `a.js`, not `*.js`.
    'the last of several rules to match is the one that ignores',
    [
      '*.js',
      'a.js',
      'b.*'
    ],
    {
      'a.js': 1,
      'b.js': 1,
      'c.js': 1,
      'd.css': 0
    }
  ],

  [
    '"/**" ignores every path',
    [
      '/**'
    ],
    {
      'a': 1,
      'b/c': 1,
      'b/d/e': 1
    }
  ],

  [
    // checkIgnore('abc/') matches `/**/` once more without its trailing
    //   slash, as `/**`, which has to match every path there too.
    'checkIgnore: a negated "/**/" re-includes "dir/"',
    [
      '**',
      '!/**/'
    ],
    {
      'abc/': 0,
      'abc/sub/': 0
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    'checkIgnore: "/**/" ignores "dir/" that a later rule does not re-include',
    [
      '/***/',
      '!/**/?bc'
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '"**/foo/bar" matches file or directory "bar" anywhere that is directly under directory "foo"',
    [
      '**/foo/bar'
    ],
    {
      'foo/bar': 1,
      'abc/foo/bar': 1,
      'abc/foo/bar/': 1
    }
  ],

  [
    'A trailing "/**" matches everything inside',
    [
      'abc/**'
    ],
    {
      'abc/a/': 1,
      'abc/b': 1,
      'abc/d/e/f/g': 1,
      'bcd/abc/a': 0,
      'abc': 0
    }
  ],

  [
    // `git check-ignore -- abc/` reports 'abc/' itself as matched by
    //   'abc/**', same family of directory-argument quirk as #77 above.
    //   `.ignores()` keeps treating a bare 'abc/**' as not matching the
    //   folder itself, the same as plain 'abc' -- see the #21 cases below,
    //   which rely on that to let a more specific `!` re-include a path
    //   underneath a folder excluded only by a trailing "/**".
    '#77: a trailing "/**" and the directory it is rooted at, as a path',
    [
      'abc/**'
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: an excluded directory is not re-included by a negated "/**"',
    [
      'abc',
      '!abc/**'
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: an excluded parent is not re-included by a negated "/**"',
    [
      'abc/**',
      '!abc/sub/**'
    ],
    {
      'abc/': 1,
      'abc/sub/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: a negated trailing "/**/" matches the directory itself',
    [
      'abc/**',
      '!abc/**/'
    ],
    {
      'abc/': 0
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: a negated directory pattern does not match its own literal path',
    [
      'abc/**',
      '!abc/'
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: "/*" does not match past the directory itself',
    [
      'abc/**',
      '!abc/*'
    ],
    {
      'abc/': 0,
      'abc/sub/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: a trailing "/*/" or "/**/" matches the directory itself',
    [
      'abc/*/',
      'abc/**/'
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: an escaped trailing star does not match the directory itself',
    [
      'abc/*',
      '!abc/\\*'
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#169: a basename wildcard matches the empty basename',
    [
      '*',
      '!abc/'
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#170: trailing spaces do not hide a trailing "/**" from checkIgnore',
    [
      'abc/** '
    ],
    {
      'abc/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    '#170: trailing spaces do not hide a trailing "/*/" from checkIgnore',
    [
      'abc/**',
      '!abc/*/  '
    ],
    {
      'abc/': 0
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    // git drops one trailing slash, which leaves 'abc/': a path with a slash
    //   of its own, anchored like any other
    'checkIgnore: "abc//" matches "abc/" itself',
    [
      'abc//'
    ],
    {
      'abc/': 1,
      'abc/sub/': 0,
      'x/abc/': 0
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    'checkIgnore: "**//" matches every "dir/"',
    [
      '**//'
    ],
    {
      'abc/': 1,
      'abc/sub/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    // Without its trailing slash, '/' is empty, which matches the empty
    //   basename of every 'dir/'
    'checkIgnore: a lone "/" matches every "dir/"',
    [
      '/'
    ],
    {
      'abc/': 1,
      'abc/sub/': 1
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    'checkIgnore: an unterminated "[" before "//" matches nothing',
    [
      'abc[//'
    ],
    {
      'abc/': 0,
      'abc[/': 0
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    'checkIgnore: a negated "abc//" re-includes "abc/"',
    [
      'abc/**',
      '!abc//'
    ],
    {
      'abc/': 0
    },
    false,
    false,
    ['checkIgnore']
  ],

  [
    'A slash followed by two consecutive asterisks then a slash matches zero or more directories',
    [
      'a/**/b'
    ],
    {
      'a/b': 1,
      'a/x/b': 1,
      'a/x/y/b': 1,
      'b/a/b': 0
    }
  ],

  [
    'A trailing "/**/" matches directories inside but not the parent folder itself',
    [
      'a/**/'
    ],
    {
      'a/f.txt': 0,
      'a/b/': 1,
      'a/b/f.txt': 1,
      'a/deep/nested/x.txt': 1
    }
  ],

  [
    // The same rule in the two shapes that reach the replacer differently:
    //   rooted, and a run of globstars, which is where the leading-globstar
    //   rule meets the trailing one
    'a trailing "/**/" behaves the same when rooted or repeated',
    [
      '/a/**/',
      'b/**/**/'
    ],
    {
      'a/f.txt': 0,
      'a/b/': 1,
      'a/b/f.txt': 1,
      'b/f.txt': 0,
      'b/c/': 1,
      'b/c/f.txt': 1
    }
  ],

  [
    'add a file content',
    readPatterns('.aignore'),
    {
      'abc/a.js': 1,
      'abc/b/b.js': 1,
      '#e': 0,
      '#f': 1
    }
  ],

  // old test cases
  [
    'should excape metacharacters of regular expressions', [
      '*.js',
      '!\\*.js',
      '!a#b.js',
      '!?.js',

      // comments
      '#abc',

      '\\#abc'
    ], {
      '*.js': 0,
      'abc.js': 1,
      'a#b.js': 0,
      'abc': 0,
      '#abc': 1,
      '?.js': 0
    }
  ],

  [
    'issue #2: question mark should not break all things',
    readPatterns('.ignore-issue-2'), {
      '.project': 1,
      // remain
      'abc/.project': 0,
      '.a.sw': 0,
      '.a.sw?': 1,
      'thumbs.db': 1
    }
  ],
  [
    'dir ended with "*"', [
      'abc/*'
    ], {
      'abc': 0
    }
  ],
  [
    'file ended with "*"', [
      'abc.js*'
    ], {
      'abc.js/': 1,
      'abc.js/abc': 1,
      'abc.jsa/': 1,
      'abc.jsa/abc': 1
    }
  ],
  [
    'wildcard as filename', [
      '*.b'
    ], {
      'b/a.b': 1,
      'b/.b': 1,
      'b/.ba': 0,
      'b/c/a.b': 1
    }
  ],
  [
    'slash at the beginning and come with a wildcard', [
      '/*.c'
    ], {
      '.c': 1,
      'c.c': 1,
      'c/c.c': 0,
      'c/d': 0
    }
  ],
  [
    'dot file', [
      '.d'
    ], {
      '.d': 1,
      '.dd': 0,
      'd.d': 0,
      'd/.d': 1,
      'd/d.d': 0,
      'd/e': 0
    }
  ],
  [
    'dot dir', [
      '.e'
    ], {
      '.e/': 1,
      '.ee/': 0,
      'e.e/': 0,
      '.e/e': 1,
      'e/.e': 1,
      'e/e.e': 0,
      'e/f': 0
    }
  ],
  [
    'node modules: once', [
      'node_modules/'
    ], {
      'node_modules/gulp/node_modules/abc.md': 1,
      'node_modules/gulp/node_modules/abc.json': 1
    }
  ],
  [
    'node modules: sub directories',
    [
      'node_modules'
    ], {
      'a/b/node_modules/abc.md': 1
    }
  ],
  [
    'node modules: twice', [
      'node_modules/',
      'node_modules/'
    ], {
      'node_modules/gulp/node_modules/abc.md': 1,
      'node_modules/gulp/node_modules/abc.json': 1
    }
  ],
  [
    'unicode characters in windows paths',
    [
      'test'
    ],
    {
      'some/path/to/test/ignored.js': 1,
      'some/special/path/to/目录/test/ignored.js': 1
    }
  ],

  [
    // Several wildcards in one path segment, separated by literals: 'a*b*c'
    //   matches a segment that starts with 'a', ends with 'c', and has a 'b'
    //   somewhere between, whatever else surrounds them.
    'several wildcards separated by literals in one segment',
    [
      'a*b*c'
    ],
    {
      'abc': 1,
      'axbyc': 1,
      'abxc': 1,
      'aabbcc': 1,
      'a.b.c': 1,
      'abcabc': 1,
      'ac': 0,
      'xabc': 0,
      'abcx': 0
    }
  ],

  // A backslash makes the next character a literal, exactly as git does. Every
  //   expectation here is what `git check-ignore` answers, re-checked against
  //   the real binary by test/git-check-ignore.test.js. (B4, which needs tab-
  //   and no-break-space filenames, lives in the non-Windows block below.)
  [
    // wildmatch(3): a literal star matches only a star. The trailing-wildcard
    //   rewrite must not mistake an escaped star for a wildcard one, or 'a\*'
    //   over-ignores every 'a*' -- 'ab', even plain 'a'.
    'audit B1: a trailing escaped star is a literal star',
    [
      '\\*',
      'a\\*'
    ],
    {
      '*': 1,
      'a*': 1,
      'x': 0,
      'ab': 0,
      'a': 0
    }
  ],
  [
    // An escaped question mark is a literal question mark, not a wildcard, and
    //   the leftover backslash must not corrupt the expression.
    'audit B2: an escaped question mark is a literal question mark',
    [
      'a\\?b'
    ],
    {
      'a?b': 1,
      'axb': 0,
      'ab': 0
    }
  ],
  [
    'an escaped bracket stays literal alongside an escaped space',
    [
      'x\\[y\\ z'
    ],
    {
      'x[y z': 1,
      'nested/x[y z': 1,
      'xy z': 0,
      'x[y  z': 0
    }
  ],
  [
    // A backslash before a character that has a regular-expression meaning --
    //   \d, \b, \1, \/ -- must reach `RegExp` as the plain character, not that
    //   meaning.
    'audit B3: a backslash makes the next character literal, always',
    [
      '\\d',
      'e\\bf',
      '\\1x',
      'g\\/h'
    ],
    {
      'd': 1,
      '5': 0,
      'ebf': 1,
      '1x': 1,
      'g/h': 1
    }
  ],
  [
    // `TRAILING_WILDCARD` and `TRAILING_DOUBLESTAR` carry a pending wildcard
    //   through the replacer chain as U+E000 and U+E001. A pattern may hold
    //   those characters too, and then they are ordinary members of it, the
    //   way an escaped star above is an ordinary star. "The first of them"
    //   below is the pending-wildcard one, "the second" the pending-"/**"
    //   one. (If either constant ever moves to another code point, these
    //   cases must move with it, or they stop testing anything.)
    'audit: a private-use character is an ordinary member of a pattern',
    [
      'a\uE000',
      'b\uE001'
    ],
    {
      'a\uE000': 1,
      'a\uE000/': 1,
      'b\uE001': 1,
      'b\uE001/': 1,
      'ab': 0,
      'ab/': 0,
      'a': 0,
      'axx': 0,
      'b': 0,
      'b/': 0,
      'b/c': 0,
      'bz': 0,
      'bz/': 0
    }
  ],
  [
    'audit: a pattern that is only the first of them matches that name',
    [
      '\uE000'
    ],
    {
      '\uE000': 1,
      'x': 0,
      'a/b': 0
    }
  ],
  [
    'audit: a pattern that is only the second of them matches that name',
    [
      '\uE001'
    ],
    {
      '\uE001': 1,
      'x': 0,
      'a/b': 0
    }
  ],
  [
    'audit: the first of them after a slash is an ordinary member too',
    [
      'a/\uE000'
    ],
    {
      'a/\uE000': 1,
      'a/b': 0
    }
  ],
  [
    'audit: the second of them after a slash is an ordinary member too',
    [
      'a/\uE001'
    ],
    {
      'a/\uE001': 1,
      'a/b': 0
    }
  ],
  [
    'audit: trailing spaces go and leave the first of them ordinary',
    [
      'a\uE000  '
    ],
    {
      'a\uE000': 1,
      'ab': 0,
      'a': 0
    }
  ],
  [
    'audit: trailing spaces leave the second of them ordinary as well',
    [
      'b\uE001  '
    ],
    {
      'b\uE001': 1,
      'bz': 0,
      'b': 0
    }
  ],
  [
    // The escape is taken before the character is looked at, so this one is
    //   held aside by the escape branch rather than by the reserved-character
    //   branch. It pins that order.
    'audit: an escaped private-use character is the same ordinary member',
    [
      'a\\\uE000'
    ],
    {
      'a\uE000': 1,
      'ab': 0,
      'a': 0
    }
  ],
  [
    'audit: the first of them re-includes nothing',
    [
      '*.js',
      'a/**',
      '!\uE000'
    ],
    {
      'b.js': 1,
      'a/b': 1,
      '\uE000': 0,
      'x/y': 0,
      'c.md': 0
    }
  ],
  [
    'audit: the second of them re-includes nothing after a name either',
    [
      '*.js',
      '!a\uE001'
    ],
    {
      'a.js': 1,
      'b.js': 1,
      'a\uE001': 0
    }
  ],
]

// Line terminators are ordinary filename characters for wildcard matching.
// Windows filenames cannot contain LF or CR, but can contain U+2028/U+2029.
const lineTerminators = SHOULD_TEST_WINDOWS
  ? ['\u2028', '\u2029']
  : ['\n', '\r', '\u2028', '\u2029']
lineTerminators.forEach(char => {
  const label = `U+${char.charCodeAt(0).toString(16)}`

  cases.push(
    [
      `a leading globstar matches a directory containing ${label}`,
      '**/target.txt',
      {
        'target.txt': 1,
        [`dir${char}name/target.txt`]: 1,
        [`outer/dir${char}name/deep/target.txt`]: 1,
        [`dir${char}name/other.txt`]: 0,
        [`dir${char}name/target.txt.bak`]: 0
      }
    ],
    [
      `a trailing globstar matches paths containing ${label}`,
      'root/**',
      {
        'root': 0,
        [`root/file${char}name.txt`]: 1,
        [`root/${char}`]: 1,
        [`root/dir${char}name/`]: 1,
        [`root/dir${char}name/deep/file.txt`]: 1,
        [`other/file${char}name.txt`]: 0
      }
    ],
    [
      `a negated leading globstar re-includes paths containing ${label}`,
      ['*.txt', '!**/keep.txt'],
      {
        [`dir${char}name/keep.txt`]: 0,
        [`dir${char}name/drop.txt`]: 1,
        [`dir${char}name/other.md`]: 0
      }
    ],
    [
      `checkIgnore matches a trailing globstar after re-including a directory containing ${label}`,
      ['root/**', '!root/*/'],
      {
        [`root/dir${char}name/`]: 1
      },
      false,
      false,
      ['checkIgnore']
    ]
  )

  // A line of a .gitignore can hold any line terminator but LF
  if (char !== '\n') {
    cases.push([
      `a wildcard before ${label} in a pattern`,
      `a*${char}b`,
      {
        [`a${char}b`]: 1,
        [`ax${char}b`]: 1,
        [`x/axy${char}b`]: 1,
        [`ax${char}c`]: 0
      }
    ])
  }
})

if (!SHOULD_TEST_WINDOWS) {
  cases.push(
    [
      // git drops one CR before each LF, and then the trailing spaces
      'a line loses only its last CR, as git reads it',
      'a\r\r\nb\r \r\nc \r\nd\r',
      {
        'a': 0,
        'a\r': 1,
        'b': 0,
        'b\r': 1,
        'c': 1,
        'c\r': 0,
        'd': 1,
        'd\r': 0
      }
    ],
    [
      'a pattern passed in an array loses only its last CR',
      [
        'a\r\r',
        'b\r\r\n'
      ],
      {
        'a': 0,
        'a\r': 1,
        'b': 0,
        'b\r': 1
      }
    ],
    [
      'a pattern passed in an array may end with blank lines',
      [
        'a\n\r',
        'b\n\n',
        'c\r\n\r',
        'd\n \r',
        'e\r\n \n'
      ],
      {
        'a': 1,
        'b': 1,
        'c': 1,
        'd': 1,
        'e': 1,
        'a\r': 0,
        'c\r': 0
      }
    ],
    [
      'a BOM is dropped before a comment or a "!" is recognized',
      [
        '\uFEFF# x',
        '\uFEFF!a',
        'b'
      ],
      {
        '# x': 0,
        '!a': 0,
        'a': 0,
        'b': 1
      }
    ],
    [
      'a BOM after "!" is part of the pattern',
      [
        '*',
        '!\uFEFF'
      ],
      {
        'a': 1,
        '\uFEFF': 0
      }
    ],
    [
      'a backslash run away from a space stays as it is',
      [
        'x\\\\y\\ z'
      ],
      {
        'x\\y z': 1,
        'x\\y\\ z': 0,
        'xy z': 0
      }
    ],
    [
      '#155: line endings do not turn an unpaired backslash into pattern text',
      [
        'one\\\r\n',
        'two\\\\\r\n',
        'three\\\\\\\r\n',
        'four\\\\\\\\\r\n'
      ],
      {
        'oneundefined': 0,
        'nested/oneundefined': 0,
        'two\\': 1,
        'nested/two\\': 1,
        'three\\undefined': 0,
        'nested/three\\undefined': 0,
        'four\\\\': 1,
        'nested/four\\\\': 1
      }
    ],
    [
      '#155: an escaped final directory slash leaves an invalid pattern',
      [
        'one\\/ ',
        'two\\\\/ ',
        'three\\\\\\/ \r\n',
        'four\\\\\\\\/ \r\n'
      ],
      {
        'one/file': 0,
        'nested/one/file': 0,
        'two\\/file': 1,
        'nested/two\\/file': 1,
        'three\\/file': 0,
        'nested/three\\/file': 0,
        'four\\\\/file': 1,
        'nested/four\\\\/file': 1
      }
    ],
    [
      'an unclosed bracket range ending with an escaped final slash matches nothing (#176)',
      [
        '[0-\\/ ',
        '[a\\/ '
      ],
      {
        '0': 0,
        '0/': 0,
        'a': 0,
        'a/': 0
      }
    ],
    [
      '#155: quoted spaces and backslashes after a slash remain literal',
      [
        'bar/\\ ',
        'baz/\\\\ ',
        'qux/\\\\\\ '
      ],
      {
        'bar/ ': 1,
        'bar/  ': 0,
        'bar/file': 0,
        'foo/bar/ ': 0,
        'baz/\\': 1,
        'baz/\\ ': 0,
        'foo/baz/\\': 0,
        'qux/\\ ': 1,
        'qux/\\': 0,
        'foo/qux/\\ ': 0
      }
    ],
    [
      '#155: an escaped backslash followed by a wildcard matches a backslash path',
      [
        '\\\\*'
      ],
      {
        '\\\\': 1
      }
    ],
    [
      '#155: an escaped asterisk matches a literal asterisk, not a backslash',
      [
        '\\*'
      ],
      {
        '\\': 0,
        '*': 1
      }
    ],
    [
      // git trims only trailing SPACES (dir.c, trim_trailing_spaces: a
      //   single `case ' '`), never tabs or other whitespace. Every
      //   expectation is what `git check-ignore` answers; the tab and
      //   no-break-space filenames keep it out of the Windows run.
      'audit B4: only trailing spaces are trimmed, not all whitespace',
      [
        'a\t',
        'b\u00a0'
      ],
      {
        'a': 0,
        'a\t': 1,
        'b': 0,
        'b\u00a0': 1
      }
    ],
    [
      '#68: ignore test for files named ...',
      [
        '/...',
        '/.....'
      ],
      {
        '...': 1,
        '....': 0,
        '.....': 1,
        '......': 0
      }
    ],
    [
      '#68: file named ...',
      [],
      {
        '...': 0,
        '....': 0,
        '.....': 0
      }
    ],
    [
      '#130: consequent escaped backslashes with whitespaces',
      [
        'a\\\\ ',
        'a\\\\ b',
        'a\\\\\\ b'
      ],
      {
        'a\\': 1,
        'a\\ b': 1,
        'a\\\\ b': 0,
        'a\\\\\\ b': 0
      }
    ],
    [
      '#81: invalid trailing backslash at the end should not throw, test non-windows env only',
      [
        'test\\',
        'testa\\\\',
        '\\',
        'foo/*',
        // test negative pattern
        '!foo/test\\'
      ],
      {
        'test': 0,
        'test\\': 0,
        'testa\\': 1,
        '\\': 0,
        'foo/test\\': 1
      }
    ],
    [
      'linux: back slashes on paths',
      [
        'a',
        'b\\\\c'
      ],
      {
        'b\\c/a.md': 1,
        'a\\b/a.js': 0,
        'a\\b/a': 1,
        'a/a.js': 1
      }
    ],
    [
      '#59: test cases for linux only',
      [
        'src/\\[foo\\]',              // 1 -> 0
        'src/\\[foo2\\\\]',           // 2 -> 1
        'src/\\[foo3\\\\\\]',         // 3 -> 1
        'src/\\[foo4\\\\\\\\]',       // 4 -> 2
        'src/\\[foo5\\\\\\\\\\]',     // 5 -> 2
        'src/\\[foo6\\\\\\\\\\\\]',   // 6 -> 3

        'src/\\[bar]',

        'src/[e\\\\]',
        's/[f\\\\\\\\]',

        's/[a-z0-9]'
      ],
      {
        'src/[foo]': 1,
        'src/[foo2\\]': 1,

        // Seems the followings are side-effects,
        // however, we will implement these
        'src/[foo3\\]': 1,
        'src/[foo4\\\\]': 1,
        'src/[foo5\\\\]': 1,
        'src/[foo6\\\\\\]': 1,

        'src/[bar]': 1,

        'src/e': 1,
        'src/\\': 1,
        's/f': 1,
        's/\\': 1,

        's/a': 1,

        's/0': 1
      }
    ],
    [
      // A quoted backslash -- the pattern's own `\\` -- stands for one literal
      //   backslash, and whatever follows keeps the meaning it would have had
      //   on its own. These cases live here rather than in the shared list
      //   because their paths hold backslashes, which the win32 variant
      //   rewrites into separators.
      'audit: a quoted backslash before a regex metacharacter',
      [
        'a\\\\.',
        'b\\\\$',
        'c\\\\+',
        'd\\\\^',
        'e\\\\(',
        'f\\\\)'
      ],
      {
        'a\\.': 1,
        'a\\z': 0,
        'a.': 0,
        'a': 0,
        'b\\$': 1,
        'b\\z': 0,
        'b$': 0,
        'b': 0,
        'c\\+': 1,
        'c\\z': 0,
        'c+': 0,
        'c': 0,
        'd\\^': 1,
        'd\\z': 0,
        'd^': 0,
        'd': 0,
        'e\\(': 1,
        'e\\z': 0,
        'e(': 0,
        'e': 0,
        'f\\)': 1,
        'f\\z': 0,
        'f)': 0,
        'f': 0
      }
    ],
    [
      // Alone, because a pattern of its own: in its own group so the
      //   cases above fail for their own reason and not for this one.
      'audit: a quoted backslash before an alternation metacharacter',
      [
        'a\\\\|'
      ],
      {
        'a\\|': 1,
        'a\\z': 0,
        'a|': 0,
        'a': 0,
        'z': 0,
        'y/z': 0
      }
    ],
    [
      // A trailing `{` is already only itself to a regular expression, so
      //   the first pattern here never broke and is a control; a `{` that
      //   opens a quantifier is the one that did.
      'audit: a quoted backslash before a brace',
      [
        'a\\\\{',
        'b\\\\{2}',
        'c\\\\{3,2}'
      ],
      {
        'a\\{': 1,
        'a\\z': 0,
        'b\\{2}': 1,
        'b\\\\': 0,
        'b\\': 0,
        'c\\{3,2}': 1,
        'c\\': 0
      }
    ],
    [
      // Two quoted backslashes: the length of the run is what the two
      //   counts disagreed over, so it is worth its own case.
      'audit: two quoted backslashes before a regex metacharacter',
      [
        'a\\\\\\\\.',
        'b\\\\\\\\('
      ],
      {
        'a\\\\.': 1,
        'a\\\\z': 0,
        'b\\\\(': 1,
        'b\\\\z': 0
      }
    ],
    [
      // A star after a quoted backslash is still a wildcard. The last
      //   pattern is a control: a single trailing star never broke.
      'audit: a quoted backslash before a wildcard run',
      [
        'a\\\\**',
        'b\\\\*c',
        'd\\\\*'
      ],
      {
        'a\\': 1,
        'a\\x': 1,
        'a': 0,
        'ax': 0,
        'b\\c': 1,
        'b\\xc': 1,
        'bc': 0,
        'b\\': 0,
        'd\\': 1,
        'd\\z': 1,
        'd*': 0,
        'd': 0
      }
    ],
    [
      // And before a run the chain rewrites into a group of its own.
      'audit: a quoted backslash before a slash-doublestar run',
      [
        '\\\\/**/x'
      ],
      {
        '\\/y/x': 1,
        '\\/x': 1,
        'a/y/x': 0,
        '\\': 0
      }
    ]
  )
}

const cases_to_test_only = cases.filter(c => c[3])

const real_cases = cases_to_test_only.length
  ? cases_to_test_only
  : cases

exports.cases = iteratee => {
  real_cases.forEach(single => {
    const [
      description,
      patterns,
      paths_object,
      test_only,
      skip_test_fixture,
      scopes = false
    ] = single

    // All paths to test
    const paths = Object.keys(paths_object)

    // paths that NOT ignored
    let expected = paths
    .filter(p => !paths_object[p])
    .sort()

    function expect_result (t, result, mapper) {
      if (mapper) {
        expected = expected.map(mapper)
      }

      t.same(result.sort(), expected.sort())
    }

    iteratee({
      description,
      patterns,
      paths_object,
      test_only,
      skip_test_fixture,
      paths,
      scopes,
      expected,
      expect_result
    })
  })
}

// For local testing purpose
const ENV_KEYS = [
  'IGNORE_ONLY_FILTER',
  'IGNORE_ONLY_CREATE_FILTER',
  'IGNORE_ONLY_IGNORES',
  'IGNORE_ONLY_CHECK_IGNORE',
  'IGNORE_ONLY_WIN32',
  'IGNORE_ONLY_FIXTURES',
  'IGNORE_ONLY_OTHERS'
]

const envs = {}
let hasOnly = false
ENV_KEYS.forEach(key => {
  const value = !!process.env[key]
  envs[key] = value

  if (value) {
    hasOnly = true
  }
})

exports.checkEnv = key => hasOnly
  ? !!envs[key]
  : true

exports.IS_WINDOWS = IS_WINDOWS
exports.SHOULD_TEST_WINDOWS = SHOULD_TEST_WINDOWS

// Keep line separators out of TAP assertion names.
exports.displayPath = value => JSON.stringify(value)
.replace(/\u2028/g, '\\u2028')
.replace(/\u2029/g, '\\u2029')

exports.debug = debug
