import { decisions, dimensions, impacts, levers, signals, stances, type ChangePlan, type Pulse } from '@/types/change'
import type { Initiative } from '@/types/projects'

export function emptyPlan(): ChangePlan {
  return { sponsor: '', rationale: '', groups: [], actions: [], pulses: [], review: null }
}

type Row = Record<string, unknown>

function record(value: unknown, keys: string[]): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(value, key))
}

function rows(value: unknown, max: number, fields: string[], check: (row: Row) => boolean): value is (Row & { id: string })[] {
  if (!Array.isArray(value) || value.length > max) return false
  const ids = new Set<string>()
  const keys = ['id', ...fields]
  for (const row of value) {
    if (!record(row, keys) || typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(row.id) ||
      ids.has(row.id) || !check(row)) return false
    ids.add(row.id)
  }
  return true
}

function text(value: unknown, max: number, required = true): value is string {
  if (typeof value !== 'string') return false
  const content = required ? value.trim() : value
  return (!required || content.length > 0) && [...content].length <= max
}

function integer(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function oneOf(value: unknown, choices: readonly string[]) {
  return typeof value === 'string' && choices.includes(value)
}

function date(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const time = Date.parse(value)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

function groupKey(name: string) {
  return name.trim().normalize('NFC').toLowerCase()
}

export function isChangePlan(value: unknown): value is ChangePlan {
  if (!record(value, ['sponsor', 'rationale', 'groups', 'actions', 'pulses', 'review']) ||
    !text(value.sponsor, 100, false) || !text(value.rationale, 600, false)) return false

  const names = new Set<string>()
  if (!rows(value.groups, 40, ['name', 'size', 'stance', 'impact', 'signal', 'evidence', 'target'], group => {
    if (!text(group.name, 80)) return false
    const key = groupKey(group.name)
    if (names.has(key)) return false
    names.add(key)
    return integer(group.size, 1, 10_000_000) && integer(group.target, 1, 100) &&
      oneOf(group.stance, stances) && oneOf(group.impact, impacts) && oneOf(group.signal, signals) &&
      text(group.evidence, 400, false)
  })) return false

  const groupIds = new Set(value.groups.map(group => group.id))
  if (!rows(value.actions, 200, ['groupId', 'lever', 'title', 'owner', 'dueDate', 'done'], action =>
    typeof action.groupId === 'string' && groupIds.has(action.groupId) && oneOf(action.lever, levers) &&
    text(action.title, 160) && text(action.owner, 100) && date(action.dueDate) && typeof action.done === 'boolean'
  )) return false

  const today = new Date().toISOString().slice(0, 10)
  const days = new Set<string>()
  if (!rows(value.pulses, 400, ['groupId', 'date', 'population', 'respondents', 'active', ...dimensions], pulse => {
    if (typeof pulse.groupId !== 'string' || !groupIds.has(pulse.groupId) ||
      !date(pulse.date) || pulse.date > today) return false
    const key = pulse.groupId + ':' + pulse.date
    if (days.has(key)) return false
    days.add(key)
    const { population, respondents, active } = pulse
    return integer(population, 1, 10_000_000) && integer(respondents, 1, population) &&
      dimensions.every(field => integer(pulse[field], 0, respondents)) &&
      (active === null || integer(active, 0, population))
  })) return false

  const { review } = value
  return review === null || (
    record(review, ['decision', 'authority', 'date', 'reason', 'rollback']) &&
    oneOf(review.decision, decisions) && text(review.authority, 100) && date(review.date) &&
    text(review.reason, 500) && text(review.rollback, 500)
  )
}

export function history(plan: ChangePlan, groupId: string): Pulse[] {
  return plan.pulses.filter(p => p.groupId === groupId).sort((a, b) => b.date.localeCompare(a.date))
}

export function latest(plan: ChangePlan, groupId: string): Pulse | undefined {
  return history(plan, groupId)[0]
}

export function rate(n: number | null, total: number): number | null {
  if (n === null || !Number.isFinite(n) || !Number.isFinite(total) || total <= 0) return null
  return Math.max(0, Math.min(100, Math.round(100 * n / total)))
}

// Each 28-day count belongs to its own population snapshot, independent of survey responses.
export function adoption(plan: ChangePlan) {
  let active = 0
  let population = 0
  let measured = 0
  for (const group of plan.groups) {
    const pulse = latest(plan, group.id)
    if (pulse?.active == null) continue
    active += pulse.active
    population += pulse.population
    measured++
  }
  return { active, population, measured, percentage: rate(active, population) }
}

export type Overlap = { name: string; start: string; end: string; projects: Initiative[] }
type Event = { day: number; project: Initiative; entering: boolean }
const dayMs = 86_400_000
const isoDay = (day: number) => new Date(day).toISOString().slice(0, 10)

export function overlaps(initiatives: Initiative[]): Overlap[] {
  const groups = new Map<string, { name: string; events: Event[] }>()
  for (const project of initiatives) {
    const { startDate, dueDate, status, changePlan } = project
    if (!changePlan || status === 'completed' || status === 'on-hold' ||
      !date(startDate) || !date(dueDate) || startDate > dueDate) continue
    for (const { name } of changePlan.groups) {
      const key = groupKey(name)
      const group = groups.get(key) ?? { name: name.trim(), events: [] }
      group.events.push(
        { day: Date.parse(startDate), project, entering: true },
        { day: Date.parse(dueDate) + dayMs, project, entering: false },
      )
      groups.set(key, group)
    }
  }

  // Split at each change of membership so every listed project shares the entire interval.
  const result: Overlap[] = []
  for (const { name, events } of groups.values()) {
    events.sort((a, b) => a.day - b.day)
    const active = new Map<string, Initiative>()
    let start = events[0].day
    for (const { day, project, entering } of events) {
      if (day > start && active.size > 1) {
        result.push({ name, start: isoDay(start), end: isoDay(day - dayMs), projects: [...active.values()] })
      }
      if (entering) active.set(project.id, project)
      else active.delete(project.id)
      start = day
    }
  }
  return result.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name))
}
