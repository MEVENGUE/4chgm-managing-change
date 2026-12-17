/** Politique de traitement des données utilisateur pour les services IA. */

import { scopedKey } from '@/services/auth/tokenService'

export const DATA_POLICY_VERSION = '2.0'

export const DATA_POLICY_STORAGE_KEY = '4chgm-ai-data-consent'

export function hasDataConsent(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const raw = localStorage.getItem(scopedKey(DATA_POLICY_STORAGE_KEY))
    if (!raw) return false
    const parsed = JSON.parse(raw) as { version: string; acceptedAt: string }
    return parsed.version === DATA_POLICY_VERSION
  } catch {
    return false
  }
}

export function acceptDataConsent(): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(
    scopedKey(DATA_POLICY_STORAGE_KEY),
    JSON.stringify({ version: DATA_POLICY_VERSION, acceptedAt: new Date().toISOString() })
  )
  window.dispatchEvent(new Event('4chgm:consent'))
}

export function revokeDataConsent(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(scopedKey(DATA_POLICY_STORAGE_KEY))
  window.dispatchEvent(new Event('4chgm:consent'))
}
