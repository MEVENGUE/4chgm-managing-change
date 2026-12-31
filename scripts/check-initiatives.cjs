// node scripts/check-initiatives.cjs | Runs locally without an API or browser.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const ts = require('typescript')
const src = path.resolve(__dirname, '../src')

function load(name, from = src) {
  const file = name.startsWith('@/') ? path.resolve(src, name.slice(2)) : path.resolve(from, name)
  if (file.endsWith('.json')) return require(file)
  const js = ts.transpileModule(fs.readFileSync(file + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2020 }
  }).outputText
  const exports = {}
  new Function('exports', 'require', js)(exports, dependency => load(dependency, path.dirname(file)))
  return exports
}

const { selectInitiatives, wouldCreateCycle, projectSearch, projectChanges } = load('@/components/projects/initiativeSelection')
const { healthScore, validDependencies } = load('@/types/projects')
const today = Date.UTC(2026, 11, 1) / 86_400_000
const data = {
  name: 'ERP', owner: 'Aïcha', tags: ['Supply, Europe'], phase: 'Build', description: 'Facturation',
  status: 'at-risk', startDate: '2026-03-01', dueDate: '2026-11-30', riskScore: 90, progress: 60,
  impactScore: 80, budgetPlanned: 10000, budgetSpent: 10000.01, dependencies: [],
}
const erp = { ...data, id: 'a', version: 3 }
const hr = { ...erp, id: 'b', name: 'Paie RH', owner: 'Léa', tags: [], status: 'on-track', riskScore: 35,
  dueDate: '2026-12-01', budgetPlanned: 40000, budgetSpent: 8000, dependencies: ['a'] }
const projects = [erp, hr]
const select = (patch, list = projects) => selectInitiatives(list, {
  search: '', status: 'all', signal: null, sort: 'recent', ...patch,
}, 'fr', today)
const ids = result => result.filtered.map(item => item.id)

assert.equal(select().stats.spent, 18000.01)
const result = select({ search: ' ERP Aicha   europe realisation' })
assert.deepEqual(ids(result), ['a'])
assert.deepEqual(result.stats, { spent: 10000.01, planned: 10000, atRisk: 1, health: healthScore(erp) })
assert.deepEqual(result.signals, { late: 1, overBudget: 1, waiting: 0 })
assert.deepEqual(select({ search: 'absent' }).stats, { spent: 0, planned: 0, atRisk: 0, health: null })
assert.deepEqual(ids(select({ status: 'on-track', signal: 'late' })), [])
assert.deepEqual(ids(select({ search: 'Lea', signal: 'waiting' })), ['b'])
assert.equal(select({ signal: 'late' }).counts.get('all'), 1)
assert.equal(select({ signal: 'overBudget' }).counts.get('at-risk'), 1)
assert.deepEqual(ids(select({ sort: 'budget' })), ['b', 'a'])
assert.deepEqual(ids(select({})), ['a', 'b']) // sorting must not reorder the stored portfolio
assert.equal(select({}, [{ ...erp, budgetSpent: .1 }, { ...hr, budgetSpent: .2 }]).stats.spent, .3)

const done = { ...erp, status: 'completed' }
const pending = { ...hr, id: 'c', dueDate: '', budgetPlanned: 0, budgetSpent: 1, dependencies: ['b'] }
const extended = [done, hr, pending]
assert.deepEqual(ids(select({ signal: 'late' }, extended)), [])
assert.deepEqual(ids(select({ signal: 'overBudget' }, extended)), ['a', 'c'])
assert.deepEqual(ids(select({ search: 'RH', signal: 'waiting' }, extended)), ['c'])
assert.deepEqual(ids(select({ signal: 'waiting' }, [{ ...pending, dependencies: ['unknown'] }])), ['c'])
assert.equal(projectSearch('build Europe', 'en')(erp), true)
assert.deepEqual(projectChanges(erp, { ...data, tags: [...erp.tags] }), {})
assert.deepEqual(projectChanges(erp, { ...data, owner: '', budgetSpent: 0 }), { owner: '', budgetSpent: 0 })
assert.deepEqual(projectChanges(hr, { ...data, name: hr.name, owner: hr.owner, tags: hr.tags,
  dueDate: hr.dueDate, status: hr.status, riskScore: hr.riskScore, budgetSpent: hr.budgetSpent,
  budgetPlanned: hr.budgetPlanned }), { dependencies: [] })

const graph = Array.from({ length: 1500 }, (_, i) =>
  ({ ...hr, id: String(i), dependencies: i ? [String(i - 1)] : [] }))
assert.equal(wouldCreateCycle(graph).size, 0)
const blocked = wouldCreateCycle(graph, '400')
assert.equal(blocked.size, 1100)
for (const id of ['0', '399', '400', '401', '1499']) {
  assert.equal(blocked.has(id), !validDependencies(graph, '400', [id]))
}
console.log('Initiatives: filtered totals, alerts, dependencies, changes and 1500-project graph passed.')
