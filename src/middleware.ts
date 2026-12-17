import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  // This is a navigation hint. The protected shell checks /me and every
  // data operation is authorised independently by FastAPI.
  if (process.env.NEXT_PUBLIC_4CHGM_CONNECTED === '1' &&
    !request.cookies.has('4chgm-session') && !request.cookies.has('4chgm-refresh')) {
    const login = new URL('/login', request.url)
    login.searchParams.set('redirect', pathname + search)
    return NextResponse.redirect(login)
  }
  return NextResponse.next()
}

export const config = { matcher: ['/dashboard/:path*', '/onboarding/:path*'] }
