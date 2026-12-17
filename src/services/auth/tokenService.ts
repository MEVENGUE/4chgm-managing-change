import type { AuthSession } from './types'

// Only an explicit local sandbox keeps a profile in Web Storage. API credentials
// live in same-origin HttpOnly cookies and are never exposed to client code.
let current: AuthSession | null = null
const DEMO_KEY = '4chgm-sandbox-v2'

export function getSession() {
  return current
}

export function scopedKey(key: string) {
  return [key, current?.mode, current?.organizationId, current?.workspaceId, current?.user.id ?? 'anonymous'].join(':')
}

export function setSession(session: AuthSession | null) {
  current = session
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem('4chgm-auth')
    localStorage.removeItem('nexora-auth')
    localStorage.removeItem('4chgm-reset-tokens')
    if (session?.mode === 'demo') sessionStorage.setItem(DEMO_KEY, JSON.stringify(session))
    else sessionStorage.removeItem(DEMO_KEY)
  } catch {
    // The active tab continues without persistence if storage is blocked.
  }
}

export function readSandbox(): AuthSession | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(DEMO_KEY) || 'null')
    return session?.mode === 'demo' && session?.user?.id ? session : null
  } catch {
    return null
  }
}
