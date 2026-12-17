import type { Locale } from '../i18n/config'
import type { Initiative } from '@/types/projects'
import { dollars } from './portfolioDerived'

export const metrics = {
  budgetSpent: { label: 'Dépenses', tone: 'var(--primary)', format: dollars },
  progress: { label: 'Avancement', tone: 'var(--success)', format: (value: number) => `${value} %` },
  riskScore: { label: 'Risque', tone: 'var(--warning)', format: (value: number) => `${value}/100` },
  impactScore: { label: 'Impact', tone: 'var(--secondary)', format: (value: number) => `${value}/100` },
}
export type AnalyticsMetricKey = keyof typeof metrics

export function rankPortfolio(items: Initiative[], key: AnalyticsMetricKey, locale: Locale = 'fr') {
  const sorted = [...items].sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name, locale))
  const range = key === 'budgetSpent' ? sorted[0]?.budgetSpent ?? 0 : 100
  return sorted.map((item) => ({
    item,
    value: metrics[key].format(item[key], locale),
    width: range ? 100 * item[key] / range : 0,
  }))
}
