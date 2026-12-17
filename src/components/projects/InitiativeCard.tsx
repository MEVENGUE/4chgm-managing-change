'use client'

import { motion } from 'framer-motion'
import { useProjectText } from './projectText'
import { Link2, GitBranch, Calendar } from 'lucide-react'
import { STATUS_META, healthScore, budgetUtilization, type Initiative } from '@/types/projects'

export default function InitiativeCard({
  initiative,
  index,
  onClick,
}: {
  initiative: Initiative
  index: number
  onClick: () => void
}) {
  const status = STATUS_META[initiative.status]
  const health = healthScore(initiative)
  const util = budgetUtilization(initiative)
  const overBudget = initiative.budgetSpent > initiative.budgetPlanned
  const { t, money, date, statusLabel } = useProjectText()
  const late = initiative.dueDate && initiative.status !== 'completed' && initiative.dueDate < new Date().toLocaleDateString('sv-SE')

  return (
    <motion.button
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index, 6) * 0.035 }}
      onClick={onClick}
      className="glass-panel-strong hover-lift group flex min-w-0 flex-col rounded-3xl p-5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
    >
      <div className="flex w-full items-start justify-between gap-3">
        <div className="min-w-0">
          <p title={initiative.name} className="line-clamp-2 break-words text-base font-semibold leading-snug text-[var(--text-primary)]">{initiative.name}</p>
          <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">{initiative.phase} · {initiative.owner || t('Non attribuée', 'Unassigned')}</p>
        </div>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
          style={{ color: status.color, background: `color-mix(in srgb, ${status.color} 14%, transparent)` }}
        >
          {statusLabel(initiative.status)}
        </span>
      </div>

      <p className="mt-3 line-clamp-2 break-words text-xs leading-relaxed text-[var(--text-secondary)]">{initiative.description}</p>

      <div className="mt-auto w-full space-y-3 pt-4">
        <p className="flex items-center gap-1.5 text-xs" style={{ color: late ? 'var(--warning)' : 'var(--text-muted)' }}>
          <Calendar className="h-3.5 w-3.5" />
          {late ? t('En retard', 'Overdue') : t('Échéance', 'Due')} · {date(initiative.dueDate)}
        </p>
        <div>
          <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>{t('Avancement', 'Progress')}</span>
            <span className="font-semibold text-[var(--text-secondary)]">{initiative.progress}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-strong)]">
            <div className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)]" style={{ width: `${initiative.progress}%` }} />
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>Budget</span>
            <span className="font-semibold" style={{ color: overBudget ? 'var(--danger)' : 'var(--text-secondary)' }}>
              {money(initiative.budgetSpent, true)} / {money(initiative.budgetPlanned, true)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-strong)]">
            <div className="h-full rounded-full" style={{ width: `${overBudget ? 100 : Math.min(100, util)}%`, background: overBudget ? 'var(--danger)' : 'var(--success)' }} />
          </div>
        </div>
      </div>

      <div className="mt-4 flex w-full flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center gap-3 text-[10px]">
          <span className="flex items-center gap-1 text-[var(--text-muted)]">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: initiative.riskScore > 60 ? 'var(--danger)' : initiative.riskScore > 35 ? 'var(--warning)' : 'var(--success)' }} />
            {t('Risque', 'Risk')} {initiative.riskScore}
          </span>
          <span className="flex items-center gap-1 text-[var(--text-muted)]">
            <GitBranch className="h-3 w-3" /> Impact {initiative.impactScore}
          </span>
          {initiative.dependencies.length > 0 && (
            <span className="flex items-center gap-1 text-[var(--text-muted)]">
              <Link2 className="h-3 w-3" /> {initiative.dependencies.length}
            </span>
          )}
        </div>
        <span className="text-[10px] font-bold" style={{ color: health > 65 ? 'var(--success)' : health > 40 ? 'var(--warning)' : 'var(--danger)' }}>
          {t('Santé', 'Health')} {health}
        </span>
      </div>
    </motion.button>
  )
}
