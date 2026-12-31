'use client'

import { useMemo, useState } from 'react'
import { Check, X } from 'lucide-react'
import { useProjects } from '@/providers/ProjectsProvider'
import ProjectDialog, { DialogSection } from './ProjectDialog'
import { useProjectText } from './projectText'
import { projectChanges, projectSearch, wouldCreateCycle } from './initiativeSelection'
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
  const { t, locale, saveError, statusLabel, phaseLabel, budgetWarning } = useProjectText()
  const { initiatives, addInitiative, updateInitiative, saving, mode } = useProjects()
  const [error, setError] = useState('')
  const [dirty, setDirty] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [query, setQuery] = useState('')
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
  const title = initial ? t('Modifier l’initiative') : t('Nouvelle initiative')
  const blocked = useMemo(() => wouldCreateCycle(initiatives, initial?.id), [initiatives, initial?.id])
  const candidates = useMemo(() => initiatives.filter(item => item.id !== initial?.id), [initiatives, initial?.id])
  const showSearch = candidates.length > 8
  const options = useMemo(() => showSearch ? candidates.filter(projectSearch(query, locale)) : candidates, [showSearch, candidates, query, locale])
  const missing = form.dependencies.filter(id => !candidates.some(item => item.id === id))
  const warning = form.budgetPlanned && form.budgetSpent && Number(form.budgetPlanned) >= 0
    ? budgetWarning(Number(form.budgetSpent), Number(form.budgetPlanned)) : null

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (saving || discard) return
    const tags = initial && form.tags === initial.tags.join(', ')
      ? initial.tags
      : Array.from(new Set(form.tags.split(',').map((tag) => tag.trim()).filter(Boolean)))
    if (!form.name.trim()) return setError(t('Indiquez le nom de l’initiative.'))
    if (form.startDate && form.dueDate && form.startDate > form.dueDate) {
      return setError(t('La date de fin précède le début.'))
    }
    if (tags.length > 40 || tags.some((tag) => tag.length > 64)) {
      return setError(t('Limite de 40 étiquettes de 64 caractères chacune.'))
    }
    if (form.dependencies.length > 200 || !validDependencies(initiatives, initial?.id ?? '', form.dependencies)) {
      return setError(t('Vérifiez les dépendances. Les cycles, les liens manquants et les listes de plus de 200 projets sont interdits.'))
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
      if (initial) {
        const changes = projectChanges(initial, data)
        if (!Object.keys(changes).length) return onClose()
        await updateInitiative(initial.id, { ...changes, version: initial.version })
      } else await addInitiative(data)
      onSaved()
    } catch (reason) {
      setError(saveError(reason, mode === 'demo'))
    }
  }

  return (
    <ProjectDialog label={title} busy={saving} onClose={close}>
      <div className="ip-dialog-head chgm-scroll">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <button type="button" disabled={saving} onClick={close} aria-label={t('Fermer')} className="ip-close">
          <X className="h-4 w-4" />
        </button>
      </div>
      <form onSubmit={submit}>
        <DialogSection label={title} busy={saving}>
          <Field label={t('Nom de l’initiative')}>
            <input required maxLength={255} placeholder={t('Ex. Modernisation du portail RH')} className={inputClass} value={form.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label={t('Description')}>
            <textarea maxLength={10000} placeholder={t('Objectif, périmètre et résultats attendus')} className={`${inputClass} h-20 chgm-scroll`} value={form.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <div className="ip-form-grid">
            <Field label={t('Responsable')}>
              <input maxLength={128} className={inputClass} value={form.owner} onChange={(e) => set({ owner: e.target.value })}
                placeholder={!initial && mode === 'api' ? t('Vous, si ce champ reste vide') : undefined} />
            </Field>
            <Field label={t('Phase')}>
              <select className={inputClass} value={form.phase} onChange={(e) => set({ phase: e.target.value })}>
                {Array.from(new Set([form.phase, ...PHASES])).map((p) => <option key={p} value={p}>{phaseLabel(p)}</option>)}
              </select>
            </Field>
            <Field label={t('Statut')}>
              <select className={inputClass} value={form.status} onChange={(e) => set({ status: e.target.value as InitiativeStatus })}>
                {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
              </select>
            </Field>
            <Field label={t('Avancement') + ' · ' + form.progress + ' %'}>
              <input type="range" min={0} max={100} value={form.progress} onChange={(e) => set({ progress: Number(e.target.value) })} className="w-full accent-[var(--primary)]" />
            </Field>
            <Field label={t('Début')}>
              <input type="date" max="9999-12-31" className={inputClass} value={form.startDate} onChange={(e) => set({ startDate: e.target.value })} />
            </Field>
            <Field label={t('Échéance')}>
              <input type="date" min={form.startDate || undefined} max="9999-12-31" className={inputClass} value={form.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
            </Field>
          </div>
          <h3 className="ip-group-title">{t('Budget et indicateurs')}</h3>
          <div className="ip-form-grid">
            <Field label={t('Budget prévu (USD)')}>
              <input type="number" min={0} max={1e12} step="0.01" required className={inputClass} value={form.budgetPlanned} onChange={(e) => set({ budgetPlanned: e.target.value })} />
            </Field>
            <Field label={t('Dépenses (USD)')}>
              <input type="number" min={0} max={1e12} step="0.01" required className={inputClass} value={form.budgetSpent} onChange={(e) => set({ budgetSpent: e.target.value })} />
            </Field>
            {warning && <p role="status" className="ip-overrun col-span-full">{warning}</p>}
            <Field label={t('Risque') + ' · ' + form.riskScore}>
              <input type="range" min={0} max={100} value={form.riskScore} onChange={(e) => set({ riskScore: Number(e.target.value) })} className="w-full accent-[var(--danger)]" />
            </Field>
            <Field label={t('Impact') + ' · ' + form.impactScore}>
              <input type="range" min={0} max={100} value={form.impactScore} onChange={(e) => set({ impactScore: Number(e.target.value) })} className="w-full accent-[var(--success)]" />
            </Field>
          </div>
          <h3 className="ip-group-title">{t('Classement et liens')}</h3>
          <Field label={t('Étiquettes séparées par une virgule')}>
            <input className={inputClass} value={form.tags} onChange={(e) => set({ tags: e.target.value })} placeholder={t('cloud, ERP, RH')} />
          </Field>
          {(candidates.length > 0 || missing.length > 0) && (
            <fieldset className="min-w-0">
              <legend className="mb-2 text-xs text-[var(--text-secondary)]">{t('Dépendances')} · {form.dependencies.length} / 200</legend>
              {showSearch && (
                <input type="search" aria-label={t('Rechercher une initiative')} className="ip-field mb-2"
                  placeholder={t('Projet, responsable, étiquette…')} value={query} onChange={event => setQuery(event.target.value)}
                  onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }} />
              )}
              <div className="chgm-scroll flex max-h-40 flex-wrap gap-2 overflow-auto p-1">
                {showSearch && !options.length && <span role="status" className="text-sm">{t('Aucune initiative trouvée')}</span>}
                {options.map((item) => {
                  const active = form.dependencies.includes(item.id)
                  const cycle = !active && blocked.has(item.id)
                  return (
                    <button
                      type="button"
                      key={item.id}
                      disabled={cycle || (!active && form.dependencies.length >= 200)}
                      aria-pressed={active}
                      onClick={() => set({ dependencies: active ? form.dependencies.filter((d) => d !== item.id) : [...form.dependencies, item.id] })}
                      className="ip-btn ip-link-option"
                    >
                      {active && <Check size={14} aria-hidden />}
                      <span>{item.name}{cycle && <small className="block">{t('Créerait une dépendance circulaire')}</small>}</span>
                    </button>
                  )
                })}
                {missing.length > 0 && (
                  <button type="button" className="text-xs text-[var(--warning)]" onClick={() => set({ dependencies: form.dependencies.filter((d) => !missing.includes(d)) })}>
                    {t('Retirer les liens manquants')} ({missing.length})
                  </button>
                )}
              </div>
            </fieldset>
          )}
        </DialogSection>
        <DialogSection footer label={t('Actions')} busy={saving}>
          {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
          {discard ? (
            <div key="discard" className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <p role="alert">{t('Abandonner les modifications ?')}</p>
              <button autoFocus type="button" className="ip-btn" onClick={() => setDiscard(false)}>{t('Continuer')}</button>
              <button type="button" className="ip-btn ip-danger" onClick={onClose}>{t('Abandonner')}</button>
            </div>
          ) : (
            <div key="edit" className="flex flex-wrap items-center justify-end gap-2">
              <button type="button" onClick={close} className="ip-btn">{t('Annuler')}</button>
              <button type="submit" className="ip-btn ip-primary">
                {saving ? t('Enregistrement…') : initial ? t('Enregistrer') : t('Créer l’initiative')}
              </button>
            </div>
          )}
        </DialogSection>
      </form>
    </ProjectDialog>
  )
}
