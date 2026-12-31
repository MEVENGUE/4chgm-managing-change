import { hasDataConsent } from '@/lib/dataPolicy'
import type { Locale } from '@/i18n/config'
import { isApiEnabled, apiResponse } from '@/lib/apiClient'

export async function downloadExecutivePdfFromApi(locale: Locale = 'fr', includeAnalysis = false, signal?: AbortSignal): Promise<Blob | null> {
  if (!isApiEnabled() || (includeAnalysis && !hasDataConsent())) return null
  try {
    const res = includeAnalysis
      ? await apiResponse('/api/v1/exports/executive/analysis', {
          method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale, consentAccepted: true }),
        })
      : await apiResponse(`/api/v1/exports/executive/download?locale=${locale}`, { signal })
    if (!res.ok) return null
    return res.blob()
  } catch {
    return null
  }
}

export async function exportExecutiveReport(orgName: string, format: 'pdf' | 'pptx' = 'pdf') {
  if (!isApiEnabled() || !hasDataConsent()) return null
  try {
    const res = await apiResponse(`/api/v1/exports/executive`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: '4CHGM Executive Report', orgName, format, consentAccepted: true }),
    })
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}
