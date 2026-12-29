import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/apiClient'
import { isChangePlan } from '@/lib/changeData'
import { STATUS_META, type Initiative } from '@/types/projects'

function validVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1
}

function path(workspaceId?: string, id?: string, version?: number) {
  const params = new URLSearchParams()
  if (workspaceId) params.set('workspace_id', workspaceId)
  if (id !== undefined) {
    if (!id || !validVersion(version)) throw new Error('Une version du projet est nécessaire. Actualisez le portefeuille.')
    params.set('expected_version', String(version))
  }
  const query = params.toString()
  return '/api/v1/projects' + (id ? '/' + encodeURIComponent(id) : '') + (query ? '?' + query : '')
}

// A rejected response must never appear as an empty portfolio or a successful write.
function parseProject(value: unknown, workspaceId?: string, requireVersion = true): Initiative {
  if (!value || typeof value !== 'object') throw new Error('Invalid project')
  const p = value as Initiative & { workspace_id?: string }
  if (
    (workspaceId && p.workspace_id !== workspaceId) ||
    'change_plan' in p || (p.changePlan != null && !isChangePlan(p.changePlan)) ||
    ![p.id, p.name, p.description, p.owner, p.phase, p.status, p.startDate, p.dueDate].every((v) => typeof v === 'string') ||
    !p.id || !p.name.trim() || !Object.prototype.hasOwnProperty.call(STATUS_META, p.status) ||
    ![p.budgetPlanned, p.budgetSpent].every((v) => Number.isFinite(v) && v >= 0) ||
    ![p.progress, p.riskScore, p.impactScore].every((v) => Number.isInteger(v) && v >= 0 && v <= 100) ||
    ![p.dependencies, p.tags].every((v) => Array.isArray(v) && v.every((item) => typeof item === 'string')) ||
    ((requireVersion || p.version !== undefined) && !validVersion(p.version))
  ) throw new Error('Invalid project data')
  return p
}

// Older browser-only portfolios predate versioning. Remote responses always require it.
export function parseProjects(value: unknown, workspaceId?: string, requireVersion = workspaceId !== undefined): Initiative[] {
  if (!Array.isArray(value)) throw new Error('Invalid portfolio')
  const rows = value.map((p) => parseProject(p, workspaceId, requireVersion))
  if (new Set(rows.map((p) => p.id)).size !== rows.length) throw new Error('Duplicate project')
  return rows
}

function payload(data: Partial<Initiative>) {
  if (data.changePlan != null && !isChangePlan(data.changePlan)) throw new Error('Invalid change plan')
  return {
    title: data.name,
    description: data.description,
    status: data.status,
    risk_score: data.riskScore,
    impact_score: data.impactScore,
    budget_planned: data.budgetPlanned,
    budget_spent: data.budgetSpent,
    progress: data.progress,
    owner: data.owner,
    phase: data.phase,
    start_date: data.startDate,
    due_date: data.dueDate,
    tags: data.tags,
    dependencies: data.dependencies,
    ...(data.changePlan === undefined ? {} : { change_plan: data.changePlan }),
  }
}

function parseWrite(value: unknown, data: Partial<Initiative>, workspaceId?: string) {
  const project = parseProject(value, workspaceId)
  // An older server may ignore a plan update and return the rest of the project.
  if (data.changePlan !== undefined && (
    project.changePlan === undefined || (data.changePlan === null) !== (project.changePlan === null)
  )) throw new Error('Unexpected change plan response')
  return project
}

export async function fetchProjectsFromApi(workspaceId?: string) {
  return parseProjects(await apiGet(path(workspaceId)), workspaceId, true)
}

export async function createProjectOnApi(data: Omit<Initiative, 'id'>, workspaceId?: string) {
  return parseWrite(await apiPost(path(workspaceId), payload(data)), data, workspaceId)
}

export async function updateProjectOnApi(id: string, data: Partial<Initiative>, workspaceId?: string) {
  const updated = parseWrite(await apiPatch(path(workspaceId, id, data.version), payload(data)), data, workspaceId)
  if (updated.id !== id) throw new Error('Unexpected project response')
  return updated
}

export async function deleteProjectOnApi(id: string, version?: number, workspaceId?: string) {
  return apiDelete(path(workspaceId, id, version))
}
