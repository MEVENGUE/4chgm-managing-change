// Run only with a disposable backend. See docs/exploitation.md for the two local ports.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const origin = 'http://127.0.0.1:3137'
const api = 'http://127.0.0.1:8137'
assert.equal(process.env.NEXT_PUBLIC_API_URL, api, 'Use the local API and rebuild Next first.')
const health = await fetch(api + '/health', { redirect: 'error' }).then(r => r.json())
assert.equal(health.environment, 'test')
assert.equal((await fetch(api + '/health/ready')).status, 200)

function client() {
  const cookies = new Map()
  return async (method, path, status, data, override = {}) => {
    const headers = {
      'x-4chgm': '1', origin, 'sec-fetch-site': 'same-origin',
      cookie: [...cookies].map(([key, value]) => key + '=' + value).join('; '),
      ...(data && !(data instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...override,
    }
    const res = await fetch(origin + '/api/gateway/' + path, {
      method, headers, body: data instanceof FormData ? data : JSON.stringify(data), redirect: 'error',
    })
    assert.equal(res.status, status, method + ' ' + path + ' → ' + res.status + ' (attendu ' + status + ')')
    assert.match(res.headers.get('cache-control') ?? '', /no-store/)
    for (const header of res.headers.getSetCookie()) {
      assert.match(header, /httponly/i)
      assert.match(header, /samesite=lax/i)
      const [key, value] = header.split(';')[0].split('=')
      if (value) cookies.set(key, value)
      else cookies.delete(key)
    }
    if (status === 204) return
    const result = await res.json()
    if (path.startsWith('auth/')) {
      assert.ok(!('token' in result) && !('refreshToken' in result))
      if (status === 200 && ['auth/login', 'auth/register'].includes(path)) {
        assert.ok(cookies.has('4chgm-session') && cookies.has('4chgm-refresh'))
      }
    }
    return result
  }
}

const owner = client()
const guest = client()
const account = () => ({
  firstName: 'Camille', lastName: 'Test', company: 'Recette',
  email: randomUUID() + '@example.com', password: randomUUID(),
})
const providers = await owner('GET', 'auth/oauth/providers', 200)
assert.equal(typeof providers.google, 'boolean')
assert.equal(typeof providers.microsoft, 'boolean')
await owner('POST', 'auth/oauth/google/complete', 404, {})
await owner('GET', 'auth/oauth/links', 401)
const callback = await fetch(origin + '/api/oauth/google/callback?error=access_denied', { redirect: 'manual' })
assert.equal(callback.status, 303)
assert.equal(new URL(callback.headers.get('location'), origin).pathname, '/login')
const primary = account()
const invited = account()
await owner('GET', 'auth/me', 403, undefined, { origin: 'https://other.invalid' })
await owner('GET', 'auth/me', 403, undefined, { 'x-4chgm': '' })
await owner('POST', 'auth/refresh', 404, {})
await owner('GET', 'auth/me', 401)
await owner('POST', 'auth/register', 200, primary)
assert.equal((await owner('GET', 'auth/me', 200)).accessRole, 'owner')
await owner('POST', 'auth/logout', 200)
await owner('GET', 'auth/me', 401)
await owner('POST', 'auth/login', 401, { email: primary.email, password: randomUUID() })
await owner('POST', 'auth/login', 200, { email: primary.email, password: primary.password, remember: true })
const links = await owner('GET', 'auth/oauth/links', 200)
assert.equal(links.google || links.microsoft, false)
if (!providers.google) await owner('POST', 'auth/oauth/google/start', 503, { mode: 'login' })
const form = new FormData()
form.append('file', new Blob(['Rapport de recette'], {type: 'text/plain'}), 'recette.txt')
await owner('POST', 'documents/upload', 403, form)
form.append('consentAccepted', 'true')
const doc = await owner('POST', 'documents/upload', 201, form)
assert.ok((await owner('GET', 'documents', 200)).some(d => d.id === doc.id))
await owner('DELETE', 'documents/' + doc.id, 204)
assert.deepEqual(await owner('GET', 'documents', 200), [])
const item = await owner('POST', 'projects', 201, { title: 'Portefeuille de recette' })
const path = 'projects/' + item.id + '?expected_version='
const invitation = await owner('POST', 'team/invitations', 201, { email: invited.email, role: 'viewer' })
const member = await guest('POST', 'auth/register', 200, { ...invited, company: '', invitationToken: invitation.token })
assert.equal(member.user.accessRole, 'viewer')
assert.equal((await guest('GET', 'projects', 200))[0].id, item.id)
const changePlan = {
  sponsor: 'Recette', rationale: 'Accompagner la transition',
  groups: [{ id: 'ops', name: 'Équipe support', size: 15, stance: 'neutral', impact: 'high', signal: 'none', evidence: '', target: 80 }],
  actions: [], pulses: [{ id: 'first', groupId: 'ops', date: '2025-02-01', population: 15, respondents: 10,
    informed: 9, understand: 8, support: 5, participate: 3, active: 0 }], review: null,
}
await guest('PATCH', path + item.version, 403, { change_plan: changePlan })
await owner('PATCH', path + item.version, 422, { change_plan: { ...changePlan, groups: [] } })
const access = 'team/members/' + member.user.id
await owner('PATCH', access, 200, { role: 'editor' })
await owner('PATCH', 'projects/' + item.id, 422, { progress: 13 })
const planned = await guest('PATCH', path + item.version, 200, { change_plan: changePlan })
assert.deepEqual(planned.changePlan, changePlan)
const updated = await guest('PATCH', path + planned.version, 200, { progress: 50 })
assert.deepEqual(updated.changePlan, changePlan)
assert.deepEqual((await owner('GET', 'projects', 200))[0].changePlan, changePlan)
await owner('PATCH', path + item.version, 409, { progress: 30 })
assert.equal((await owner('GET', 'projects', 200))[0].progress, 50)
if (process.env.CHECK_PG_CONCURRENCY === '1') {
  const write = async (send, progress) => {
    try {
      return await send('PATCH', path + updated.version, 200, { progress })
    } catch (e) {
      if (e.actual !== 409) throw e
      return null
    }
  }
  const both = await Promise.all([write(guest, 67), write(owner, 70)])
  const successes = both.filter(Boolean)
  assert.equal(successes.length, 1)
  updated.version = successes[0].version
  assert.equal((await owner('GET', 'projects', 200))[0].progress, successes[0].progress)
  console.log('PostgreSQL — deux modifications simultanées, une sauvegarde et un conflit.')
}
await owner('DELETE', access, 204)
await guest('GET', 'projects', 401)
await owner('DELETE', path + updated.version, 204)
assert.deepEqual(await owner('GET', 'projects', 200), [])
await owner('POST', 'auth/logout', 200)
console.log('Passerelle OK — sessions, invitation, droits, plan de changement, conflit de version, suspension et suppression.')
