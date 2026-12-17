import type { Initiative } from '@/types/projects'
import { dollars, localToday, overdue, riskBand } from './portfolioDerived'
import { generateInsights, forecastPortfolio, type Insight, type Forecast } from '@/lib/insights'

export type IntelNotification = {
  id: string
  title: string
  severity: 'high' | 'medium' | 'low'
  time: string
  source: 'project' | 'budget' | 'risk' | 'system'
}

export type AnalyticsSnapshot = {
  velocityTrend: number
  adoptionTrend: number
  costVariance: number
  atRiskPct: number
  onTrackPct: number
}

export type RiskSummary = {
  high: number
  medium: number
  low: number
  topRisks: { name: string; score: number; owner: string }[]
}

export type RoadmapSnapshot = {
  phase: string
  count: number
  avgProgress: number
  initiatives: string[]
}[]

export type PlatformIntelligence = {
  insights: Insight[]
  forecast: Forecast
  analytics: AnalyticsSnapshot
  risks: RiskSummary
  roadmap: RoadmapSnapshot
  notifications: IntelNotification[]
  executiveSummary: string
  recommendations: string[]
  updatedAt: string
}


export function derivePlatformState(initiatives: Initiative[], today = localToday()): PlatformIntelligence {
  const insights = generateInsights(initiatives, today)
  const forecast = forecastPortfolio(initiatives)
  const open = initiatives.filter((item) => item.status !== 'completed')
  const onTrack = open.filter((item) => item.status === 'on-track').length
  const late = open.filter((item) => overdue(item, today)).length
  const total = initiatives.length
  const updatedAt = new Date()
  const analytics: AnalyticsSnapshot = {
    velocityTrend: total ? Math.round(initiatives.reduce((s, i) => s + i.progress, 0) / total) : 0,
    adoptionTrend: total ? Math.round((total - open.length) * 100 / total) : 0,
    costVariance: forecast.overrunPct,
    atRiskPct: open.length ? Math.round(forecast.atRiskCount * 100 / open.length) : 0,
    onTrackPct: open.length ? Math.round(onTrack * 100 / open.length) : 0,
  }
  const risks: RiskSummary = {
    high: open.filter((i) => riskBand(i.riskScore) === 'high').length,
    medium: open.filter((i) => riskBand(i.riskScore) === 'medium').length,
    low: open.filter((i) => riskBand(i.riskScore) === 'low').length,
    topRisks: open
      .filter((i) => i.status === 'at-risk' || riskBand(i.riskScore) !== 'low')
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 5)
      .map((i) => ({ name: i.name, score: i.riskScore, owner: i.owner })),
  }
  const phaseMap = new Map<string, Initiative[]>()
  for (const i of initiatives) {
    const group = phaseMap.get(i.phase) ?? []
    group.push(i)
    phaseMap.set(i.phase, group)
  }
  const roadmap = Array.from(phaseMap.entries()).map(([phase, items]) => ({
    phase,
    count: items.length,
    avgProgress: Math.round(items.reduce((s, x) => s + x.progress, 0) / items.length),
    initiatives: items.map((x) => x.name),
  }))
  const time = `Évalué à ${updatedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
  const notifications: IntelNotification[] = insights.map((ins) => ({
    id: ins.id,
    title: ins.title,
    severity: ins.severity,
    time,
    source: ins.kind === 'budget' ? 'budget' : ins.kind === 'risk' ? 'risk' : 'project',
  }))
  const recommendations: string[] = []
  if (late) recommendations.push(`Revoir les échéances dépassées avec les responsables concernés (${late}).`)
  if (risks.high || forecast.atRiskCount) recommendations.push('Préparer un plan d’action pour les initiatives à risque ou dont le score atteint 70/100.')
  if (initiatives.some((i) => i.budgetSpent > i.budgetPlanned)) recommendations.push('Vérifier les dépassements ligne par ligne avant toute réallocation.')
  if (forecast.projectedTotal > forecast.totalPlanned) recommendations.push(`Examiner un dépassement potentiel de ${dollars(forecast.projectedTotal - forecast.totalPlanned)} à terminaison.`)
  if (!total) recommendations.push('Ajouter les premières initiatives avec leurs responsables et échéances.')

  const executiveSummary = total
    ? `Sur ${total} initiatives, ${total - open.length} sont terminées. Parmi les ${open.length} encore ouvertes, ${onTrack} sont déclarées en bonne voie et ${forecast.atRiskCount} à risque. Échéances dépassées · ${late}.`
    : 'Ce portefeuille ne contient aucune initiative.'

  return { insights, forecast, analytics, risks, roadmap, notifications, executiveSummary, recommendations, updatedAt: updatedAt.toISOString() }
}
