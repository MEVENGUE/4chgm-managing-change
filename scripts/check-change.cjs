// Run with node scripts/check-change.cjs. The API client is replaced in memory.
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const ts = require('typescript')
const client = {}
const src = path.resolve(__dirname, '../src')
function load(name, from = src) {
  if (name === '@/lib/apiClient') return client
  const file = name.startsWith('@/') ? path.resolve(src, name.slice(2) + '.ts') : path.resolve(from, name + '.ts')
  const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText
  const exports = {}
  new Function('exports', 'require', js)(exports, dependency => load(dependency, path.dirname(file)))
  return exports
}

const { emptyPlan, isChangePlan, latest, history, rate, adoption, overlaps } = load('@/lib/changeData')
const { underTarget, suggestion, reviewMetrics, changeReport } = load('@/lib/changeSummary')
const { parseProjects, createProjectOnApi, updateProjectOnApi } = load('@/services/projectsApi')
const group = {
  id: 'ops', name: 'Équipe', size: 50, impact: 'high', stance: 'neutral',
  signal: 'none', evidence: '', target: 75,
}
const action = {
  id: 'a', groupId: 'ops', title: 'Atelier', owner: 'Camille', lever: 'training',
  dueDate: '2024-02-29', done: true,
}
const pulse = {
  id: 'p', groupId: 'ops', date: '2024-02-29', population: 100, respondents: 10,
  informed: 10, understand: 8, support: 5, participate: 0, active: 80,
}
const review = {
  decision: 'conditional', authority: 'Direction', date: '2024-03-01',
  reason: 'Pilote', rollback: 'Rétablir la version précédente',
}
const plan = { ...emptyPlan(), groups: [group], actions: [action], pulses: [pulse], review }
assert.ok(isChangePlan(emptyPlan()))
assert.ok(isChangePlan(plan))
assert.ok(isChangePlan({ ...plan, pulses: [{ ...pulse, date: new Date().toISOString().slice(0, 10) }] }))
assert.ok(!isChangePlan(null))
for (const patch of [
  { sponsor: 'x'.repeat(101) }, { rationale: 'x'.repeat(601) }, { extra: 1 }, { groups: [] },
  { review: undefined }, { pulses: null }, { actions: {} },
  { groups: [group, { ...group, name: 'Autre' }] },
  { groups: [group, { ...group, id: 'z', name: ' e\u0301QUIPE ' }] },
  { actions: [action, action] }, { pulses: [pulse, { ...pulse, date: '2024-01-01' }] },
  { pulses: [pulse, { ...pulse, id: 'other' }] },
]) assert.equal(isChangePlan({ ...plan, ...patch }), false, JSON.stringify(patch))

function reject(field, patches) {
  for (const patch of patches) {
    const row = { ...(field === 'review' ? review : plan[field][0]), ...patch }
    const value = { ...plan, [field]: field === 'review' ? row : [row] }
    assert.equal(isChangePlan(value), false, field + ' ' + JSON.stringify(patch))
  }
}
reject('groups', [
  { id: 'x y' }, { id: 'x'.repeat(65) }, { name: ' ' }, { name: 'x'.repeat(81) }, { size: 0 },
  { size: 1.5 }, { size: 10_000_001 }, { target: 0 }, { target: 101 }, { stance: 'other' },
  { impact: 1 }, { signal: 'unknown' }, { evidence: 'x'.repeat(401) }, { extra: 1 },
])
reject('actions', [
  { groupId: 'gone' }, { group_id: 'ops' }, { lever: 'other' }, { title: '' }, { title: 'x'.repeat(161) },
  { owner: ' ' }, { owner: 'x'.repeat(101) }, { done: 1 }, { dueDate: '2023-02-29' }, { dueDate: '2024-2-1' },
])
reject('pulses', [
  { groupId: 'gone' }, { date: '9999-12-31' }, { date: '2024-04-31' }, { date: '0000-01-01' },
  { population: 0 }, { population: 10_000_001 }, { respondents: 0 }, { respondents: 101 },
  { informed: 11 }, { understand: -1 }, { support: 1.2 }, { participate: '0' },
  { active: undefined }, { active: -1 }, { active: 101 }, { active: true }, { extra: 1 },
])
reject('review', [
  { decision: 'other' }, { authority: ' ' }, { authority: 'x'.repeat(101) }, { date: '' },
  { reason: ' ' }, { reason: 'x'.repeat(501) }, { rollback: '' }, { rollback: 'x'.repeat(501) }, { extra: 1 },
])
for (const [field, limit, make] of [
  ['groups', 40, i => ({ ...group, id: 'g' + i, name: 'Group ' + i })],
  ['actions', 200, i => ({ ...action, id: 'a' + i })],
  ['pulses', 400, i => ({ ...pulse, id: 'p' + i, date: new Date(i * 86400000).toISOString().slice(0, 10) })],
]) {
  const value = { ...emptyPlan(), groups: [group], [field]: Array.from({ length: limit }, (_, i) => make(i)) }
  assert.ok(isChangePlan(value), field)
  value[field].push(make(limit))
  assert.ok(!isChangePlan(value), field)
}

const old = { ...pulse, id: 'old', date: '2024-02-01', active: 12 }
const zero = { ...pulse, id: 'zero', groupId: 'b', population: 300, active: 0 }
const missing = { ...pulse, id: 'missing', groupId: 'c', active: null }
const measured = {
  ...plan, groups: [group, { ...group, id: 'b', name: 'B' }, { ...group, id: 'c', name: 'C' }],
  pulses: [old, zero, pulse, missing],
}
assert.ok(isChangePlan(measured))
assert.equal(latest(measured, 'ops'), pulse)
assert.equal(latest(measured, 'unknown'), undefined)
assert.deepEqual(history(measured, 'ops'), [pulse, old])
assert.deepEqual(measured.pulses, [old, zero, pulse, missing])
assert.deepEqual(adoption(measured), { active: 80, population: 400, measured: 2, percentage: 20 })
assert.deepEqual(adoption({ ...plan, pulses: [old, { ...pulse, active: null }] }),
  { active: 0, population: 0, measured: 0, percentage: null })
assert.equal(adoption({ ...plan, pulses: [{ ...pulse, active: 0 }] }).percentage, 0)
assert.equal(rate(null, 100), null)
assert.equal(rate(0, 0), null)
assert.equal(rate(2, 3), 67)
assert.equal(rate(101, 100), 100)

// Rounded display may reach the target before the count does.
const close = { ...pulse, active: 749, population: 1000 }
assert.equal(rate(close.active, close.population), group.target)
assert.equal(underTarget(group, close), true)
assert.equal(underTarget(group, { ...close, active: 750 }), false)
assert.equal(underTarget(group, pulse), false)
assert.equal(underTarget(group, zero), true)
assert.equal(underTarget(group, missing), false)
assert.equal(underTarget(group), false)

const copy = source => source
const perfect = { ...pulse, understand: 10, support: 10, participate: 10 }
for (const [dimension, lever, label] of [
  ['informed', 'communication', 'Information'],
  ['understand', 'training', 'Compréhension'],
  ['support', 'support', 'Adhésion'],
  ['participate', 'support', 'Participation'],
]) {
  const advice = suggestion(group, { ...perfect, [dimension]: 3 }, copy)
  assert.equal(advice.lever, lever)
  assert.equal(advice.basis, label + ' · 30 %')
  assert.ok(advice.text.trim())
}
// A perfect survey alone cannot establish usage or a shortfall.
const followUp = suggestion(group, perfect, copy)
assert.equal(followUp.basis, 'Enquête ICAP')
assert.deepEqual(suggestion(group, { ...perfect, active: null }, copy), followUp)
const obstacles = suggestion(group, { ...perfect, active: 0 }, copy)
assert.equal(obstacles.lever, 'support')
assert.match(obstacles.basis, /inférieur à l’objectif/)
assert.notEqual(obstacles.text, followUp.text)

const tracked = {
  ...measured,
  groups: [...measured.groups, { ...group, id: 'd', name: 'D' }],
  pulses: [...measured.pulses, { ...old, id: 'prior', groupId: 'c' }],
  actions: [action, { ...action, id: 'pending', title: 'Suivi', done: false }],
}
assert.ok(isChangePlan(tracked))
assert.deepEqual(reviewMetrics(emptyPlan()), { missing: 0, behind: 0, pending: 0 })
assert.deepEqual(reviewMetrics(tracked), { missing: 2, behind: 1, pending: 1 })
assert.deepEqual(reviewMetrics({ ...plan, pulses: [close] }), { missing: 0, behind: 1, pending: 0 })

const project = {
  id: 'a', workspace_id: 'w', version: 3, name: 'Projet', description: '', owner: '', phase: 'Build',
  status: 'on-track', progress: 90, budgetSpent: 0, budgetPlanned: 0, riskScore: 0, impactScore: 0,
  startDate: '2024-01-01', dueDate: '2024-01-10', tags: [], dependencies: [],
}
const a = { ...project, changePlan: plan }
const b = { ...a, id: 'b', status: 'planning', startDate: '2024-01-10', dueDate: '2024-01-20',
  changePlan: { ...plan, groups: [{ ...group, name: ' e\u0301QUIPE ' }] } }
const c = { ...a, id: 'c', status: 'at-risk', startDate: '2024-01-19', dueDate: '2024-01-22' }
assert.deepEqual(overlaps([
  a, b, c, { ...a, id: 'd', status: 'on-hold' }, { ...a, id: 'e', status: 'completed' },
  { ...a, id: 'f', startDate: '' }, { ...a, id: 'g', dueDate: '2023-01-01' },
  { ...a, id: 'h', changePlan: { ...plan, groups: [{ ...group, name: 'Autre' }] } },
]), [
  { name: 'Équipe', start: '2024-01-10', end: '2024-01-10', projects: [a, b] },
  { name: 'Équipe', start: '2024-01-19', end: '2024-01-20', projects: [b, c] },
])
assert.equal(overlaps([a, { ...a, id: 'b' }, { ...a, id: 'c' }])[0].projects.length, 3)

// The detailed report includes the selected plan, but only names and dates from overlapping projects.
const selected = { ...a, changePlan: tracked, workspace_id: 'PRIVATE_WORKSPACE' }
const neighbor = { ...b, name: 'Projet voisin', owner: 'PRIVATE_OWNER',
  changePlan: { ...b.changePlan, sponsor: 'PRIVATE_SPONSOR', rationale: 'PRIVATE_RATIONALE' } }
const report = changeReport(selected, tracked, overlaps([selected, neighbor]), 'fr', copy, day => '[' + day + ']')
const body = heading => report.sections.find(section => section.heading === heading).body
assert.deepEqual(report.sections.slice(1, 5).map(section => section.heading), ['Équipe', 'B', 'C', 'D'])
assert.match(body('Contexte et sponsor'), /Livraison · 90 %/)
assert.match(body('Équipe'), /\[2024-02-29\] · Usage sur 28 jours · 80\/100 \(80 %\) · Répondants · 10\/100/)
assert.match(body('Équipe'), /Information 10\/10 · Compréhension 8\/10 · Adhésion 5\/10 · Participation 0\/10/)
assert.match(body('Équipe'), /80\/100[\s\S]*\[2024-02-01\][^\n]*12\/100/)
assert.match(body('B'), /0\/300 \(0 %\)/)
assert.match(body('C'), /Non mesuré[\s\S]*12\/100/)
assert.match(body('D'), /Aucune mesure/)
assert.match(body('Plan d’action'), /✓ .*Atelier[\s\S]*○ .*Suivi/)
assert.ok(body('Décision').includes(review.rollback))
assert.match(body('Chevauchements'), /\[2024-01-10\] · \[2024-01-10\] · Projet, Projet voisin/)
assert.doesNotMatch(JSON.stringify(report), /PRIVATE_/)

async function checkApi() {
  assert.equal(parseProjects([{ ...project, version: undefined }]).length, 1)
  assert.throws(() => parseProjects([{ ...project, version: undefined }], 'w'))
  assert.throws(() => parseProjects([a], 'other'))
  assert.throws(() => parseProjects([{ ...a, changePlan: {} }]))
  assert.throws(() => parseProjects([{ ...project, change_plan: plan }], 'w'))
  assert.equal(parseProjects([a], 'w')[0].changePlan, plan)

  let response = a
  let request
  client.apiPatch = client.apiPost = async (url, body) => {
    request = { url, body: JSON.parse(JSON.stringify(body)) }
    return response
  }
  const update = patch => updateProjectOnApi('a', { version: 3, ...patch }, 'w')
  await update({ progress: 90 })
  assert.deepEqual(request, { url: '/api/v1/projects/a?workspace_id=w&expected_version=3', body: { progress: 90 } })
  await update({ changePlan: plan })
  assert.deepEqual(request.body, { change_plan: plan })
  await createProjectOnApi(a, 'w')
  assert.deepEqual(request.body.change_plan, plan)
  response = project
  await assert.rejects(createProjectOnApi(a, 'w'))
  await assert.rejects(update({ changePlan: plan }))
  await assert.rejects(update({ changePlan: null }))
  response = { ...project, changePlan: null }
  await assert.rejects(update({ changePlan: plan }))
  await update({ changePlan: null })
  assert.deepEqual(request.body, { change_plan: null })
  await assert.rejects(update({ version: undefined }))
}

checkApi().then(() => console.log('Change plan validation, adoption, suggestions, reviews, reports, overlaps and project API checks passed.'))
  .catch(error => { console.error(error); process.exitCode = 1 })
