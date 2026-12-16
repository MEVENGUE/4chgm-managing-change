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
      ...(data ? { 'content-type': 'application/json' } : {}), ...override,
    }
    const res = await fetch(origin + '/api/gateway/' + path, {
      method, headers, body: JSON.stringify(data), redirect: 'error',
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
const item = await owner('POST', 'projects', 201, { title: 'Portefeuille de recette' })
const path = 'projects/' + item.id + '?expected_version='
const invitation = await owner('POST', 'team/invitations', 201, { email: invited.email, role: 'viewer' })
const member = await guest('POST', 'auth/register', 200, { ...invited, company: '', invitationToken: invitation.token })
assert.equal(member.user.accessRole, 'viewer')
assert.equal((await guest('GET', 'projects', 200))[0].id, item.id)
await guest('PATCH', path + item.version, 403, { progress: 10 })
const access = 'team/members/' + member.user.id
await owner('PATCH', access, 200, { role: 'editor' })
const updated = await guest('PATCH', path + item.version, 200, { progress: 50 })
await owner('PATCH', path + item.version, 409, { progress: 30 })
assert.equal((await owner('GET', 'projects', 200))[0].progress, 50)
await owner('DELETE', access, 204)
await guest('GET', 'projects', 401)
await owner('DELETE', path + updated.version, 204)
assert.deepEqual(await owner('GET', 'projects', 200), [])
await owner('POST', 'auth/logout', 200)
console.log('Passerelle OK — sessions, invitation, droits, conflit de version, suspension et suppression.')
