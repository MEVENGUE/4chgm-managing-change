export type OAuthProvider = 'google' | 'microsoft'

export type AccessRole = 'owner' | 'editor' | 'viewer'
export type UserProfile = {
  accessRole?: AccessRole
  workspaceId?: string
  organizationId?: string
  organizationName?: string
  id: string
  email: string
  firstName: string
  lastName: string
  username: string
  company: string
  role: string
  phone?: string
  timezone?: string
  department?: string
  bio?: string
  avatarUrl?: string
  language?: string
  authProvider?: 'email' | OAuthProvider
  createdAt: string
}

export type AuthSession = {
  mode: 'api' | 'demo'
  organizationName?: string
  user: UserProfile
  expiresAt?: string
  workspaceId?: string
  organizationId?: string
}

export type LoginCredentials = { email: string; password: string; remember?: boolean }
export type RegisterPayload = {
  invitationToken?: string
  firstName: string
  lastName: string
  username: string
  company: string
  role: string
  email: string
  password: string
}
