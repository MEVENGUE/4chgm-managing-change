import { localize } from '../i18n/messages'
import type { Locale } from '../i18n/config'
import type { Initiative, InitiativeStatus } from '@/types/projects'

export const statuses: Record<InitiativeStatus, string> = {
  planning: 'Planification',
  'on-track': 'En bonne voie',
  'at-risk': 'À risque',
  'on-hold': 'En pause',
  completed: 'Terminée',
}

const phases = new Map([
  ['Discovery', 'Exploration'], ['Foundation', 'Fondations'], ['Build', 'Réalisation'],
  ['Optimization', 'Optimisation'], ['Scale', 'Déploiement'], ['Migration', 'Migration'],
])

export function phaseText(phase: string, locale: Locale) {
  const label = phases.get(phase)
  return label ? localize(locale, label) : phase
}

export function projectLink(id: string) {
  return `/dashboard/projects?project=${encodeURIComponent(id)}`
}

export function dollars(value: number, locale: Locale = 'fr') {
  return new Intl.NumberFormat(locale, {
    style: 'currency', currency: 'USD', maximumFractionDigits: 2, minimumFractionDigits: 0,
  }).format(value)
}

// Les dates du portefeuille désignent des jours calendaires, sans fuseau horaire.
export function calendarDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const ms = Date.parse(value)
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return null
  return ms / 86_400_000
}

export function displayDate(value: string, locale: Locale = 'fr') {
  const day = calendarDay(value)
  return day === null ? localize(locale, 'Date à préciser') : new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(day * 86_400_000)
}

export function localToday(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000
}

export function overdue(item: Initiative, today = localToday()) {
  const due = calendarDay(item.dueDate)
  return item.status !== 'completed' && due !== null && due < today
}

export function riskBand(score: number) {
  return score >= 70 ? 'high' : score >= 45 ? 'medium' : 'low'
}

export function deriveScrumBoard(initiatives: Initiative[]) {
  return Object.entries(statuses).map(([status, title]) => ({
    status,
    title,
    items: initiatives.filter((item) => item.status === status),
  }))
}

export function openDependencies(initiatives: Initiative[]) {
  const byId = new Map(initiatives.map((item) => [item.id, item]))
  return initiatives.flatMap((item) => {
    if (item.status === 'completed') return []
    const pending = Array.from(new Set(item.dependencies))
      .map((id) => byId.get(id))
      .filter((dep) => dep?.status !== 'completed')
    return pending.length ? [{ item, pending }] : []
  })
}

export function buildSchedule(initiatives: Initiative[]) {
  const scheduled: { item: Initiative; start: number; end: number }[] = []
  const undated: Initiative[] = []
  for (const item of initiatives) {
    const start = calendarDay(item.startDate)
    const end = calendarDay(item.dueDate)
    if (start === null || end === null || end < start) undated.push(item)
    else scheduled.push({ item, start, end })
  }
  scheduled.sort((a, b) => a.start - b.start || a.end - b.end)
  const first = scheduled[0]?.start ?? 0
  const last = scheduled.reduce((max, row) => Math.max(max, row.end), first)
  return { scheduled, undated, first, last, span: last - first + 1 }
}
