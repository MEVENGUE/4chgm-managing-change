import { hasDataConsent } from '@/lib/dataPolicy'

export const isApiEnabled = () => !!process.env.NEXT_PUBLIC_4CHGM_API_BASE?.trim()

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly detail = '') {
    super(detail || ({
      0: 'Réseau indisponible. Vérifiez la connexion puis réessayez.',
      401: 'Session expirée. Reconnectez-vous.',
      403: 'Vos droits ne permettent pas cette action.',
      404: 'Ressource introuvable.',
      409: 'Les données ont changé. Actualisez avant de réessayer.',
      413: 'Envoi trop volumineux. Limite de 4 Mo.',
      422: 'Vérifiez les données saisies.',
      429: 'Trop de tentatives. Réessayez plus tard.',
    } as Record<number, string>)[status] || 'Service indisponible. Réessayez dans quelques instants.')
    this.name = 'ApiError'
  }
}

export async function apiResponse(path: string, init: RequestInit = {}) {
  if (!isApiEnabled() || !path.startsWith('/api/v1/')) throw new ApiError(503)
  const headers = new Headers(init.headers)
  headers.set('x-4chgm', '1')
  let res: Response
  try {
    res = await fetch('/api/gateway/' + path.slice('/api/v1/'.length), {
      ...init, headers, cache: 'no-store', credentials: 'same-origin', redirect: 'error',
    })
  } catch {
    throw new ApiError(0)
  }
  if (res.ok) return res
  if (res.status === 401 && !path.startsWith('/api/v1/auth/') && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('4chgm:expired'))
  }
  const data = await res.json().catch(() => null)
  throw new ApiError(res.status, typeof data?.detail === 'string' ? data.detail : '')
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await apiResponse(path, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  return res.status === 204 ? undefined as T : res.json()
}

export const apiGet = <T>(path: string) => request<T>('GET', path)
export const apiPost = <T>(path: string, body?: unknown) => request<T>('POST', path, body)
export const apiPatch = <T>(path: string, body?: unknown) => request<T>('PATCH', path, body)
export const apiDelete = (path: string) => request<void>('DELETE', path)

export async function apiUpload<T>(path: string, file: File): Promise<T> {
  if (file.size > 4 * 1024 * 1024) throw new ApiError(413)
  const form = new FormData()
  if (!hasDataConsent()) throw new ApiError(403, 'Confirmez le traitement des données avant cet import.')
  form.append('consentAccepted', 'true')
  form.append('file', file)
  return (await apiResponse(path, { method: 'POST', body: form })).json()
}

export async function withApi<T>(path: string, mock: () => Promise<T> | T): Promise<T> {
  return isApiEnabled() ? apiGet<T>(path) : mock()
}
