import type { Locale } from '@/i18n/config'
import { localToday, openDependencies, overdue, phaseText } from '@/lib/portfolioDerived'
import { healthScore, type Initiative, type InitiativeStatus } from '@/types/projects'

export type Signal = 'late' | 'overBudget' | 'waiting'
type Filters = {
  search: string
  status: 'all' | InitiativeStatus
  signal: Signal | null
  sort: string
}

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function projectSearch(search: string, locale: Locale) {
  const terms = normalize(search.trim()).split(/\s+/).filter(Boolean)
  return (item: Initiative) => {
    if (!terms.length) return true
    const text = normalize([
      item.name, item.owner, item.phase, phaseText(item.phase, locale), item.description, ...item.tags,
    ].join(' '))
    return terms.every(term => text.includes(term))
  }
}

export function selectInitiatives(items: Initiative[], filters: Filters, locale: Locale, today = localToday()) {
  // Resolve prerequisites before filtering. A completed project might be outside the search results.
  const waiting = new Set(openDependencies(items).map(({ item }) => item.id))
  const signals = { late: 0, overBudget: 0, waiting: 0 }
  const counts = new Map<string, number>()
  const matches = projectSearch(filters.search, locale)
  const filtered = items.filter(item => {
    if (!matches(item)) return false
    const flags = {
      late: overdue(item, today),
      overBudget: item.budgetSpent > item.budgetPlanned,
      waiting: waiting.has(item.id),
    }
    // Each filter shows the count if selected, keeping the other filters in place.
    const byStatus = filters.status === 'all' || filters.status === item.status
    if (byStatus) {
      if (flags.late) signals.late++
      if (flags.overBudget) signals.overBudget++
      if (flags.waiting) signals.waiting++
    }
    if (filters.signal && !flags[filters.signal]) return false
    counts.set('all', (counts.get('all') ?? 0) + 1)
    counts.set(item.status, (counts.get(item.status) ?? 0) + 1)
    return byStatus
  })

  if (filters.sort === 'risk') filtered.sort((a, b) => b.riskScore - a.riskScore)
  if (filters.sort === 'date') filtered.sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'))
  if (filters.sort === 'budget') filtered.sort((a, b) => b.budgetPlanned - a.budgetPlanned)

  const cents = (field: 'budgetSpent' | 'budgetPlanned') =>
    filtered.reduce((sum, item) => sum + Math.round(item[field] * 100), 0) / 100
  const stats = {
    planned: cents('budgetPlanned'),
    spent: cents('budgetSpent'),
    health: filtered.length ? Math.round(filtered.reduce((sum, item) => sum + healthScore(item), 0) / filtered.length) : null,
    atRisk: filtered.filter(item => item.status === 'at-risk').length,
  }
  return { filtered, counts, signals, stats }
}

// Traverse the reverse graph once, even for portfolios with hundreds of candidates.
export function wouldCreateCycle(items: Initiative[], editedId?: string) {
  const blocked = new Set<string>()
  if (!editedId) return blocked
  const dependents = new Map<string, string[]>()
  for (const item of items) {
    for (const dep of item.dependencies) {
      if (!dependents.has(dep)) dependents.set(dep, [])
      dependents.get(dep)!.push(item.id)
    }
  }
  const pending = [editedId]
  while (pending.length) {
    const id = pending.pop()!
    if (blocked.has(id)) continue
    blocked.add(id)
    for (const dependent of dependents.get(id) ?? []) pending.push(dependent)
  }
  return blocked
}

// Keep translated demo text and unrelated fields out of the audit log and PATCH.
type Editable = Omit<Initiative, 'id' | 'version' | 'changePlan'>
export function projectChanges(initial: Initiative, draft: Editable): Partial<Editable> {
  return Object.fromEntries(Object.entries(draft).filter(([field, value]) => {
    const previous = initial[field as keyof Editable]
    if (Array.isArray(value) && Array.isArray(previous)) {
      return value.length !== previous.length || value.some((entry, i) => entry !== previous[i])
    }
    return value !== previous
  }))
}
