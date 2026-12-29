'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import ProjectDialog, { DialogSection } from '@/components/projects/ProjectDialog'
import { useTranslation } from '@/i18n/I18nProvider'
import { isChangePlan } from '@/lib/changeData'
import {
  decisions, dimensions, impacts, levers, signals, stances,
  type Action, type ChangePlan, type Group, type Lever, type Pulse, type Review,
} from '@/types/change'

export type Edit = {
  kind: 'context' | 'group' | 'action' | 'pulse' | 'review'
  id?: string
  groupId?: string
  lever?: Lever
  remove?: boolean
}

type Props = {
  plan: ChangePlan
  edit: Edit
  saving: boolean
  error: string | null
  onClose: () => void
  onSave: (next: ChangePlan) => Promise<void>
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      {children}
    </label>
  )
}

function upsert<T extends { id: string }>(rows: T[], value: T): T[] {
  return rows.some(row => row.id === value.id)
    ? rows.map(row => row.id === value.id ? value : row)
    : [...rows, value]
}

const hint = 'text-xs leading-relaxed text-[var(--text-secondary)]'
const count = { type: 'number', inputMode: 'numeric', min: 1, step: 1, max: 10_000_000, required: true, className: 'ip-field' } as const
const day = { type: 'date', min: '0001-01-01', max: '9999-12-31', required: true, className: 'ip-field' } as const

export default function PlanEditor({ plan, edit, saving, error, onClose, onSave }: Props) {
  const { copy } = useTranslation()
  const { kind, id, remove } = edit
  const { groups, actions, pulses, review } = plan
  const group = kind === 'group' ? groups.find(g => g.id === id) : undefined
  const action = kind === 'action' ? actions.find(a => a.id === id) : undefined
  const pulse = kind === 'pulse' ? pulses.find(p => p.id === id) : undefined
  const today = new Date().toISOString().slice(0, 10)
  const [dirty, setDirty] = useState(false)
  const [discard, setDiscard] = useState(false)
  const close = () => dirty ? setDiscard(true) : onClose()
  const [issue, setIssue] = useState('')
  const [groupId, setGroupId] = useState(pulse?.groupId ?? action?.groupId ?? edit.groupId ?? groups[0]?.id ?? '')
  const selected = groups.find(g => g.id === groupId)
  // A past survey keeps its own denominator, even after the group has been resized.
  const [population, setPopulation] = useState(String(pulse?.population ?? selected?.size ?? ''))
  const [respondents, setRespondents] = useState(String(pulse?.respondents ?? ''))

  const title = {
    context: copy('Modifier le contexte'),
    group: remove ? copy('Supprimer le groupe') : group ? copy('Modifier le groupe') : copy('Ajouter un groupe'),
    action: remove ? copy('Supprimer l’action') : action ? copy('Modifier l’action') : copy('Ajouter une action'),
    pulse: remove ? copy('Supprimer la mesure') : pulse ? copy('Modifier la mesure') : copy('Ajouter une mesure'),
    review: remove ? copy('Supprimer la décision') : review ? copy('Modifier la décision') : copy('Enregistrer une décision'),
  }[kind]
  const choiceLabels = {
    champion: copy('Relais'), neutral: copy('Neutre'), resistant: copy('En opposition'),
    low: copy('Faible'), medium: copy('Modéré'), high: copy('Élevé'),
    none: copy('Aucun signal'), discourse: copy('Discours'), routines: copy('Routines'),
    actions: copy('Actions'), symbols: copy('Symboles'),
    communication: copy('Communication'), training: copy('Formation'), support: copy('Accompagnement'),
    go: copy('Feu vert'), conditional: copy('Sous conditions'), hold: copy('Report'),
  }
  const icap = {
    informed: copy('Information'), understand: copy('Compréhension'),
    support: copy('Adhésion'), participate: copy('Participation'),
  }
  const decisionSubject = review && [choiceLabels[review.decision], review.authority, review.date].join(' · ')
  const subject = group?.name ?? action?.title ?? (pulse ? [selected?.name, pulse.date].join(' · ') : decisionSubject)

  function unavailable() {
    if (kind === 'review') return remove && !review ? copy('Ressource introuvable.') : ''
    if (kind === 'context') return remove ? copy('Ressource introuvable.') : ''
    if ((remove || id) && !(group || action || pulse)) return copy('Ressource introuvable.')
    if (remove) {
      if (group && (actions.some(a => a.groupId === id) || pulses.some(p => p.groupId === id))) {
        return copy('Ce groupe contient des actions ou des mesures. Réaffectez-les ou supprimez-les avant de supprimer le groupe.')
      }
      return ''
    }
    if (kind !== 'group' && groups.length === 0) return copy('Ajoutez d’abord un groupe.')
    if (!id && kind === 'group' && groups.length >= 40) return copy('La limite de 40 groupes est atteinte.')
    if (!id && kind === 'action' && actions.length >= 200) return copy('La limite de 200 actions est atteinte.')
    if (!id && kind === 'pulse' && pulses.length >= 400) return copy('La limite de 400 mesures est atteinte.')
    return ''
  }
  const blocked = unavailable()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || blocked || discard) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const text = (name: string) => String(fields.get(name) ?? '').trim()
    const number = (name: string) => Number(text(name))
    function invalid(name: string, message: string) {
      setIssue(message)
      const field = form.elements.namedItem(name)
      if (field instanceof HTMLElement) field.focus()
    }
    const next = { ...plan }
    if (remove) {
      if (kind === 'group') next.groups = groups.filter(g => g.id !== id)
      if (kind === 'action') next.actions = actions.filter(a => a.id !== id)
      if (kind === 'pulse') next.pulses = pulses.filter(p => p.id !== id)
      if (kind === 'review') next.review = null
    } else {
      for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[required], textarea[required]')) {
        if (!field.value.trim()) return invalid(field.name, copy('Renseignez les champs obligatoires.'))
      }
      if ((kind === 'action' || kind === 'pulse') && !selected) {
        return invalid('groupId', copy('Ressource introuvable.'))
      }
      switch (kind) {
        case 'context':
          next.sponsor = text('sponsor')
          next.rationale = text('rationale')
          break
        case 'group': {
          const name = text('name')
          const key = name.normalize('NFC').toLowerCase()
          if (groups.some(g => g.id !== id && g.name.trim().normalize('NFC').toLowerCase() === key)) {
            return invalid('name', copy('Un groupe porte déjà ce nom.'))
          }
          next.groups = upsert<Group>(groups, {
            id: id ?? crypto.randomUUID(), name, size: number('size'), target: number('target'),
            stance: text('stance') as Group['stance'], impact: text('impact') as Group['impact'],
            signal: text('signal') as Group['signal'], evidence: text('evidence'),
          })
          break
        }
        case 'action':
          next.actions = upsert<Action>(actions, {
            id: id ?? crypto.randomUUID(), groupId, lever: text('lever') as Lever, title: text('title'),
            owner: text('owner'), dueDate: text('dueDate'), done: fields.has('done'),
          })
          break
        case 'pulse': {
          const date = text('date')
          if (pulses.some(p => p.id !== id && p.groupId === groupId && p.date === date)) {
            return invalid('date', copy('Une mesure existe déjà pour ce groupe à cette date.'))
          }
          next.pulses = upsert<Pulse>(pulses, {
            id: id ?? crypto.randomUUID(), groupId, date, population: number('population'),
            respondents: number('respondents'), informed: number('informed'), understand: number('understand'),
            support: number('support'), participate: number('participate'),
            active: text('active') === '' ? null : number('active'),
          })
          break
        }
        case 'review':
          next.review = {
            decision: text('decision') as Review['decision'], authority: text('authority'),
            date: text('date'), reason: text('reason'), rollback: text('rollback'),
          }
          break
      }
    }
    if (!isChangePlan(next)) return setIssue(copy('Vérifiez les données saisies.'))
    setIssue('')
    await onSave(next)
  }

  function options(values: readonly (keyof typeof choiceLabels)[]) {
    return values.map(value => <option key={value} value={value}>{choiceLabels[value]}</option>)
  }

  return (
    <div className="[--ip-line:1px_solid_var(--border-subtle)] [--ip-tint:var(--info-muted)]">
      <ProjectDialog label={title} busy={saving} onClose={close}>
        <div className="ip-dialog-head chgm-scroll">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <button type="button" className="ip-close" disabled={saving} onClick={close} aria-label={copy('Fermer')}>
            <X size={18} aria-hidden />
          </button>
        </div>
        <form onSubmit={submit} onChange={() => { setIssue(''); setDirty(true); setDiscard(false) }} onInvalid={() => setIssue(copy('Vérifiez les données saisies.'))}>
          <DialogSection label={title} busy={saving}>
            {blocked ? <p role="alert" className="text-sm">{blocked}</p> : remove ? (
              <p className="break-words text-sm">{copy('Supprimer définitivement « {name} » ?', { name: subject ?? '' })}</p>
            ) : (
              <>
                {kind === 'context' && (
                  <>
                    <Field label={copy('Sponsor')}>
                      <input name="sponsor" className="ip-field" maxLength={100} defaultValue={plan.sponsor} />
                    </Field>
                    <Field label={copy('Raison du changement')}>
                      <textarea name="rationale" className="ip-field chgm-scroll" rows={5} maxLength={600} defaultValue={plan.rationale} />
                    </Field>
                  </>
                )}
                {kind === 'group' && (
                  <>
                    <Field label={copy('Nom du groupe')}>
                      <input name="name" className="ip-field" required maxLength={80} defaultValue={group?.name} />
                    </Field>
                    <div className="ip-form-grid">
                      <Field label={copy('Effectif')}>
                        <input {...count} name="size" defaultValue={group?.size} />
                      </Field>
                      <Field label={copy('Objectif d’adoption (%)')}>
                        <input {...count} name="target" max={100} defaultValue={group?.target ?? 80} />
                      </Field>
                      <Field label={copy('Position')}>
                        <select name="stance" className="ip-field" defaultValue={group?.stance ?? 'neutral'}>{options(stances)}</select>
                      </Field>
                      <Field label={copy('Impact')}>
                        <select name="impact" className="ip-field" defaultValue={group?.impact ?? 'medium'}>{options(impacts)}</select>
                      </Field>
                    </div>
                    <Field label={copy('Signal DRAS')}>
                      <select name="signal" className="ip-field" defaultValue={group?.signal ?? 'none'}>{options(signals)}</select>
                    </Field>
                    <Field label={copy('Observation (facultatif)')}>
                      <textarea name="evidence" className="ip-field chgm-scroll" rows={3} maxLength={400} defaultValue={group?.evidence} aria-describedby="dras-hint" />
                    </Field>
                    <p className={hint} id="dras-hint">{copy('Quel discours, quelle routine, quelle action ou quel symbole avez-vous observé dans ce groupe ?')}</p>
                  </>
                )}
                {(kind === 'action' || kind === 'pulse') && (
                  <Field label={copy('Groupe')}>
                    <select className="ip-field" name="groupId" required value={groupId} onChange={event => {
                      const value = event.target.value
                      setGroupId(value)
                      const size = value === pulse?.groupId ? pulse.population : groups.find(g => g.id === value)?.size
                      setPopulation(String(size ?? ''))
                    }}>
                      {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                    </select>
                  </Field>
                )}
                {kind === 'action' && (
                  <>
                    <Field label={copy('Levier')}>
                      <select name="lever" className="ip-field" defaultValue={action?.lever ?? edit.lever ?? 'communication'}>{options(levers)}</select>
                    </Field>
                    <Field label={copy('Titre')}>
                      <input name="title" className="ip-field" required maxLength={160} defaultValue={action?.title} />
                    </Field>
                    <details className={hint}>
                      <summary className="cursor-pointer font-medium text-[var(--secondary)]">{copy('En cas de désaccord (DESC)')}</summary>
                      <p className="mt-1">{copy('Décrivez les faits, exprimez votre ressenti, suggérez une solution et précisez ses conséquences.')}</p>
                    </details>
                    <div className="ip-form-grid">
                      <Field label={copy('Responsable')}>
                        <input className="ip-field" name="owner" required maxLength={100} defaultValue={action?.owner} />
                      </Field>
                      <Field label={copy('Échéance')}>
                        <input {...day} name="dueDate" defaultValue={action?.dueDate} />
                      </Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" className="h-4 w-4 accent-[var(--secondary)]" name="done" defaultChecked={action?.done} />
                      {copy('Terminée')}
                    </label>
                  </>
                )}
                {kind === 'pulse' && (
                  <>
                    <div className="ip-form-grid">
                      <Field label={copy('Date de mesure')}>
                        <input {...day} name="date" max={today} defaultValue={pulse?.date ?? today} />
                      </Field>
                      <Field label={copy('Effectif à la date de mesure')}>
                        <input {...count} name="population" value={population} onChange={e => setPopulation(e.target.value)} />
                      </Field>
                    </div>
                    <h3 className="ip-group-title">{copy('Réponses positives par dimension ICAP')}</h3>
                    <Field label={copy('Répondants')}>
                      <input {...count} name="respondents" max={Number(population) || count.max} value={respondents} onChange={e => setRespondents(e.target.value)} />
                    </Field>
                    <div className="ip-form-grid">
                      {dimensions.map(key => (
                        <Field key={key} label={icap[key]}>
                          <input {...count} name={key} min={0} max={Number(respondents) || count.max} defaultValue={pulse?.[key]} />
                        </Field>
                      ))}
                    </div>
                    <div className="ip-group-title space-y-2">
                      <Field label={copy('Utilisateurs actifs sur 28 jours (facultatif)')}>
                        <input {...count} name="active" required={false} min={0} max={Number(population) || count.max} defaultValue={pulse?.active ?? ''} aria-describedby="active-hint" />
                      </Field>
                      <p className={hint + ' font-normal'} id="active-hint">{copy('Comptez les utilisateurs distincts dans tout le groupe. Laissez vide si la donnée manque.')}</p>
                    </div>
                  </>
                )}
                {kind === 'review' && (
                  <>
                    <p className={hint}>{copy('Cette fiche ITIL consigne une décision déjà prise. Elle ne délivre aucune autorisation de déploiement.')}</p>
                    <Field label={copy('Autorité de changement')}>
                      <input className="ip-field" name="authority" required maxLength={100} defaultValue={review?.authority} />
                    </Field>
                    <div className="ip-form-grid">
                      <Field label={copy('Décision')}>
                        <select className="ip-field" name="decision" defaultValue={review?.decision ?? 'hold'}>{options(decisions)}</select>
                      </Field>
                      <Field label={copy('Date de la décision')}>
                        <input {...day} name="date" defaultValue={review?.date ?? today} />
                      </Field>
                    </div>
                    <Field label={copy('Motif de la décision')}>
                      <textarea className="ip-field chgm-scroll" name="reason" required rows={3} maxLength={500} defaultValue={review?.reason} />
                    </Field>
                    <Field label={copy('Plan de retour arrière')}>
                      <textarea className="ip-field chgm-scroll" name="rollback" required rows={3} maxLength={500} defaultValue={review?.rollback} />
                    </Field>
                  </>
                )}
              </>
            )}
          </DialogSection>
          <DialogSection footer label={copy('Actions')} busy={saving}>
            {(issue || error) && <p role="alert" className="text-sm text-[var(--danger)]">{issue || error}</p>}
            {discard ? (
              <div key="discard" className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <p role="alert">{copy('Abandonner les modifications ?')}</p>
                <button autoFocus type="button" className="ip-btn" onClick={() => setDiscard(false)}>{copy('Continuer')}</button>
                <button type="button" className="ip-btn ip-danger" onClick={onClose}>{copy('Abandonner')}</button>
              </div>
            ) : <div key="edit" className="flex flex-wrap justify-end gap-2">
              <button type="button" className="ip-btn" onClick={close}>{copy('Annuler')}</button>
              {!blocked && (remove ? (
                <button type="submit" className="ip-btn ip-delete">{saving ? copy('Suppression…') : copy('Confirmer la suppression')}</button>
              ) : (
                <button type="submit" className="ip-btn ip-primary">{saving ? copy('Enregistrement…') : copy('Enregistrer')}</button>
              ))}
            </div>}
          </DialogSection>
        </form>
      </ProjectDialog>
    </div>
  )
}
