import { NextRequest, NextResponse } from 'next/server'

export const ACCESS = '4chgm-session'
export const REFRESH = '4chgm-refresh'
export const persistent = '4chgm-persistent'
export const base = process.env.NEXT_PUBLIC_4CHGM_API_BASE?.trim().replace(/\/+$/, '')
export function cookies(response: NextResponse, request: NextRequest, session?: { token: string; refreshToken: string }, remember = false) {
  const options = {
    httpOnly: true, secure: secureCookie(request),
    sameSite: 'lax' as const, path: '/',
    ...(session ? (remember ? { maxAge: 30 * 86400 } : {}) : { maxAge: 0 }),
  }
  response.cookies.set(ACCESS, session?.token ?? '', options)
  response.cookies.set(REFRESH, session?.refreshToken ?? '', options)
  response.cookies.set(persistent, session && remember ? '1' : '', options)
  return response
}

export function secureCookie(request: NextRequest) {
  return request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https' || process.env.VERCEL === '1'
}

export function browserCookie(response: NextResponse, request: NextRequest, provider: string, value: string) {
  response.cookies.set('4chgm-oidc-' + provider, value, {
    httpOnly: true, secure: secureCookie(request), sameSite: 'lax',
    path: '/api/oauth/' + provider + '/callback', maxAge: value ? 600 : 0,
  })
  return response
}
