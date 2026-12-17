import { NextRequest, NextResponse } from 'next/server'

import { ACCESS, REFRESH, persistent, base, cookies, browserCookie } from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'
const routes = /^(projects|team|documents|knowledge|analytics|integrations|copilot|exports|diagrams)(\/[a-zA-Z0-9_-]+)*$/
const accounts = /^(login|register|forgot-password|reset-password|change-password|me|logout)$/
const privateHeaders = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }

function reply(message: string, status: number) {
  return NextResponse.json({ detail: message }, { status, headers: privateHeaders })
}

async function gateway(req: NextRequest, { params }: { params: { path: string[] } }) {
  // Seul le client de même origine utilise cette passerelle. Aucun en-tête
  // d’authentification, cookie ou domaine fourni par le client n’est relayé.
  const origin = req.headers.get('origin')
  // Next peut normaliser l’adresse de bouclage en « localhost » dans req.url.
  // Le navigateur envoie le domaine public dans Host et le schéma initial via le proxy.
  const protocol = req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.slice(0, -1)
  const expectedOrigin = protocol + '://' + req.headers.get('host')
  if (req.headers.get('x-4chgm') !== '1' ||
    (origin !== null && expectedOrigin !== origin) ||
    (req.headers.has('sec-fetch-site') && req.headers.get('sec-fetch-site') !== 'same-origin')) {
    return reply('Requête refusée.', 403)
  }
  const route = params.path.join('/')
  const auth = route.startsWith('auth/') ? route.slice(5) : ''
  // Les jetons des flux OIDC ne sont jamais renvoyés au code client.
  const oauthStart = /^oauth\/(google|microsoft)\/start$/.exec(auth)?.[1]
  const oauthRoute = (['oauth/providers', 'oauth/links'].includes(auth) && req.method === 'GET') ||
    (!!oauthStart && req.method === 'POST') ||
    (/^oauth\/(google|microsoft)\/link$/.test(auth) && req.method === 'DELETE')
  if (!oauthRoute && (auth ? !accounts.test(auth) || (auth === 'me' ? !['GET','PATCH'].includes(req.method) : req.method !== 'POST') : !routes.test(route))) {
    return reply('Route inconnue.', 404)
  }
  if (auth === 'logout') return cookies(NextResponse.json({ ok: true }, { headers: privateHeaders }), req)
  if (!base) return reply('API non configurée.', 503)
  const isLogin = auth === 'login' || auth === 'register'
  const options = oauthStart ? await req.clone().json().catch(() => null) : null
  if (oauthStart && !['login', 'link'].includes(options?.mode)) return reply('Demande invalide.', 400)
  const anonymous = auth === 'oauth/providers' || options?.mode === 'login' || isLogin || auth === 'forgot-password' || auth === 'reset-password'
  const access = req.cookies.get(ACCESS)?.value
  const refresh = req.cookies.get(REFRESH)?.value
  const expired = () => cookies(reply('Session expirée.', 401), req)
  if (!anonymous && !access && !refresh) return reply('Session expirée.', 401)
  if (Number(req.headers.get('content-length')) > 4_300_000) return reply('Fichier trop volumineux.', 413)
  try {
    const body = req.method === 'GET' ? undefined : await req.arrayBuffer()
    if (body && body.byteLength > 4_300_000) return reply('Envoi trop volumineux.', 413)
    const type = req.headers.get('content-type')
    const forward = (token?: string) => fetch(base + '/api/v1/' + route + req.nextUrl.search, {
      method: req.method, cache: 'no-store', redirect: 'error', body,
      signal: AbortSignal.timeout(route.startsWith('copilot/') ? 90000 : 30000),
      headers: { ...(type ? { 'Content-Type': type } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    })
    let result = await forward(anonymous ? undefined : access)
    let renewal: { token: string; refreshToken: string } | undefined
    if (!anonymous && result.status === 401 && refresh) {
      const updated = await fetch(base + '/api/v1/auth/refresh', {
        method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: refresh }),
      })
      if (!updated.ok) return [401,403].includes(updated.status) ? expired() : reply('Renouvellement indisponible.', 503)
      const session = await updated.json()
      if (!session.token || !session.refreshToken) return expired()
      renewal = session
      result = await forward(session.token)
    }
    if (!result.ok) {
      if (!anonymous && result.status === 401) return expired()
      // Ne pas renvoyer les entrées de validation, mots de passe ou traces du serveur.
      const payload = await result.json().catch(() => null)
      const detail = result.status < 500 && typeof payload?.detail === 'string' ? payload.detail.slice(0, 250) : ''
      return reply(detail, result.status)
    }
    if (oauthStart) {
      const { authorizationUrl, browserToken } = await result.json()
      const host = oauthStart === 'google' ? 'https://accounts.google.com' : 'https://login.microsoftonline.com'
      if (!/^[\w-]{43}$/.test(browserToken) || new URL(authorizationUrl).origin !== host) {
        return reply('Fournisseur indisponible.', 502)
      }
      const response = NextResponse.json({ authorizationUrl }, { headers: privateHeaders })
      const marker = [browserToken, options.mode, options.remember === true ? '1' : '0'].join('.')
      browserCookie(response, req, oauthStart, marker)
      return renewal ? cookies(response, req, renewal, req.cookies.get(persistent)?.value === '1') : response
    }
    if (isLogin) {
      const { token, refreshToken, user, expiresAt, workspaceId, organizationId, organizationName } = await result.json()
      if (!token || !refreshToken || !user?.id) return reply('Réponse de connexion invalide.', 502)
      const remember = auth === 'login' && JSON.parse(new TextDecoder().decode(body)).remember === true
      return cookies(NextResponse.json({ user, expiresAt, workspaceId, organizationId, organizationName },
        { headers: privateHeaders }), req, { token, refreshToken }, remember)
    }
    const headers = new Headers(privateHeaders)
    for (const key of ['content-type', 'content-disposition']) {
      const value = result.headers.get(key)
      if (value) headers.set(key, value)
    }
    const response = new NextResponse(result.body, { status: result.status, headers })
    if (auth === 'change-password' || auth === 'reset-password') return cookies(response, req)
    return renewal ? cookies(response, req, renewal, req.cookies.get(persistent)?.value === '1') : response
  } catch {
    return reply('Service momentanément indisponible.', 503)
  }
}

export { gateway as GET, gateway as POST, gateway as PATCH, gateway as DELETE }
