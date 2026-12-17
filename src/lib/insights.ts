import type { Locale } from '../i18n/config'
import { localize } from '../i18n/messages'
import { healthScore, type Initiative } from '@/types/projects'
import { displayDate, dollars, localToday, overdue, riskBand } from './portfolioDerived'

export type InsightKind = 'risk' | 'budget' | 'bottleneck' | 'anomaly' | 'positive'

export type Insight = {
  id: string
  projectId: string
  kind: InsightKind
  severity: 'high' | 'medium' | 'low'
  title: string
  detail: string
}

const KIND_LABEL: Record<InsightKind, string> = {
  risk: 'Risque',
  budget: 'Budget',
  bottleneck: 'Dépendance',
  anomaly: 'Échéance',
  positive: 'Point fort',
}

export function kindLabel(kind: InsightKind): string {
  return KIND_LABEL[kind]
}

export function generateInsights(initiatives: Initiative[], today = localToday(), locale: Locale = 'fr'): Insight[] {
  const insights: Insight[] = []
  const dependents = new Map<string, number>()
  for (const item of initiatives) {
    if (item.status === 'completed') continue
    for (const id of new Set(item.dependencies)) dependents.set(id, (dependents.get(id) ?? 0) + 1)
  }

  for (const item of initiatives) {
    const { id, name, budgetSpent, budgetPlanned, riskScore, status, owner, progress } = item
    const add = (kind: InsightKind, severity: Insight['severity'], detail: string) => {
      insights.push({ id: `${kind}-${id}`, projectId: id, kind, severity, title: `${name} · ${localize(locale, kindLabel(kind))}`, detail })
    }
    const overBudget = budgetSpent > budgetPlanned
    if (overBudget) {
      add('budget', 'high', budgetPlanned
        ? localize(locale, 'Dépassement de {amount} sur {budget} prévus.', { amount: dollars(budgetSpent - budgetPlanned, locale), budget: dollars(budgetPlanned, locale) })
        : localize(locale, '{amount} dépensés sans budget prévu.', { amount: dollars(budgetSpent, locale) }))
    }
    if (status === 'completed') continue
    if (!overBudget && budgetPlanned > 0 && budgetSpent >= budgetPlanned * 0.95 && progress < 100) {
      add('budget', 'medium', localize(locale, 'Au moins 95 % du budget consommé pour {progress} % d’avancement.', { progress }))
    }
    const late = overdue(item, today)
    const flagged = status === 'at-risk' || riskBand(riskScore) === 'high'
    if (late) add('anomaly', 'high', localize(locale, 'Échéance du {date} dépassée. Confirmer le planning avec {owner}.', { date: displayDate(item.dueDate, locale), owner }))
    if (flagged) add('risk', riskBand(riskScore) === 'high' ? 'high' : 'medium', localize(locale, 'Risque déclaré de {riskScore}/100. Examiner le plan d’action avec {owner}.', { riskScore, owner }))
    const count = dependents.get(id)
    if (count && (flagged || late || status === 'on-hold')) {
      add('bottleneck', 'high', localize(locale, 'Initiatives ouvertes dépendantes · {count}. Vérifier les dates avec {owner}.', { count, owner }))
    }
    if (!late && !flagged && !overBudget && status === 'on-track' && healthScore(item) >= 80) {
      add('positive', 'low', localize(locale, 'Indice de santé de {score}/100 pour {progress} % d’avancement.', { score: healthScore(item), progress }))
    }
  }
  const order = { high: 0, medium: 1, low: 2 }
  return insights.sort((a, b) => order[a.severity] - order[b.severity])
}

export type Forecast = {
  totalPlanned: number
  totalSpent: number
  projectedTotal: number
  overrunPct: number
  atRiskCount: number
  avgHealth: number
}

export const forecastMethod = 'La projection retient les dépenses finales pour les initiatives terminées. Pour les autres, elle extrapole les dépenses au prorata de l’avancement. Jusqu’à 5 % d’avancement ou sans dépense, elle retient le plus élevé du budget et des dépenses.'

export function projectCost(item: Initiative) {
  if (item.status === 'completed') return item.budgetSpent
  if (item.progress <= 5 || !item.budgetSpent) return Math.max(item.budgetSpent, item.budgetPlanned)
  return Math.max(item.budgetSpent, item.budgetSpent * 100 / item.progress)
}

export function forecastPortfolio(initiatives: Initiative[]): Forecast {
  const totalPlanned = initiatives.reduce((s, i) => s + i.budgetPlanned, 0)
  const totalSpent = initiatives.reduce((s, i) => s + i.budgetSpent, 0)
  const projectedTotal = initiatives.reduce((s, i) => s + projectCost(i), 0)
  const overrunPct = totalPlanned > 0 ? Math.round((projectedTotal - totalPlanned) * 100 / totalPlanned) : 0
  const atRiskCount = initiatives.filter((i) => i.status === 'at-risk').length
  const avgHealth = initiatives.length ? Math.round(initiatives.reduce((s, i) => s + healthScore(i), 0) / initiatives.length) : 0
  return { totalPlanned, totalSpent, projectedTotal, overrunPct, atRiskCount, avgHealth }
}
