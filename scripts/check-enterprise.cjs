// Run from the repository root with node scripts/check-enterprise.cjs. No network.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const ts = require('typescript')
const src = path.resolve(__dirname, '../src')
const modules = new Map()
function load(name, from = src) {
  const resolved = name.startsWith('@/') ? path.resolve(src, name.slice(2)) : path.resolve(from, name)
  if (resolved.endsWith('.json')) return require(resolved)
  if (modules.has(resolved)) return modules.get(resolved)
  const js = ts.transpileModule(fs.readFileSync(resolved + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2020 }
  }).outputText
  const exports = {}
  modules.set(resolved, exports)
  new Function('exports', 'require', js)(exports, dependency => load(dependency, path.dirname(resolved)))
  return exports
}
const { derivePlatformState } = load('@/lib/intelligence')
const { generateExecutiveReport } = load('@/lib/reports')
const { isChangePlan } = load('@/lib/changeData')
const { localize } = load('@/i18n/messages')
const { calendarDay } = load('@/lib/portfolioDerived')
const today = calendarDay('2025-03-16')
const group = { id: 'ops', name: 'Logistique', size: 80, target: 75, impact: 'high', stance: 'neutral', signal: 'none', evidence: 'Note interne test' }
const pulse = { id: 'p', groupId: 'ops', date: '2025-03-15', active: 0, respondents: 45, population: 80, informed: 42, understand: 39, support: 34, participate: 19 }
const action = { id: 't', title: 'Atelier confidentiel test', owner: 'Camille', groupId: 'ops', done: false, dueDate: '2025-03-12', lever: 'training' }
const base = { sponsor: 'Direction', rationale: 'Réduire les délais', groups: [group], actions: [], pulses: [], review: null }
const project = {
  status: 'on-track', owner: 'Lou', budgetPlanned: 120000, budgetSpent: 60000,
  progress: 50, impactScore: 90, riskScore: 20, startDate: '2025-01-01', dueDate: '2025-06-30',
  tags: [], dependencies: [], phase: 'Build', description: '',
}
const rows = [
  { ...project, id: 'erp', name: 'ERP Nord', changePlan: { ...base, pulses: [pulse] } },
  { ...project, id: 'crm', name: 'CRM Sud', changePlan: { ...base, actions: [action, { ...action, id: 'done', done: true }, { ...action, id: 'due', dueDate: '2025-03-16' }], pulses: [{ ...pulse, active: null }] } },
  { ...project, id: 'ged', name: 'Archives', status: 'completed', progress: 100, changePlan: { ...base, groups: [group, { ...group, id: 'it', name: 'IT' }], pulses: [{ ...pulse, active: 60 }, { ...pulse, id: 'other', groupId: 'it', active: 20, population: 20, respondents: 20, informed: 20, understand: 18, support: 14, participate: 9 }] } },
]
rows.forEach(x => assert.ok(isChangePlan(x.changePlan)))
for (const locale of ['fr','en','de','ja','zh','ru']) {
  const copy = text => localize(locale, text)
  const intel = derivePlatformState(rows, today, locale)
  const { adoptionByProject: plans, insights, forecast } = intel
  const report = generateExecutiveReport(intel, 'Nord & Sud', locale)
  const section = heading => report.sections.find(x => x.heading === copy(heading))?.body
  const usage = section('Adoption sur 28 jours')
  const priorities = section('Points prioritaires')
  const bars = heading => report.sections.find(x => x.heading === copy(heading))?.chart.rows
  assert.deepEqual(bars('Situation financière').map(x => x.fraction), [1, .5, 5/6])
  assert.deepEqual(bars('Risques des initiatives ouvertes').map(x => x.fraction), [0, 0, 1])
  assert.deepEqual(bars('Adoption sur 28 jours').map(x => x.fraction), [0, null, .8])
  assert.deepEqual(bars('Avancement moyen par phase').map(x => x.fraction), [.67])
  assert.match(report.sections.find(x => x.copilot).body, /CRM Sud/)
  assert.equal(plans.length, 3, 'A project without usage data must remain visible')
  assert.equal(plans[0].percentage, 0)
  assert.equal(plans[1].percentage, null)
  assert.equal(plans[1].openActions, 2)
  assert.equal(plans[1].overdueActions, 1)
  assert.equal(plans[2].percentage, 80)
  assert.ok(usage.includes('0/80') && usage.includes('80/100') && !usage.includes('0/0'))
  assert.ok(usage.includes('CRM Sud') && usage.includes(copy('Non mesuré')))
  assert.ok(priorities.includes('CRM Sud') && priorities.includes('ERP Nord'))
  assert.ok(!priorities.includes('Archives'))
  assert.equal(new Set(insights.map(i => i.id)).size, insights.length)
  assert.ok(!/Atelier confidentiel test|Note interne test|NaN|undefined|\{\w+\}/.test(report.sections.map(s=>s.body).join('\n')))
  assert.equal(forecast.totalSpent, 180000)
  assert.equal(forecast.projectedTotal, 300000)
  assert.equal(forecast.totalPlanned, 360000)
}
const portfolio = items => derivePlatformState(items, today)
assert.equal(generateExecutiveReport(portfolio([])).sections.some(s => s.chart || s.copilot), false)
const closed = generateExecutiveReport(portfolio([{ ...rows[2], budgetPlanned: 0, budgetSpent: 0 }]))
assert.ok(closed.sections.some(s => s.body === 'Aucune initiative ouverte.'))
assert.ok(closed.sections.find(s => s.copilot).body.includes('budget prévu est nul'))
assert.ok(!/NaN|Infinity|0\/0/.test(JSON.stringify(closed)))
for (const [age, expected] of [[28, 0], [29, 1]]) {
  const asOf = calendarDay(pulse.date) + age
  const snapshot = derivePlatformState(rows, asOf)
  assert.equal(snapshot.adoptionByProject[2].stale, 2 * expected)
  assert.equal(snapshot.adoptionByProject[1].stale, 0)
  assert.equal(snapshot.adoptionByProject[2].percentage, 80)
  assert.equal(snapshot.insights.some(i => i.projectId === 'ged'), !!expected)
}
assert.equal(portfolio([]).adoptionByProject.length, 0)
assert.equal(portfolio([{ ...rows[0], budgetPlanned: 0 }]).forecast.overrunPct, null)
const cents = portfolio([0.1, 0.2].map((amount, i) => ({...project, id: String(i), name: 'Cents', status: 'completed', budgetPlanned: i ? 0 : 0.3, budgetSpent: amount})))
assert.equal(cents.forecast.totalSpent, 0.30)
assert.equal(cents.forecast.projectedTotal, cents.forecast.totalPlanned)
async function checkPdfConsent() {
  let consent = false
  const calls = []
  modules.set(path.join(src, 'lib/dataPolicy'), { hasDataConsent: () => consent })
  modules.set(path.join(src, 'lib/apiClient'), {
    isApiEnabled: () => true,
    apiResponse: async (route, options) => {
      calls.push({route, options})
      return new Response('%PDF-test')
    },
  })
  const { downloadExecutivePdfFromApi } = load('@/services/exportsApi')
  assert.equal(await downloadExecutivePdfFromApi('fr', true), null)
  assert.equal(calls.length, 0)
  consent = true
  await downloadExecutivePdfFromApi('de')
  assert.equal(calls[0].route, '/api/v1/exports/executive/download?locale=de')
  assert.equal(calls[0].options.body, undefined)
  await downloadExecutivePdfFromApi('ja', true)
  assert.equal(calls[1].route, '/api/v1/exports/executive/analysis')
  assert.equal(calls[1].options.method, 'POST')
  assert.deepEqual(JSON.parse(calls[1].options.body), { locale: 'ja', consentAccepted: true })
  consent = false
  assert.equal(await downloadExecutivePdfFromApi('ja', true), null)
  assert.equal(calls.length, 2)
}
checkPdfConsent().then(() => {
  console.log('Enterprise portfolio OK: adoption, overdue actions, confidential notes, budgets, charts, PDF consent, six languages.')
}).catch(error => { console.error(error); process.exitCode = 1 })
