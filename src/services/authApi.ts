import { apiGet, apiPost } from '@/lib/apiClient'
import type { AuthSession, LoginCredentials, RegisterPayload, UserProfile } from '@/services/auth/types'

function connected(user: UserProfile): AuthSession {
  if (!user?.id || !user.workspaceId || !user.organizationId || !user.accessRole) {
    throw new Error('La version du serveur ne prend pas en charge les espaces partagés. Contactez votre administrateur.')
  }
  const { workspaceId, organizationId, organizationName } = user
  return { mode: 'api', user, workspaceId, organizationId, organizationName }
}

export async function fetchSession() {
  return connected(await apiGet<UserProfile>('/api/v1/auth/me'))
}

export async function authenticate(action: 'register' | 'login', payload: LoginCredentials | RegisterPayload) {
  const { user } = await apiPost<{ user: UserProfile }>('/api/v1/auth/' + action, payload)
  return connected(user)
}
