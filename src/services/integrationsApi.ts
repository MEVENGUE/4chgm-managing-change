import { apiDelete, apiGet, isApiEnabled } from '@/lib/apiClient'

export type ApiIntegration = {
  id: string
  provider: string
  status: string
  records: number
  lastSync: string | null
}

const route = '/api/v1/integrations'

// Le serveur actuel ne propose qu’un catalogue en production et des
// connecteurs simulés en développement. Aucun OAuth n’est lancé depuis cette vue.
export async function fetchIntegrationsFromApi(): Promise<ApiIntegration[]> {
  if (!isApiEnabled()) throw new Error('API non configurée.')
  const list = await apiGet<ApiIntegration[]>(route)
  if (!Array.isArray(list) || list.some((row) =>
    !row || !row.id || typeof row.id !== 'string' || typeof row.provider !== 'string' ||
    !/^[a-zA-Z0-9_-]+$/.test(row.provider) || typeof row.status !== 'string' ||
    !Number.isSafeInteger(row.records) || row.records < 0 ||
    (row.lastSync !== null && typeof row.lastSync !== 'string')
  )) throw new Error('Catalogue invalide.')
  return list
}

export function disconnectIntegration(provider: string) {
  if (!isApiEnabled() || !/^[a-zA-Z0-9_-]+$/.test(provider)) throw new Error('Connecteur non disponible.')
  return apiDelete(`${route}/${encodeURIComponent(provider)}`)
}
