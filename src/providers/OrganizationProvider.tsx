'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { useAuth } from '@/providers/AuthProvider'
import { apiGet, apiPatch } from '@/lib/apiClient'
import { scopedKey } from '@/services/auth/tokenService'
import { WORKSPACES, type Workspace } from '@/lib/workspaces'

export type { Workspace, WorkspaceView } from '@/lib/workspaces'

export type Organization = {
  name: string
  industry: string
  size: string
  departments: string[]
  tools: string[]
  cloud: string[]
  methodology: string
  goals: string[]
  maturityScore: number
  onboarded: boolean
}

const DEFAULT_WORKSPACES: Workspace[] = WORKSPACES

const EMPTY_ORG: Organization = {
  name: '',
  industry: '',
  size: '',
  departments: [],
  tools: [],
  cloud: [],
  methodology: '',
  goals: [],
  maturityScore: 0,
  onboarded: false,
}

type OrganizationContextValue = {
  ready: boolean
  error: string
  organization: Organization
  workspaces: Workspace[]
  activeWorkspace: Workspace
  setActiveWorkspace: (id: string) => void
  completeOnboarding: (org: Omit<Organization, 'onboarded'>) => Promise<void>
}

const OrganizationContext = createContext<OrganizationContextValue | null>(null)

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth()
  return <OrganizationState key={session?.user.id ?? 'anonymous'}>{children}</OrganizationState>
}

function OrganizationState({ children }: { children: React.ReactNode }) {
  const { session } = useAuth()
  const [error, setError] = useState('')
  const remote = session?.mode === 'api'
  const [ready, setReady] = useState(false)
  const [organization, setOrganization] = useState<Organization>(EMPTY_ORG)
  const [activeId, setActiveId] = useState<string>(DEFAULT_WORKSPACES[0].id)

  useEffect(() => {
    let alive = true
    if (!session) return
    try { setActiveId(localStorage.getItem(scopedKey('4chgm-workspace')) || DEFAULT_WORKSPACES[0].id) } catch {}
    async function load() {
      try {
        const profile = remote
          ? await apiGet<Organization>('/api/v1/projects/organization')
          : JSON.parse(localStorage.getItem(scopedKey('4chgm-org')) ?? '{}')
        if (alive) setOrganization({ ...EMPTY_ORG, ...profile })
      } catch {
        if (alive) setError('Impossible de charger la configuration de l’organisation.')
      } finally {
        if (alive) setReady(true)
      }
    }
    void load()
    return () => { alive = false }
  }, [session, remote])

  const completeOnboarding = useCallback(async (org: Omit<Organization, 'onboarded'>) => {
    const next = remote
      ? await apiPatch<Organization>('/api/v1/projects/organization', org)
      : { ...org, onboarded: true }
    if (!remote) localStorage.setItem(scopedKey('4chgm-org'), JSON.stringify(next))
    setError('')
    setOrganization(next)
  }, [remote])

  const setActiveWorkspace = useCallback((id: string) => {
    setActiveId(id)
    try {
      localStorage.setItem(scopedKey('4chgm-workspace'), id)
    } catch {
      /* ignore */
    }
  }, [])

  const { copy } = useTranslation()
  const workspaces = useMemo(() => DEFAULT_WORKSPACES.map(workspace => ({
    ...workspace, name: copy(workspace.name), department: copy(workspace.department), role: copy(workspace.role),
  })), [copy])
  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeId) ?? workspaces[0],
    [activeId, workspaces]
  )

  const value = useMemo(
    () => ({
      ready,
      organization,
      workspaces,
      activeWorkspace,
      setActiveWorkspace,
      completeOnboarding,
      error: copy(error),
    }),
    [ready, organization, workspaces, copy, activeWorkspace, setActiveWorkspace, completeOnboarding, error]
  )

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>
}

export function useOrganization() {
  const ctx = useContext(OrganizationContext)
  if (!ctx) throw new Error('useOrganization must be used within OrganizationProvider')
  return ctx
}
