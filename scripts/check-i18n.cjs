// Run with node scripts/check-i18n.cjs. No network or browser required.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const ts = require('typescript')
const root = path.resolve(__dirname, '../src')

function load(name) {
  const file = path.join(root, 'i18n', name + '.ts')
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2020 }
  }).outputText
  const exports = {}
  new Function('exports', 'require', js)(exports, require('node:module').createRequire(file))
  return exports
}

const { LOCALES, preferredLocale } = load('config')
const { getDictionary, translate } = load('dictionaries')
const { localize } = load('messages')
const fields = s => (s.match(/\{\w+\}/g) || []).sort()
const flatten = (obj, prefix = '') => Object.entries(obj).flatMap(([key, val]) =>
  typeof val === 'string' ? [[prefix + key, val]] : flatten(val, prefix + key + '.'))
const common = Object.fromEntries(flatten(getDictionary('fr')))
const entries = new Set()

// Check the full text of the public, consent and workspace flows, including
// list entries and placeholders that TypeScript's string types cannot check.
const sections = {
  public: Object.fromEntries(LOCALES.map(lang => [lang, load('public/' + lang).default])),
}
for (const name of ['consent', 'cookies', 'cookieBanner', 'terms', 'privacy']) {
  sections[name] = load('legal/' + name)[name]
}
for (const name of ['catalog', 'profile', 'setup', 'team']) {
  sections[name] = load('settings/' + name)[name + 'Text']
}
let sectionFields = 0
for (const [section, translations] of Object.entries(sections)) {
  const reference = Object.fromEntries(flatten(translations.fr))
  sectionFields += Object.keys(reference).length
  for (const locale of LOCALES) {
    const data = Object.fromEntries(flatten(translations[locale]))
    const label = locale + ' / ' + section
    assert.deepEqual(Object.keys(data).sort(), Object.keys(reference).sort(), label)
    for (const [key, val] of Object.entries(data)) {
      assert.ok(val.trim(), label + ' / ' + key)
      assert.deepEqual(fields(val), fields(reference[key]), label + ' / ' + key)
    }
  }
}

for (const locale of LOCALES) {
  const dict = Object.fromEntries(flatten(getDictionary(locale)))
  assert.deepEqual(Object.keys(dict).sort(), Object.keys(common).sort(), locale)
  for (const [key, val] of Object.entries(dict)) {
    assert.ok(val.trim(), locale + ' / ' + key)
    assert.deepEqual(fields(val), fields(common[key]), locale + ' / ' + key)
  }
  assert.equal(preferredLocale('xx-YY, ' + locale.toUpperCase() + '-XX;q=0.8'), locale)
  assert.equal(preferredLocale('de', locale), locale)
  assert.equal(localize(locale, 'Unlisted project'), 'Unlisted project')
  assert.ok(localize(locale, 'Supprimer définitivement « {name} » ?', { name: '$& <A>' }).includes('$& <A>'))
}
assert.equal(preferredLocale('ja;q=0, uk, en;q=0.8, de;q=0.9'), 'de')
assert.equal(preferredLocale(null, 'xx'), 'fr')
assert.equal(translate({ line: '{name} {name}' }, 'line', { name: '$&' }), '$& $&')
for (const name of ['messages','initiatives','documents','assistant','metrics','change','changeEditor','chatScroll']) {
  const data = require(path.join(root, 'i18n', name + '.json'))
  for (const [key, values] of Object.entries(data)) {
    entries.add(key)
    for (const locale of LOCALES) {
      const value = values[locale]
      assert.ok(typeof value === 'string' && value.trim(), locale + ' / ' + key)
      assert.deepEqual(fields(value), fields(key), locale + ' / ' + key)
    }
  }
}

const errors = []
for (const file of fs.readdirSync(root, { recursive: true })) {
  if (!/\.tsx?$/.test(file)) continue
  const project = /[\\/]projects[\\/]/.test(file)
  const src = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'), ts.ScriptTarget.Latest, true)
  function check(node) {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text
      const arg = node.arguments[name === 'localize' ? 1 : 0]
      if (arg && ts.isStringLiteral(arg) && ['copy', 'localize', 't'].includes(name)) {
        const exists = name === 't' && !project ? Object.hasOwn(common, arg.text) : entries.has(arg.text)
        if (!exists) errors.push(file + ' / ' + arg.text)
      }
    }
    ts.forEachChild(node, check)
  }
  check(src)
}
assert.deepEqual(errors, [], 'Missing messages: ' + errors.join(', '))
console.log(LOCALES.length + ' languages, ' + Object.keys(common).length + ' common keys, ' + entries.size + ' interface messages, ' + sectionFields + ' section fields verified.')
