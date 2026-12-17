/** Politique de traitement des données utilisateur pour les services IA. */

import { scopedKey } from '@/services/auth/tokenService'

export const DATA_POLICY_VERSION = '2.0'

export const DATA_POLICY_STORAGE_KEY = '4chgm-ai-data-consent'

export const DATA_POLICY_SUMMARY = {
  title: 'Politique de traitement des données IA',
  purposes: [
    'Personnaliser les réponses du copilot selon votre organisation, portfolio et documents',
    'Analyser les fichiers que vous importez pour en extraire résumés et recommandations',
    'Améliorer les citations du Knowledge Center et les statistiques de transformation',
  ],
  dataProcessed: [
    'Messages du copilot et contexte organisationnel (workspace, initiatives)',
    'Texte des documents et des requêtes, transmis à OpenAI si le service est activé',
    'Métadonnées de session (horodatage, consentement)',
  ],
  retention: 'En entreprise, les documents et conversations sont conservés sur le serveur de l’organisation. En démonstration, ils restent dans ce navigateur. Le retrait du consentement bloque les nouveaux traitements sans effacer les données déjà enregistrées.',
  thirdParties: ['OpenAI (modèle configuré via OPENAI_MODEL) — uniquement si OPENAI_API_KEY est définie'],
  rights: ['Refuser le consentement bloque l\'upload IA mais pas la navigation', 'Supprimer les documents ingérés depuis Knowledge Center', 'Exporter vos initiatives depuis Projects'],
}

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
