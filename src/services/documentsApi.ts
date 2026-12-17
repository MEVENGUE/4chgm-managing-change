import { apiDelete, apiGet, apiUpload, isApiEnabled } from '@/lib/apiClient'

export type ApiDocument = {
  id: string
  workspace_id: string
  file_name: string
  file_type: string
  source_type: string
  storage_url: string
  status: 'pending' | 'processing' | 'parsed' | 'indexed' | 'failed'
  extracted_text: string
  metadata: Record<string, unknown>
  created_at: string
}

export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024
export const TEXT_FORMATS = ['txt', 'md', 'csv', 'json', 'log']
export const SERVER_FORMATS = [...TEXT_FORMATS, 'pdf', 'docx', 'pptx', 'xlsx', 'png', 'jpg', 'jpeg', 'webp']

export function checkDocument(file: File, formats = SERVER_FORMATS) {
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (!file.name.includes('.') || !ext || !formats.includes(ext)) {
    throw new Error('Choisissez un fichier au format ' + formats.join(', ') + '.')
  }
  if (!file.size) throw new Error('Le fichier est vide.')
  if (file.size > MAX_DOCUMENT_BYTES) throw new Error('Le fichier dépasse la limite de 4 Mo.')
}

function validate(doc: ApiDocument) {
  if (
    !doc || typeof doc.id !== 'string' || !doc.id || typeof doc.workspace_id !== 'string' ||
    typeof doc.file_name !== 'string' || typeof doc.file_type !== 'string' ||
    typeof doc.extracted_text !== 'string' || typeof doc.created_at !== 'string' ||
    !['pending', 'processing', 'parsed', 'indexed', 'failed'].includes(doc.status)
  ) throw new Error('Réponse documentaire invalide.')
  return doc
}

export async function uploadDocumentToApi(file: File): Promise<ApiDocument | null> {
  if (!isApiEnabled()) return null
  checkDocument(file)
  return validate(await apiUpload<ApiDocument>('/api/v1/documents/upload', file))
}

export async function listDocumentsFromApi(): Promise<ApiDocument[] | null> {
  if (!isApiEnabled()) return null
  const rows = await apiGet<ApiDocument[]>('/api/v1/documents')
  if (!Array.isArray(rows)) throw new Error('Liste documentaire invalide.')
  return rows.map(validate)
}

export async function deleteDocumentFromApi(id: string) {
  if (!isApiEnabled() || !id) throw new Error('Document indisponible.')
  await apiDelete('/api/v1/documents/' + encodeURIComponent(id))
}
