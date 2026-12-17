import type { Initiative } from '@/types/projects'
import type { KpiMetric, ImpactSegment } from '@/types/dashboard'
import { forecastPortfolio } from './insights'
import { localToday, overdue } from './portfolioDerived'

export type PortfolioDashboard = ReturnType<typeof buildDashboardFromPortfolio>

export function buildDashboardFromPortfolio(initiatives: Initiative[], today = localToday()) {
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
    { label: 'Élevé · 70 à 100', value: high, color: 'var(--danger)' },
    { label: 'Modéré · 40 à 69', value: medium, color: 'var(--warning)' },
    { label: 'Faible · 0 à 39', value: total - high - medium, color: 'var(--success)' },
  ]
  const kpis: KpiMetric[] = [
    { id: 'projects', title: 'Initiatives', value: total, change: `${completed} terminées · ${paused} en pause` },
    { id: 'progress', title: 'Avancement moyen', value: avgProgress === null ? '—' : `${avgProgress} %`, change: 'Moyenne des avancements déclarés' },
    { id: 'risk', title: 'Déclarées à risque', value: forecast.atRiskCount, change: `${late} échéances dépassées` },
    {
      id: 'budget',
      title: 'Budget consommé',
      value: forecast.totalPlanned ? `${Math.round(100 * forecast.totalSpent / forecast.totalPlanned)} %` : '—',
      change: `${initiatives.filter((i) => i.budgetSpent > i.budgetPlanned).length} dépassements individuels`,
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
