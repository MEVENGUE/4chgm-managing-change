'use client'

import {
  ArrowUpRight, Blocks, CalendarDays, CloudUpload, Compass, FolderKanban, Layers, Link2, Rocket, Settings2, User,
} from 'lucide-react'
import { STATUS_META, healthScore, budgetUtilization, type Initiative } from '@/types/projects'
import { overdue } from '@/lib/portfolioDerived'
import { useProjectText } from './projectText'

const phases = new Map([
  ['Discovery', Compass], ['Foundation', Layers], ['Build', Blocks],
  ['Migration', CloudUpload], ['Optimization', Settings2], ['Scale', Rocket],
])

export function StatusBadge({ status }: Pick<Initiative, 'status'>) {
  const { statusLabel } = useProjectText()
  return (
    <span className="ip-badge" style={{ color: STATUS_META[status].color }}>
      {statusLabel(status)}
    </span>
  )
}

export default function InitiativeCard({ initiative, compact, onClick }: {
  initiative: Initiative
  compact: boolean
  onClick: () => void
}) {
  const { t, money, date, phaseLabel, budgetWarning } = useProjectText()
  const { name, owner, phase, progress, dueDate, status, budgetSpent, budgetPlanned, dependencies } = initiative
  const Icon = phases.get(phase) ?? FolderKanban
  const isLate = overdue(initiative)
  const overBudget = budgetSpent > budgetPlanned
  const health = healthScore(initiative)
  const ownerName = owner || t('Non attribuée')
  const initials = owner.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  const identity = (
    <span className="ip-identity">
      <span className="ip-phase-icon"><Icon size={18} aria-hidden /></span>
      <span className="min-w-0">
        <span title={name} className="ip-name">{name}</span>
        <span className="ip-phase">{phaseLabel(phase)}</span>
      </span>
    </span>
  )
  const assignee = (
    <span title={ownerName} className="ip-owner">
      <span aria-hidden>{initials || <User size={13} />}</span>
      <span className="truncate">{ownerName}</span>
    </span>
  )
  const deadline = (
    <span className="ip-deadline" data-late={isLate}>
      <CalendarDays size={14} aria-hidden />
      <span className="sr-only">{isLate ? t('En retard') : t('Échéance')}</span>
      {date(dueDate)}
    </span>
  )
  const progressBar = (
    <span className="ip-metric">
      <span className="ip-label">
        <span>{t('Avancement')}</span>
        <strong>{progress} %</strong>
      </span>
      <span aria-hidden className="ip-track"><span style={{ width: progress + '%' }} /></span>
    </span>
  )

  if (compact) return (
    <button className="ip-row" onClick={onClick} aria-haspopup="dialog">
      {identity}
      <StatusBadge status={status} />
      {assignee}
      {deadline}
      {progressBar}
      <ArrowUpRight size={16} aria-hidden />
    </button>
  )

  return (
    <button className="ip-card" onClick={onClick} aria-haspopup="dialog">
      <span className="ip-card-header">
        <span className="ip-phase-icon"><Icon size={18} aria-hidden /></span>
        <span className="ip-phase">{phaseLabel(phase)}</span>
        <StatusBadge status={status} />
      </span>
      <span className="ip-name" title={name}>{name}</span>
      {initiative.description && <span className="ip-description">{initiative.description}</span>}
      <span className="ip-meters">
        {progressBar}
        <span className="ip-metric">
          <span className="ip-label">
            <span>{t('Budget')}</span>
            <strong style={{ color: overBudget ? 'var(--danger)' : undefined }}>
              {money(budgetSpent, true)} / {money(budgetPlanned, true)}
            </strong>
          </span>
          <span aria-hidden className="ip-track">
            <span style={{
              width: (overBudget ? 100 : Math.min(100, budgetUtilization(initiative))) + '%',
              background: overBudget ? 'var(--danger)' : 'var(--success)',
            }} />
          </span>
          {overBudget && <span className="ip-overrun">{budgetWarning(budgetSpent, budgetPlanned)}</span>}
        </span>
      </span>
      <span className="ip-indicators">
        <span>{t('Risque')} <strong>{initiative.riskScore}</strong></span>
        <span>{t('Impact')} <strong>{initiative.impactScore}</strong></span>
        <span>{t('Santé')} <strong>{health}</strong></span>
        {dependencies.length > 0 && (
          <span title={t('Dépendances')} className="ml-auto flex items-center gap-1">
            <Link2 size={13} aria-hidden />
            <span className="sr-only">{t('Dépendances')}</span>
            {dependencies.length}
          </span>
        )}
      </span>
      <span className="ip-card-footer">{assignee}{deadline}</span>
    </button>
  )
}
