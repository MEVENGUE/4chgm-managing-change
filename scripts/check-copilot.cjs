// Run with node scripts/check-copilot.cjs. No API credentials, network or localStorage required.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const ts = require('typescript')
const src = path.resolve(__dirname, '../src')
const modules = new Map()
function load(name, from = src) {
  if (name === '@/services/knowledge') {
    return { retrieve: () => [], summarizeDocument: text => text }
  }
  const base = name.startsWith('@/') ? path.resolve(src, name.slice(2)) : path.resolve(from, name)
  if (base.endsWith('.json')) return require(base)
  const file = base + '.ts'
  if (modules.has(file)) return modules.get(file)
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2020 }
  }).outputText
  const exports = {}
  modules.set(file, exports)
  new Function('exports', 'require', js)(exports, dependency => load(dependency, path.dirname(file)))
  return exports
}

const { localize } = load('@/i18n/messages')
const { LOCALES } = load('@/i18n/config')
const { QUICK_PROMPTS, portfolioShortcut, portfolioAnswer, portfolioContext, generateAnswer,
  generateAnswerWithAttachments, streamAnswerText } = load('@/services/ai')
const { calendarDay } = load('@/lib/portfolioDerived')
const today = calendarDay('2026-03-04') // Wednesday
const base = {
  id: 'ops', name: 'Fonderie', owner: 'Camille', progress: 50, status: 'on-track',
  riskScore: 40, impactScore: 30, phase: 'Build', budgetPlanned: 100, budgetSpent: 20,
  dueDate: '2026-03-09', changePlan: { actions: [
    { title: 'Rattrapage', owner: 'Lina', done: false, dueDate: '2026-02-01' },
    { title: 'Atelier clos', owner: 'Lina', done: true, dueDate: '2026-03-08' },
    { title: 'Pilote', owner: 'Lina', done: false, dueDate: '2026-03-08' },
  ] },
}
const projects = [
  base,
  { ...base, id: 'erp', name: 'Bascule', changePlan: null, budgetSpent: 110.25, riskScore: 45, dueDate: '2026-03-05' },
  { ...base, id: 'rh', name: 'Saisie', changePlan: null, status: 'at-risk', riskScore: 15, dueDate: '' },
  { ...base, id: 'end', name: 'Clôture', changePlan: null, status: 'completed', riskScore: 100, dueDate: '2026-03-05' },
]
for (const locale of LOCALES) {
  for (const { id, prompt } of QUICK_PROMPTS) {
    const query = localize(locale, prompt)
    assert.equal(portfolioShortcut(query, locale), id)
    assert.equal(portfolioShortcut(query + ' 2026', locale), undefined)
    assert.equal(portfolioAnswer(id, [], locale).content, localize(locale, 'Ce portefeuille ne contient aucune initiative.'))
  }
  const ask = id => portfolioAnswer(id, projects, locale, today).content
  const cost = ask('cost')
  assert.match(cost, /Bascule/)
  assert.match(cost, /10[,.]25/)
  assert.doesNotMatch(cost, /Fonderie|Clôture|Saisie|680|Sprint/)
  const risk = ask('risk')
  assert.match(risk, /Bascule.*45\/100/)
  assert.match(risk, /Saisie.*15\/100/)
  assert.doesNotMatch(risk, /Clôture|Fonderie/)
  const week = ask('week')
  assert.match(week, /Rattrapage.*Lina.*Bascule.*Pilote/s)
  assert.doesNotMatch(week, /Atelier clos|Clôture|Saisie/)
  const roadmap = ask('roadmap')
  assert.match(roadmap, /Bascule.*Fonderie.*Saisie/s)
  assert.doesNotMatch(roadmap, /Clôture/)
}
const api = portfolioContext(projects)
assert.deepEqual(Object.keys(api).sort(), ['atRisk', 'avgHealth', 'overrunPct', 'total'])
assert.equal(api.atRisk, 1)
assert.ok(Number.isInteger(api.overrunPct))
const noBudget = [{ ...base, budgetPlanned: 0 }]
assert.equal(portfolioContext(noBudget).overrunPct, null)
assert.match(portfolioAnswer('cost', noBudget, 'fr').content, /Fonderie.*\+20/)
assert.match(generateAnswer('Bonjour', { locale: 'fr', portfolio: portfolioContext(noBudget) }, noBudget).content, /Non mesuré/)
assert.match(generateAnswer('budget', { locale: 'en' }, projects).content, /Bascule/)
assert.match(generateAnswerWithAttachments('budget', [{title:'Projet RH', text:'Préparer un test.'}]).content, /Préparer un test/)
;(async () => {
  const text = 'Test  avec\n\nplusieurs   espaces. ' + 'x '.repeat(400)
  let last = ''
  let count = 0
  for await (const chunk of streamAnswerText(text)) {
    assert.ok(chunk.startsWith(last))
    last = chunk
    count++
  }
  assert.equal(last, text)
  assert.ok(count > 1 && count <= 90)
  console.log('Copilot shortcuts, privacy, calendar, budget, localized summaries and streaming passed.')
})().catch(err => { console.error(err); process.exitCode = 1 })
