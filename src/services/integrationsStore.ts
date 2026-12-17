import { scopedKey } from '@/services/auth/tokenService'
import { CONNECTORS } from '@/services/connectors'
import { isApiEnabled } from '@/lib/apiClient'
import type { ApiIntegration } from '@/services/integrationsApi'

type DemoState = Record<string, { runs: number; lastSync: string | null }>

function readDemo() {
  if (isApiEnabled()) throw new Error('Démonstration désactivée.')
  const key = scopedKey('4chgm-integrations')
  const json = window.localStorage.getItem(key)
  const stored: DemoState = json ? JSON.parse(json) : {}
  if (!stored || Array.isArray(stored) || typeof stored !== 'object') throw new Error('Stockage invalide.')
  return { key, stored }
}

export function listDemoIntegrations(): ApiIntegration[] {
  const { stored } = readDemo()
  return CONNECTORS.map(({ id }) => {
    const row = stored[id]
    if (row && (!Number.isSafeInteger(row.runs) || row.runs < 0 || (row.lastSync !== null && typeof row.lastSync !== 'string'))) {
      throw new Error('Données de démonstration invalides.')
    }
    return {
      id, provider: id, status: row ? 'connected' : 'available',
      records: row?.runs ?? 0, lastSync: row?.lastSync ?? null,
    }
  })
}

export function simulateIntegration(provider: string, action: 'connect' | 'run' | 'disconnect') {
  if (!CONNECTORS.some((entry) => entry.id === provider)) throw new Error('Connecteur inconnu.')
  const { key, stored } = readDemo()
  if (action === 'disconnect') delete stored[provider]
  else if (action === 'connect') stored[provider] ??= { runs: 0, lastSync: null }
  else {
    if (!stored[provider]) throw new Error('Simulation inactive.')
    stored[provider].runs++
    stored[provider].lastSync = new Date().toISOString()
  }
  window.localStorage.setItem(key, JSON.stringify(stored))
}
