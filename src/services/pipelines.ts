import { apiGet, apiPost, isApiEnabled } from '@/lib/apiClient'
import { hasDataConsent } from '@/lib/dataPolicy'
import type { ApiDocument } from '@/services/documentsApi'

type DocumentSummary = Pick<ApiDocument, 'id' | 'file_name' | 'source_type' | 'status' | 'created_at' | 'metadata'>
export type Job = Omit<DocumentSummary, 'metadata'> & {
  issue?: 'parse_failed' | 'embeddings_unavailable'
}

const route = '/api/v1/documents'

function jobOf(doc: DocumentSummary): Job {
  const { id, file_name, source_type, status, created_at } = doc
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(id) || typeof file_name !== 'string' ||
    typeof source_type !== 'string' || typeof created_at !== 'string' || typeof status !== 'string') {
    throw new Error('Traitement invalide.')
  }
  const code = doc.metadata?.error
  const issue = code === 'parse_failed' || code === 'embeddings_unavailable' ? code : undefined
  return { id, file_name, source_type, status, created_at, issue }
}

export async function fetchJobs() {
  if (!isApiEnabled()) throw new Error('API non configurée.')
  const docs = await apiGet<DocumentSummary[]>(route + '?summary=true')
  if (!Array.isArray(docs)) throw new Error('Liste des traitements invalide.')
  return docs.map(jobOf)
}

export function canRetry(job: Job) {
  return job.source_type === 'upload' && (job.status === 'failed' || job.status === 'parsed')
}

export async function retryJob(job: Job) {
  if (!isApiEnabled() || !hasDataConsent() || !canRetry(job) || !/^[a-zA-Z0-9_-]+$/.test(job.id)) {
    throw new Error('Relance non autorisée.')
  }
  const doc = await apiPost<ApiDocument>(`${route}/${encodeURIComponent(job.id)}/parse`)
  if (doc.id !== job.id) throw new Error('Réponse incohérente.')
  return jobOf(doc)
}

export function formatTimestamp(value: string | null, locale = 'fr') {
  if (!value) return '—'
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return '—'
  return new Date(timestamp).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
}

export type FieldMapping = { id: string; source: string; sample: string; target: string }

export const CANONICAL_FIELDS = ['Initiative', 'Status', 'Owner', 'Due Date', 'Story Points', 'Risk', 'Budget', 'Ignore']

export const SAMPLE_MAPPING: FieldMapping[] = [
  { id: '1', source: 'summary', sample: 'Migrate payment service', target: 'Initiative' },
  { id: '2', source: 'status', sample: 'In Progress', target: 'Status' },
  { id: '3', source: 'assignee.displayName', sample: 'Alex Johnson', target: 'Owner' },
  { id: '4', source: 'duedate', sample: '2026-09-30', target: 'Due Date' },
  { id: '5', source: 'customfield_10016', sample: '8', target: 'Story Points' },
  { id: '6', source: 'priority.name', sample: 'High', target: 'Risk' },
]
