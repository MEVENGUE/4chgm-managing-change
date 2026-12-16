import { ApiError, apiPatch, apiPost, isApiEnabled } from '@/lib/apiClient'
import { authenticate, fetchSession } from '@/services/authApi'
import { getSession, readSandbox, setSession } from './tokenService'
import type { AuthSession, LoginCredentials, RegisterPayload, UserProfile } from './types'

export async function restoreSession() {
  if (!isApiEnabled()) return readSandbox()
  try {
    return await fetchSession()
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export function demoSession(): AuthSession {
  if (isApiEnabled()) throw new Error('La démonstration est désactivée sur cet espace.')
  return {
    mode: 'demo',
    user: {
      id: 'local-sandbox', email: 'demo@example.com', username: 'demo',
      firstName: 'Camille', lastName: 'Martin', company: 'Atelier Démo',
      role: 'Responsable transformation', createdAt: new Date().toISOString(),
    },
  }
}

export function login(credentials: LoginCredentials) {
  return authenticate('login', { ...credentials, email: credentials.email.trim().toLowerCase() })
}

export function register(payload: RegisterPayload) {
  return authenticate('register', { ...payload, email: payload.email.trim().toLowerCase() })
}

export async function requestPasswordReset(email: string) {
  await apiPost('/api/v1/auth/forgot-password', { email: email.trim().toLowerCase() })
}

export async function resetPassword(token: string, password: string) {
  await apiPost('/api/v1/auth/reset-password', { token, password })
  setSession(null)
}

export async function logout() {
  if (isApiEnabled()) await apiPost('/api/v1/auth/logout')
  setSession(null)
}

export async function updateStoredUser(patch: Partial<UserProfile>) {
  const session = getSession()
  if (!session) throw new Error('Session expirée.')
  const { firstName, lastName, phone, timezone, department, bio, role, language } = patch
  const allowed = { firstName: firstName ?? session.user.firstName, lastName: lastName ?? session.user.lastName, phone, timezone, department, bio, role: role ?? session.user.role, language }
  const user = session.mode === 'api' ? await apiPatch<UserProfile>('/api/v1/auth/me', allowed)
    : { ...session.user, ...allowed }
  if (getSession() !== session || user.id !== session.user.id) {
    throw new Error('Le compte actif a changé. Rechargez le profil.')
  }
  setSession({ ...session, user })
  return user
}
