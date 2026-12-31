import type { Locale } from '../i18n/config'
import { localize } from '../i18n/messages'
import { healthScore, type Initiative } from '@/types/projects'
import { calendarDay, displayDate, dollars, localToday, overdue, projectLink, riskBand } from './portfolioDerived'
import { adoption, latest } from './changeData'
import { reviewMetrics } from './changeSummary'

export type InsightKind = 'risk' | 'budget' | 'bottleneck' | 'anomaly' | 'positive' | 'adoption' | 'actions'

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
  adoption: 'Adoption',
  actions: 'Actions en retard',
}

export function kindLabel(kind: InsightKind): string {
  return KIND_LABEL[kind]
}

export function insightLink({ kind, projectId }: Insight) {
  if (kind !== 'actions' && kind !== 'adoption') return projectLink(projectId)
  return '/dashboard/transformation?project=' + encodeURIComponent(projectId) + (kind === 'actions' ? '&tab=actions' : '')
}

// Keep the plan visible even if no group has reported usage yet.
export function portfolioAdoption(initiatives: Initiative[], today = localToday()) {
  const day = new Date(today * 86_400_000).toISOString().slice(0, 10)
  return initiatives.flatMap(({ id, name, changePlan: plan }) => {
    if (!plan?.groups.length) return []
    const dates = plan.groups.flatMap(group => {
      const pulse = latest(plan, group.id)
      return pulse?.active == null ? [] : [pulse.date]
    }).sort()
    const { behind, missing, pending } = reviewMetrics(plan)
    // Flag older snapshots, but keep the observation and its original denominator.
    const stale = dates.filter(date => (calendarDay(date) ?? today) < today - 28).length
    const late = plan.actions.filter(a => !a.done && a.dueDate < day)
    return [{
      id, name, ...adoption(plan), groups: plan.groups.length, behind, missing, stale,
      firstDate: dates[0] ?? null, lastDate: dates[dates.length - 1] ?? null,
      openActions: pending, overdueActions: late.length,
      oldestDue: late.map(a => a.dueDate).sort()[0] ?? null,
    }]
  })
}

export function generateInsights(initiatives: Initiative[], today = localToday(), locale: Locale = 'fr',
  summaries = portfolioAdoption(initiatives, today)): Insight[] {
  const insights: Insight[] = []
  const byId = new Map(summaries.map(row => [row.id, row]))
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
    // Adoption and follow-up can continue after delivery.
    const plan = byId.get(id)
    if (plan?.oldestDue) {
      add('actions', 'high', localize(locale, '{count} en retard. Première échéance dépassée le {date}.', {
        count: plan.overdueActions, date: displayDate(plan.oldestDue, locale),
      }))
    }
    if (plan && (plan.behind || plan.missing || plan.stale)) {
      add('adoption', plan.behind ? 'high' : 'medium', [
        plan.behind && localize(locale, 'Groupes sous l’objectif') + ' · ' + plan.behind,
        plan.missing && localize(locale, 'Groupes sans mesure d’usage') + ' · ' + plan.missing,
        plan.stale && localize(locale, 'Mesures de plus de 28 jours') + ' · ' + plan.stale,
      ].filter(Boolean).join(' / '))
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
    if (!plan?.overdueActions && !plan?.behind && !plan?.missing && !plan?.stale && !late && !flagged && !overBudget && status === 'on-track' && healthScore(item) >= 80) {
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
  overrunPct: number | null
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
  // Sum the individual USD amounts shown in Finance, rounded to cents.
  const sum = (amount: (i: Initiative) => number) =>
    initiatives.reduce((s, i) => s + Math.round(amount(i) * 100), 0) / 100
  const totalPlanned = sum(i => i.budgetPlanned)
  const totalSpent = sum(i => i.budgetSpent)
  const projectedTotal = sum(projectCost)
  const overrunPct = totalPlanned > 0 ? (projectedTotal - totalPlanned) * 100 / totalPlanned : null
  const atRiskCount = initiatives.filter((i) => i.status === 'at-risk').length
  const avgHealth = initiatives.length ? Math.round(initiatives.reduce((s, i) => s + healthScore(i), 0) / initiatives.length) : 0
  return { totalPlanned, totalSpent, projectedTotal, overrunPct, atRiskCount, avgHealth }
}
