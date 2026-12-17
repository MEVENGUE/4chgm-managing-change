import { NextRequest, NextResponse } from 'next/server'
import { ACCESS, base, browserCookie, cookies } from '@/lib/serverAuth'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest, { params }: { params: { provider: string } }) {
  const { provider } = params
  if (!['google', 'microsoft'].includes(provider)) return new NextResponse(null, { status: 404 })
  const [browserToken, mode, remember] = (req.cookies.get('4chgm-oidc-' + provider)?.value ?? '').split('.')
  const go = (path: string) => {
    // Relative location keeps the callback on its own origin, including behind a proxy.
    const response = new NextResponse(null, {
      status: 303, headers: { Location: path, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
    })
    return browserCookie(response, req, provider, '')
  }
  const fail = () => go(mode === 'link' ? '/dashboard/settings?oauth=failed' : '/login?oauth=failed')
  const code = req.nextUrl.searchParams.get('code')
  const state = req.nextUrl.searchParams.get('state')
  if (!base || !code || !state || !browserToken || !['login', 'link'].includes(mode) ||
      req.nextUrl.searchParams.has('error') || code.length > 8192 || !/^[\w-]{43}$/.test(state)) return fail()
  const access = req.cookies.get(ACCESS)?.value
  if (mode === 'link' && !access) return fail()
  try {
    const result = await fetch(base + '/api/v1/auth/oauth/' + provider + '/complete', {
      method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(25000),
      headers: { 'Content-Type': 'application/json', ...(mode === 'link' ? { Authorization: 'Bearer ' + access } : {}) },
      body: JSON.stringify({ code, state, browserToken }),
    })
    if (!result.ok) return fail()
    const auth = await result.json()
    if (mode === 'link') return auth.linked && auth.provider === provider ? go('/dashboard/settings?oauth=linked') : fail()
    if (!auth.user?.accessRole || !auth.token || !auth.refreshToken) return fail()
    return cookies(go('/dashboard?oauth=login'), req, auth, remember === '1')
  } catch {
    return fail()
  }
}
