import type { Locale } from '../i18n/config'
import { localize } from '../i18n/messages'
import type { Initiative } from '@/types/projects'
import type { KpiMetric, ImpactSegment } from '@/types/dashboard'
import { forecastPortfolio } from './insights'
import { localToday, overdue } from './portfolioDerived'

export type PortfolioDashboard = ReturnType<typeof buildDashboardFromPortfolio>

export function buildDashboardFromPortfolio(initiatives: Initiative[], today = localToday(), locale: Locale = 'fr') {
  const copy = (label: string) => localize(locale, label)
  const total = initiatives.length
  const forecast = forecastPortfolio(initiatives)
  const onTrack = initiatives.filter((i) => i.status === 'on-track').length
  const completed = initiatives.filter((i) => i.status === 'completed').length
  const paused = initiatives.filter((i) => i.status === 'on-hold').length
  const late = initiatives.filter((i) => overdue(i, today)).length
  const avgProgress = total ? Math.round(initiatives.reduce((s, i) => s + i.progress, 0) / total) : null
  const high = initiatives.filter((i) => i.impactScore >= 70).length
  const medium = initiatives.filter((i) => i.impactScore >= 40 && i.impactScore < 70).length
  const impactDistribution: ImpactSegment[] = [
    { label: copy('Élevé · 70 à 100'), value: high, color: 'var(--danger)' },
    { label: copy('Modéré · 40 à 69'), value: medium, color: 'var(--warning)' },
    { label: copy('Faible · 0 à 39'), value: total - high - medium, color: 'var(--success)' },
  ]
  const kpis: KpiMetric[] = [
    { id: 'projects', title: copy('Initiatives'), value: total, change: localize(locale, '{completed} terminées · {paused} en pause', { completed, paused }) },
    { id: 'progress', title: copy('Avancement moyen'), value: avgProgress === null ? '—' : `${avgProgress} %`, change: copy('Moyenne des avancements déclarés') },
    { id: 'risk', title: copy('Déclarées à risque'), value: forecast.atRiskCount, change: copy('Échéances dépassées') + ' · ' + late },
    {
      id: 'budget',
      title: copy('Budget consommé'),
      value: forecast.totalPlanned ? `${Math.round(100 * forecast.totalSpent / forecast.totalPlanned)} %` : '—',
      change: copy('Dépassements de budget') + ' · ' + initiatives.filter(i => i.budgetSpent > i.budgetPlanned).length,
    },
  ]
  return {
    kpis,
    overview: {
      projectsOnTrack: onTrack, projectsTotal: total, atRisk: forecast.atRiskCount,
      completed, paused, late, avgProgress, impactDistribution,
    },
    initiatives,
    healthScore: forecast.avgHealth,
  }
}
