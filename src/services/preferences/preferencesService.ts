import { scopedKey } from '@/services/auth/tokenService'
import { BRAND } from '@/lib/brand'
import type { Locale } from '@/i18n/config'

export type UserPreferences = {
  theme: 'dark' | 'light'
  density: 'comfortable' | 'compact'
  animations: boolean
  defaultWorkspaceId: string
  language: Locale
  notifications: {
    email: boolean
    aiInsights: boolean
    projectAlerts: boolean
    riskAlerts: boolean
    weeklyReports: boolean
    pipelineAlerts: boolean
  }
}

const KEY = `${BRAND.storagePrefix}-preferences`

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  density: 'comfortable',
  animations: true,
  defaultWorkspaceId: 'exec',
  language: 'en',
  notifications: {
    email: true,
    aiInsights: true,
    projectAlerts: true,
    riskAlerts: true,
    weeklyReports: false,
    pipelineAlerts: true,
  },
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(scopedKey(KEY))
    if (raw) return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) }
  } catch {
    /* ignore */
  }
  return DEFAULT_PREFERENCES
}

export function savePreferences(prefs: Partial<UserPreferences>) {
  const next = { ...loadPreferences(), ...prefs }
  try {
    localStorage.setItem(scopedKey(KEY), JSON.stringify(next))
    window.dispatchEvent(new Event('4chgm:preferences'))
  } catch {
    /* ignore */
  }
  return next
}
