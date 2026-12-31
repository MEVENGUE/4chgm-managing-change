'use client'

import Link from 'next/link'
import { useState } from 'react'
import { StatusBadge } from './InitiativeCard'
import ProjectDialog, { DialogSection } from './ProjectDialog'
import { useProjectText } from './projectText'
import { X, Trash2, Pencil, Link2, Calendar, User, ChevronRight } from 'lucide-react'
import { useProjects } from '@/providers/ProjectsProvider'
import { healthScore, budgetUtilization, type Initiative } from '@/types/projects'

function ScoreRing({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <svg aria-hidden className="h-16 w-16 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--border-subtle)" strokeWidth="9" />
          <circle cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(value / 100) * 264} 264`} />
        </svg>
        <span className="absolute text-sm font-bold text-[var(--text-primary)]">{value}</span>
      </div>
      <span className="mt-1 text-xs text-[var(--text-secondary)]">{label}</span>
    </div>
  )
}

export default function InitiativeDrawer({ initiative, onClose, onEdit, onDeleted, onSelect }: {
  initiative: Initiative
  onClose: () => void
  onEdit: () => void
  onSelect: (id: string) => void
  onDeleted: () => void
}) {
  const { getById, removeInitiative, canEdit, initiatives, saving, mode } = useProjects()
  const { t, money, date, phaseLabel, saveError, budgetWarning } = useProjectText()
  const [confirm, setConfirm] = useState<Initiative | null>(null)
  const [error, setError] = useState('')
  const overBudget = initiative.budgetSpent > initiative.budgetPlanned
  const used = budgetUtilization(initiative)
  const dependents = initiatives.filter((item) => item.dependencies.includes(initiative.id))

  async function remove() {
    if (!confirm || saving) return
    setError('')
    try {
      await removeInitiative(confirm.id, confirm.version)
      onDeleted()
    } catch (reason) {
      setError(saveError(reason, mode === 'demo'))
    }
  }

  return (
    <ProjectDialog drawer label={initiative.name} busy={saving} onClose={onClose}>
      <div className="ip-dialog-head chgm-scroll">
        <StatusBadge status={initiative.status} />
        <span className="ip-phase">{phaseLabel(initiative.phase)}</span>
        <button onClick={onClose} disabled={saving} aria-label={t('Fermer')} className="ip-close">
          <X className="h-4 w-4 text-[var(--text-muted)]" />
        </button>
      </div>

      <DialogSection label={initiative.name}>
        <h2 className="break-words text-xl font-semibold text-[var(--text-primary)]">{initiative.name}</h2>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-secondary)]">{initiative.description || t('Aucune description.')}</p>
        <Link className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--wc-accent)] hover:underline" href={'/dashboard/transformation?project=' + encodeURIComponent(initiative.id)}>
          {t('Ouvrir le plan de changement')} <ChevronRight size={16} />
        </Link>

        <div className="mt-4 flex flex-wrap gap-3 break-words text-xs text-[var(--text-secondary)]">
          <span className="flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]"><User className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" /> {initiative.owner || t('Non attribuée')}</span>
          <span className="flex min-w-0 items-center gap-1.5 [overflow-wrap:anywhere]"><Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" /> {date(initiative.startDate)} → {date(initiative.dueDate)}</span>
        </div>

        <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,4rem),1fr))] gap-2 rounded-xl border border-[var(--border-subtle)] p-4">
          <ScoreRing value={healthScore(initiative)} label={t('Santé')} color="var(--primary)" />
          <ScoreRing value={initiative.riskScore} label={t('Risque')} color="var(--danger)" />
          <ScoreRing value={initiative.impactScore} label={t('Impact')} color="var(--success)" />
        </div>

        <div className="mt-4 space-y-3 rounded-xl border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">{t('Avancement')}</span>
            <span className="font-semibold text-[var(--text-primary)]">{initiative.progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
            <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${initiative.progress}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-[var(--text-muted)]">{t('Budget')}</span>
            <span className="font-semibold" style={{ color: overBudget ? 'var(--danger)' : undefined }}>
                {money(initiative.budgetSpent)} / {money(initiative.budgetPlanned)}
                {initiative.budgetPlanned > 0 && ' (' + used + '%)'}
              </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
            <div className="h-full rounded-full" style={{ width: `${overBudget ? 100 : Math.min(100, used)}%`, background: overBudget ? 'var(--danger)' : 'var(--success)' }} />
          </div>
          {overBudget && <p className="ip-overrun">{budgetWarning(initiative.budgetSpent, initiative.budgetPlanned)}</p>}
        </div>

        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] p-4">
          <p className="mb-3 text-sm font-semibold">{t('Dépendances')}</p>
          {initiative.dependencies.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">{t('Aucune dépendance.')}</p>
          ) : (
            <div className="space-y-2">
              {initiative.dependencies.map((depId) => {
                const dep = getById(depId)
                return (
                  <button key={depId} disabled={!dep} className="ip-dependency" onClick={() => onSelect(depId)}>
                    <Link2 aria-hidden className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                    <span>{dep?.name ?? t('Projet indisponible')}</span>
                    {dep && <span className="ml-auto"><StatusBadge status={dep.status} /></span>}
                    {dep && <ChevronRight className="shrink-0" size={14} aria-hidden />}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {initiative.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {initiative.tags.map((tag) => (
              <span key={tag} className="pill max-w-full break-words">{tag}</span>
            ))}
          </div>
        )}

      </DialogSection>
      {canEdit && (
        <DialogSection footer label={t('Actions')}>
          {confirm ? (
            <div className="space-y-3">
              <p role="alert" className="break-words text-sm font-medium">
                {t('Supprimer définitivement « {name} » ?', { name: confirm.name })}
              </p>
              {dependents.length > 0 && (
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {t('Les liens de dépendance seront retirés des initiatives suivantes.')}
                  {' '}{dependents.map((i) => i.name).join(', ')}
                </p>
              )}
              {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <button autoFocus disabled={saving} className="ip-btn" onClick={() => { setConfirm(null); setError('') }}>
                  {t('Annuler')}
                </button>
                <button disabled={saving} className="ip-btn ip-delete" onClick={remove}>
                  {saving ? t('Suppression…') : t('Confirmer la suppression')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <button onClick={onEdit} className="ip-btn ip-primary">
                <Pencil className="h-4 w-4" /> {t('Modifier')}
              </button>
              <button onClick={() => setConfirm(initiative)} className="ip-btn ip-danger">
                <Trash2 className="h-4 w-4" /> {t('Supprimer')}
              </button>
            </div>
          )}
        </DialogSection>
      )}
    </ProjectDialog>
  )
}
