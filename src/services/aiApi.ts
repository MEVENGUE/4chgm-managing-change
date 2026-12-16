import { hasDataConsent } from '@/lib/dataPolicy'
import { isApiEnabled, apiPost } from '@/lib/apiClient'

export type AiApiResponse = {
  content: string
  model?: string
  mock?: boolean
}

export type MermaidApiResponse = {
  code: string
  note: string
  mock?: boolean
}

export async function generateMermaidWithApi(prompt: string, context?: string): Promise<MermaidApiResponse | null> {
  if (!isApiEnabled() || !hasDataConsent()) return null
  return apiPost<MermaidApiResponse>('/api/v1/diagrams/mermaid', {
    prompt, context: context?.slice(0, 8000) ?? '', consentAccepted: true,
  })
}
