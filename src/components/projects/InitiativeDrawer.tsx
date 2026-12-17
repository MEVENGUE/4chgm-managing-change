'use client'

import { useState } from 'react'
import ProjectDialog from './ProjectDialog'
import { useProjectText } from './projectText'
import { X, Trash2, Pencil, Link2, Calendar, User } from 'lucide-react'
import { useProjects } from '@/providers/ProjectsProvider'
import { STATUS_META, healthScore, budgetUtilization, type Initiative } from '@/types/projects'

function ScoreRing({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--border-subtle)" strokeWidth="9" />
          <circle cx="50" cy="50" r="42" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(value / 100) * 264} 264`} />
        </svg>
        <span className="absolute text-sm font-bold text-[var(--text-primary)]">{value}</span>
      </div>
      <span className="mt-1 text-[10px] text-[var(--text-muted)]">{label}</span>
    </div>
  )
}

export default function InitiativeDrawer({ initiative, onClose, onEdit, onDeleted }: {
  initiative: Initiative
  onClose: () => void
  onEdit: () => void
  onDeleted: () => void
}) {
  const { getById, removeInitiative, canEdit, initiatives, saving, mode } = useProjects()
  const { t, money, date, statusLabel, saveError } = useProjectText()
  const [confirm, setConfirm] = useState<Initiative | null>(null)
  const [error, setError] = useState('')
  const status = STATUS_META[initiative.status]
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
      <div className="flex items-start justify-between">
        <span className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: status.color, background: `color-mix(in srgb, ${status.color} 14%, transparent)` }}>
          {statusLabel(initiative.status)}
        </span>
        <button onClick={onClose} disabled={saving} aria-label={t('Fermer', 'Close')} className="rounded-full p-1.5 transition hover:bg-[var(--bg-surface-hover)]">
          <X className="h-4 w-4 text-[var(--text-muted)]" />
        </button>
      </div>

      <h2 className="mt-3 break-words text-xl font-bold text-[var(--text-primary)]">{initiative.name}</h2>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-muted)]">{initiative.description || t('Aucune description.', 'No description.')}</p>

      <div className="mt-4 flex flex-wrap gap-3 break-words text-xs text-[var(--text-secondary)]">
        <span className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-[var(--text-muted)]" /> {initiative.owner || t('Non attribuée', 'Unassigned')}</span>
        <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" /> {date(initiative.startDate)} → {date(initiative.dueDate)}</span>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-2 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <ScoreRing value={healthScore(initiative)} label={t('Santé', 'Health')} color="var(--primary)" />
        <ScoreRing value={initiative.riskScore} label={t('Risque', 'Risk')} color="var(--danger)" />
        <ScoreRing value={initiative.impactScore} label="Impact" color="var(--success)" />
      </div>

      <div className="mt-4 space-y-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--text-muted)]">{t('Avancement', 'Progress')}</span>
          <span className="font-semibold text-[var(--text-primary)]">{initiative.progress}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-strong)]">
          <div className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)]" style={{ width: `${initiative.progress}%` }} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <span className="text-[var(--text-muted)]">Budget</span>
          <span className="font-semibold" style={{ color: overBudget ? 'var(--danger)' : undefined }}>
              {money(initiative.budgetSpent)} / {money(initiative.budgetPlanned)}
              {initiative.budgetPlanned > 0 && ' (' + used + '%)'}
            </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-strong)]">
          <div className="h-full rounded-full" style={{ width: `${overBudget ? 100 : Math.min(100, used)}%`, background: overBudget ? 'var(--danger)' : 'var(--success)' }} />
        </div>
      </div>

      <div className="mt-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <p className="section-title mb-3">{t('Dépendances', 'Dependencies')}</p>
        {initiative.dependencies.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">{t('Aucune dépendance.', 'No dependencies.')}</p>
        ) : (
          <div className="space-y-2">
            {initiative.dependencies.map((depId) => {
              const dep = getById(depId)
              return (
                <div key={depId} className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-strong)] px-3 py-2">
                  <Link2 className="h-3.5 w-3.5 text-[var(--primary)]" />
                  <span className="text-xs text-[var(--text-secondary)]">{dep?.name ?? t('Projet indisponible', 'Project unavailable')}</span>
                  {dep && <span className="ml-auto text-[10px]" style={{ color: STATUS_META[dep.status].color }}>{statusLabel(dep.status)}</span>}
                </div>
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

      {canEdit && (
        <div className="mt-6 border-t border-[var(--border-medium)] pt-5">
          {confirm ? (
            <div className="space-y-3">
              <p role="alert" className="break-words text-sm font-medium">
                {t('Supprimer définitivement', 'Permanently delete')} « {confirm.name} » ?
              </p>
              {dependents.length > 0 && (
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {t('Les liens de dépendance seront retirés des initiatives suivantes.', 'Dependency links will be removed from the following initiatives.')}
                  {' '}{dependents.map((i) => i.name).join(', ')}
                </p>
              )}
              {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <button disabled={saving} className="rounded-full px-3 py-2" onClick={() => { setConfirm(null); setError('') }}>
                  {t('Annuler', 'Cancel')}
                </button>
                <button disabled={saving} className="rounded-full bg-red-700 px-4 py-2 font-semibold text-white" onClick={remove}>
                  {saving ? t('Suppression…', 'Deleting…') : t('Confirmer la suppression', 'Confirm deletion')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-between gap-2 text-sm">
              <button onClick={onEdit} className="flex items-center gap-2 rounded-full bg-[var(--brand-indigo)] px-4 py-2.5 font-semibold text-white">
                <Pencil className="h-4 w-4" /> {t('Modifier', 'Edit')}
              </button>
              <button onClick={() => setConfirm(initiative)} className="flex items-center gap-2 px-3 py-2 text-[var(--danger)]">
                <Trash2 className="h-4 w-4" /> {t('Supprimer', 'Delete')}
              </button>
            </div>
          )}
        </div>
      )}
    </ProjectDialog>
  )
}
