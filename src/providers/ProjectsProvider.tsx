'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { isApiEnabled } from '@/lib/apiClient'
import { useAuth } from '@/providers/AuthProvider'
import {
  createProjectOnApi,
  deleteProjectOnApi,
  fetchProjectsFromApi,
  parseProjects,
  updateProjectOnApi,
} from '@/services/projectsApi'
import { validDependencies, type Initiative } from '@/types/projects'

import { cloudPlan, erpPlan, exampleText } from '@/lib/changeExample'

const STORAGE_PREFIX = '4chgm-projects'

const SEED: Initiative[] = [
  {
    id: 'cloud-2',
    changePlan: cloudPlan,
    name: 'Cloud Migration — Phase 2',
    description: 'Migrate 14 workloads to AWS/Azure with reserved-instance optimization.',
    owner: 'Alex Johnson',
    status: 'on-track',
    phase: 'Migration',
    progress: 72,
    budgetPlanned: 1_800_000,
    budgetSpent: 1_240_000,
    riskScore: 38,
    impactScore: 88,
    startDate: '2026-02-01',
    dueDate: '2026-09-30',
    dependencies: [],
    tags: ['cloud', 'cost', 'infrastructure'],
  },
  {
    id: 'erp',
    changePlan: erpPlan,
    name: 'ERP Modernization',
    description: 'Replace legacy ERP with cloud-native platform and data governance.',
    owner: 'Maria Santos',
    status: 'at-risk',
    phase: 'Build',
    progress: 45,
    budgetPlanned: 2_400_000,
    budgetSpent: 1_560_000,
    riskScore: 72,
    impactScore: 91,
    startDate: '2026-01-15',
    dueDate: '2026-12-15',
    dependencies: ['cloud-2'],
    tags: ['erp', 'governance', 'data'],
  },
  {
    id: 'ai-adopt',
    name: 'AI Adoption Program',
    description: 'Enterprise-wide AI enablement, copilots and governance framework.',
    owner: 'Dr. Sarah Chen',
    status: 'on-track',
    phase: 'Scale',
    progress: 88,
    budgetPlanned: 900_000,
    budgetSpent: 610_000,
    riskScore: 28,
    impactScore: 95,
    startDate: '2026-03-01',
    dueDate: '2026-08-31',
    dependencies: [],
    tags: ['ai', 'enablement'],
  },
  {
    id: 'data-gov',
    name: 'Data Governance Framework',
    description: 'Establish data quality, lineage and stewardship across departments.',
    owner: 'James Park',
    status: 'at-risk',
    phase: 'Foundation',
    progress: 34,
    budgetPlanned: 700_000,
    budgetSpent: 280_000,
    riskScore: 64,
    impactScore: 76,
    startDate: '2026-04-01',
    dueDate: '2026-11-30',
    dependencies: ['erp'],
    tags: ['data', 'governance'],
  },
  {
    id: 'devsec',
    name: 'DevSecOps Pipeline',
    description: 'Shift-left security, automated scanning and compliance gates.',
    owner: 'Priya Nair',
    status: 'planning',
    phase: 'Discovery',
    progress: 12,
    budgetPlanned: 500_000,
    budgetSpent: 40_000,
    riskScore: 44,
    impactScore: 70,
    startDate: '2026-06-01',
    dueDate: '2027-01-31',
    dependencies: ['cloud-2'],
    tags: ['devops', 'security'],
  },
]

type Draft = Omit<Initiative, 'id'>
type Mutation =
  | { kind: 'create'; data: Draft }
  | { kind: 'update'; id: string; patch: Partial<Initiative> }
  | { kind: 'delete'; id: string; version?: number }

type ProjectsContextValue = {
  ready: boolean
  loading: boolean
  saving: boolean
  error: string | null
  mode: 'api' | 'demo'
  canEdit: boolean
  reload: () => Promise<void>
  initiatives: Initiative[]
  addInitiative: (data: Draft) => Promise<void>
  updateInitiative: (id: string, patch: Partial<Initiative>) => Promise<void>
  removeInitiative: (id: string, version?: number) => Promise<void>
  getById: (id: string) => Initiative | undefined
}

const ProjectsContext = createContext<ProjectsContextValue | null>(null)

function removeAndUnlink(items: Initiative[], id: string) {
  return items.filter((p) => p.id !== id).map((p) => p.dependencies.includes(id)
    ? { ...p, dependencies: p.dependencies.filter((d) => d !== id), version: (p.version ?? 1) + 1 }
    : p
  )
}

function conflict(): never {
  throw Object.assign(new Error('Project changed'), { status: 409 })
}

function updateLocal(key: string, change: Mutation) {
  // Always re-read the owner's data under the cross-tab lock before merging edits.
  const items = readLocal(key)
  let next: Initiative[]
  if (change.kind === 'create') {
    next = [{ ...change.data, id: crypto.randomUUID(), version: 1 }, ...items]
  } else {
    const current = items.find((p) => p.id === change.id)
    const expected = change.kind === 'update' ? change.patch.version : change.version
    if (!current || (expected ?? 1) !== (current.version ?? 1)) conflict()
    next = change.kind === 'delete'
      ? removeAndUnlink(items, change.id)
      : items.map((p) => p.id === change.id
          ? { ...p, ...change.patch, id: p.id, version: (p.version ?? 1) + 1 }
          : p
        )
  }
  parseProjects(next)
  if (change.kind !== 'delete') {
    const project = change.kind === 'create' ? next[0] : next.find((p) => p.id === change.id)!
    if (!validDependencies(next, project.id, project.dependencies)) conflict()
  }
  localStorage.setItem(key, JSON.stringify(next))
  return next
}

function readLocal(key: string) {
  const raw = localStorage.getItem(key)
  return raw === null ? SEED : parseProjects(JSON.parse(raw))
}

export function ProjectsProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth()
  const api = isApiEnabled()
  const role = session?.user.accessRole
  // The executive/engineering switch changes the presentation, not the tenant.
  // Remount the entire scope so no open form or old request can cross accounts.
  const owner = session?.user.id
  const workspaceId = session?.workspaceId
  const key = owner ? STORAGE_PREFIX + '-' + owner + (workspaceId ? ':' + workspaceId : '') : ''
  return (
    <PortfolioScope
      key={key}
      storageKey={key}
      workspaceId={workspaceId}
      api={api}
      canEdit={!!owner && (!api || role === 'owner' || role === 'editor')}
    >
      {children}
    </PortfolioScope>
  )
}

function PortfolioScope({ children, storageKey, workspaceId, api, canEdit }: {
  children: React.ReactNode
  storageKey: string
  workspaceId?: string
  api: boolean
  canEdit: boolean
}) {
  const { copy } = useTranslation()
  const [initiatives, setInitiatives] = useState<Initiative[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const generation = useRef(0)
  const writing = useRef(false)

  const reload = useCallback(async () => {
    if (!storageKey || writing.current) return
    const requestId = ++generation.current
    setLoading(true)
    setFailed(false)
    try {
      const rows = api ? await fetchProjectsFromApi(workspaceId) : readLocal(storageKey)
      if (requestId === generation.current) setInitiatives(rows)
    } catch {
      if (requestId === generation.current) setFailed(true)
    } finally {
      if (requestId === generation.current) setLoading(false)
    }
  }, [api, storageKey, workspaceId])

  useEffect(() => {
    void reload()
    const sync = (e: StorageEvent) => {
      if (e.key === storageKey || e.key === null) void reload()
    }
    if (!api) window.addEventListener('storage', sync)
    return () => {
      generation.current++
      window.removeEventListener('storage', sync)
    }
  }, [api, reload, storageKey])

  const ready = !!storageKey && !failed && !loading
  const error = !failed ? null : api
    ? copy('Le portefeuille est indisponible. Vérifiez votre connexion et réessayez.')
    : copy('Impossible de lire les projets de ce navigateur. Les données existantes sont conservées.')

  const mutate = useCallback(async (change: Mutation) => {
    if (!canEdit) throw Object.assign(new Error('Read only'), { status: 403 })
    if (!ready || writing.current) throw new Error('Portfolio busy')
    writing.current = true
    setSaving(true)
    const id = ++generation.current
    try {
      let next: Initiative[]
      if (!api) {
        const seed = change.kind === 'update' && SEED.find(p => p.id === change.id)?.changePlan
        const local = change.kind === 'update' && seed && change.patch.changePlan
          ? { ...change, patch: { ...change.patch, changePlan: exampleText(change.patch.changePlan, seed, copy, true) } }
          : change
        const save = () => {
          if (id !== generation.current) conflict()
          return updateLocal(storageKey, local)
        }
        next = navigator.locks ? await navigator.locks.request(storageKey, save) : save()
      } else if (change.kind === 'create') {
        const created = await createProjectOnApi(change.data, workspaceId)
        next = [created, ...initiatives]
      } else if (change.kind === 'update') {
        const updated = await updateProjectOnApi(change.id, change.patch, workspaceId)
        next = initiatives.map((p) => p.id === change.id ? updated : p)
      } else {
        await deleteProjectOnApi(change.id, change.version, workspaceId)
        next = removeAndUnlink(initiatives, change.id)
      }
      if (id === generation.current) setInitiatives(next)
    } finally {
      writing.current = false
      if (id === generation.current) setSaving(false)
    }
  }, [api, ready, canEdit, initiatives, storageKey, workspaceId, copy])

  // Translate only the original demo fields. Edited and remote data keep their exact values.
  const visible = useMemo(() => api ? initiatives : initiatives.map(item => {
    const example = SEED.find(row => row.id === item.id)
    if (!example) return item
    return {
      ...item,
      changePlan: item.changePlan && example.changePlan ? exampleText(item.changePlan, example.changePlan, copy) : item.changePlan,
      name: item.name === example.name ? copy(example.name) : item.name,
      description: item.description === example.description ? copy(example.description) : item.description,
    }
  }), [api, initiatives, copy])

  const value = useMemo<ProjectsContextValue>(() => ({
    ready, loading, saving, error, mode: api ? 'api' : 'demo', canEdit, reload, initiatives: visible,
    addInitiative: (data) => mutate({ kind: 'create', data }),
    updateInitiative: (id, patch) => mutate({ kind: 'update', id, patch }),
    removeInitiative: (id, version) => mutate({ kind: 'delete', id, version }),
    getById: (id) => visible.find((p) => p.id === id),
  }), [ready, loading, saving, error, api, canEdit, reload, visible, mutate])

  return <ProjectsContext.Provider value={value}>{children}</ProjectsContext.Provider>
}

export function useProjects() {
  const ctx = useContext(ProjectsContext)
  if (!ctx) throw new Error('useProjects must be used within ProjectsProvider')
  return ctx
}
