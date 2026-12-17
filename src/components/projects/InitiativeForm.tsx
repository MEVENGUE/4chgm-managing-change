'use client'

import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { useProjects } from '@/providers/ProjectsProvider'
import ProjectDialog from './ProjectDialog'
import { useProjectText } from './projectText'
import { validDependencies, PHASES, STATUS_META, type Initiative, type InitiativeStatus } from '@/types/projects'

const STATUSES = Object.keys(STATUS_META) as InitiativeStatus[]

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      {children}
    </label>
  )
}

const inputClass = 'ip-field'

export default function InitiativeForm({ initial, onClose, onSaved }: {
  initial?: Initiative
  onClose: () => void
  onSaved: () => void
}) {
  const { t, saveError, statusLabel, phaseLabel } = useProjectText()
  const { initiatives, addInitiative, updateInitiative, saving, mode } = useProjects()
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [form, setForm] = useState(() => ({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    owner: initial?.owner ?? '',
    status: initial?.status ?? 'planning' as InitiativeStatus,
    phase: initial?.phase ?? PHASES[0],
    progress: initial?.progress ?? 0,
    budgetPlanned: String(initial?.budgetPlanned ?? 0),
    budgetSpent: String(initial?.budgetSpent ?? 0),
    riskScore: initial?.riskScore ?? 0,
    impactScore: initial?.impactScore ?? 0,
    startDate: initial?.startDate ?? new Date().toLocaleDateString('sv-SE'),
    dueDate: initial?.dueDate ?? '',
    dependencies: initial?.dependencies ?? [] as string[],
    tags: initial?.tags.join(', ') ?? '',
  }))

  const set = (patch: Partial<typeof form>) => {
    setDirty(true)
    setDiscard(false)
    setError('')
    setForm((value) => ({ ...value, ...patch }))
  }
  const close = () => dirty ? setDiscard(true) : onClose()
  const title = initial ? t('Modifier l’initiative', 'Edit initiative') : t('Nouvelle initiative', 'New initiative')
  const candidates = initiatives.filter((item) => item.id !== initial?.id)
  const missing = form.dependencies.filter((id) => !candidates.some((item) => item.id === id))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (saving) return
    const tags = Array.from(new Set(form.tags.split(',').map((tag) => tag.trim()).filter(Boolean)))
    if (!form.name.trim()) return setError(t('Indiquez le nom de l’initiative.', 'Enter an initiative name.'))
    if (form.startDate && form.dueDate && form.startDate > form.dueDate) {
      return setError(t('La date de fin précède le début.', 'The due date is earlier than the start date.'))
    }
    if (tags.length > 40 || tags.some((tag) => tag.length > 64)) {
      return setError(t('Limite de 40 étiquettes de 64 caractères chacune.', 'Limit of 40 tags with 64 characters each.'))
    }
    if (form.dependencies.length > 200 || !validDependencies(initiatives, initial?.id ?? '', form.dependencies)) {
      return setError(t('Vérifiez les dépendances. Les cycles, les liens manquants et les listes de plus de 200 projets sont interdits.', 'Check for circular, missing or more than 200 dependencies.'))
    }
    const data = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      owner: form.owner.trim(),
      budgetPlanned: Number(form.budgetPlanned),
      budgetSpent: Number(form.budgetSpent),
      tags,
    }
    try {
      if (initial) await updateInitiative(initial.id, { ...data, version: initial.version })
      else await addInitiative(data)
      onSaved()
    } catch (reason) {
      setError(saveError(reason, mode === 'demo'))
    }
  }

  return (
    <ProjectDialog label={title} busy={saving} onClose={close}>
      <div className="ip-dialog-head">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <button type="button" disabled={saving} onClick={close} aria-label={t('Fermer', 'Close')} className="ip-close">
          <X className="h-4 w-4" />
        </button>
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={saving} className="ip-dialog-body min-w-0 space-y-4">
          <Field label={t('Nom de l’initiative', 'Initiative name')}>
            <input required maxLength={255} placeholder={t('Ex. Modernisation du portail RH', 'e.g. Employee portal redesign')} className={inputClass} value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Description">
            <textarea maxLength={10000} placeholder={t('Objectif, périmètre et résultats attendus', 'Goals, scope and expected results')} className={`${inputClass} h-20`} value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <div className="ip-form-grid">
            <Field label={t('Responsable', 'Owner')}>
              <input maxLength={128} className={inputClass} value={form.owner} onChange={(e) => set({ owner: e.target.value })} />
            </Field>
            <Field label="Phase">
              <select className={inputClass} value={form.phase} onChange={(e) => set({ phase: e.target.value })}>
                {Array.from(new Set([form.phase, ...PHASES])).map((p) => <option key={p} value={p}>{phaseLabel(p)}</option>)}
              </select>
            </Field>
            <Field label={t('Statut', 'Status')}>
              <select className={inputClass} value={form.status} onChange={(e) => set({ status: e.target.value as InitiativeStatus })}>
                {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
              </select>
            </Field>
            <Field label={t('Avancement', 'Progress') + ' · ' + form.progress + ' %'}>
              <input type="range" min={0} max={100} value={form.progress} onChange={(e) => set({ progress: Number(e.target.value) })} className="w-full accent-[var(--primary)]" />
            </Field>
            <Field label={t('Début', 'Start date')}>
              <input type="date" className={inputClass} value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} />
            </Field>
            <Field label={t('Échéance', 'Due date')}>
              <input type="date" min={form.startDate || undefined} className={inputClass} value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
            </Field>
          </div>
          <h3 className="ip-group-title">{t('Budget et indicateurs', 'Budget and metrics')}</h3>
          <div className="ip-form-grid">
            <Field label={t('Budget prévu (USD)', 'Planned budget (USD)')}>
              <input type="number" min={0} max={1e12} step="0.01" required className={inputClass} value={form.budgetPlanned} onChange={(e) => set({ budgetPlanned: e.target.value })} />
            </Field>
            <Field label={t('Dépenses (USD)', 'Spent budget (USD)')}>
              <input type="number" min={0} max={1e12} step="0.01" required className={inputClass} value={form.budgetSpent} onChange={(e) => set({ budgetSpent: e.target.value })} />
            </Field>
            <Field label={t('Risque', 'Risk') + ' · ' + form.riskScore}>
              <input type="range" min={0} max={100} value={form.riskScore} onChange={(e) => set({ riskScore: Number(e.target.value) })} className="w-full accent-[var(--danger)]" />
            </Field>
            <Field label={'Impact · ' + form.impactScore}>
              <input type="range" min={0} max={100} value={form.impactScore} onChange={(e) => set({ impactScore: Number(e.target.value) })} className="w-full accent-[var(--success)]" />
            </Field>
          </div>
          <h3 className="ip-group-title">{t('Classement et liens', 'Organization and links')}</h3>
          <Field label={t('Étiquettes séparées par une virgule', 'Comma-separated tags')}>
            <input className={inputClass} value={form.tags} onChange={(e) => set({ tags: e.target.value })} placeholder="cloud, ERP, RH" />
          </Field>
          {(candidates.length > 0 || missing.length > 0) && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-xs text-[var(--text-secondary)]">{t('Dépendances', 'Dependencies')}</legend>
              <div className="flex max-h-40 flex-wrap gap-2 overflow-auto">
                {candidates.map((item) => {
                  const active = form.dependencies.includes(item.id)
                  return (
                    <button
                      type="button"
                      key={item.id}
                      aria-pressed={active}
                      onClick={() => set({ dependencies: active ? form.dependencies.filter((d) => d !== item.id) : [...form.dependencies, item.id] })}
                      className="ip-btn ip-link-option"
                    >
                      {active && <Check size={14} aria-hidden />}<span>{item.name}</span>
                    </button>
                  )
                })}
                {missing.length > 0 && (
                  <button type="button" className="text-xs text-[var(--warning)]" onClick={() => set({ dependencies: form.dependencies.filter((d) => !missing.includes(d)) })}>
                    {t('Retirer les liens manquants', 'Remove missing dependencies')} ({missing.length})
                  </button>
                )}
              </div>
            </fieldset>
          )}
        </fieldset>
        <fieldset disabled={saving} className="ip-dialog-foot space-y-3">
          {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
          {discard ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p role="alert">{t('Abandonner les modifications ?', 'Discard changes?')}</p>
              <button autoFocus type="button" className="ip-btn" onClick={() => setDiscard(false)}>{t('Continuer', 'Keep editing')}</button>
              <button type="button" className="ip-btn ip-danger" onClick={onClose}>{t('Abandonner', 'Discard')}</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button type="button" onClick={close} className="ip-btn">{t('Annuler', 'Cancel')}</button>
              <button type="submit" className="ip-btn ip-primary">
                {saving ? t('Enregistrement…', 'Saving…') : initial ? t('Enregistrer', 'Save changes') : t('Créer l’initiative', 'Create initiative')}
              </button>
            </div>
          )}
        </fieldset>
      </form>
    </ProjectDialog>
  )
}
