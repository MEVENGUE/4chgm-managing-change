'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Activity, ArrowRight, CalendarDays, Check, ChevronDown, ClipboardCheck, Download, GraduationCap, HandHeart, Layers, ListChecks, Megaphone, Pencil, Plus, Printer, RefreshCw, Trash2, Users } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import TransformationView from '@/components/dashboard/views/TransformationView'
import { useProjectText } from '@/components/projects/projectText'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'
import { useTranslation } from '@/i18n/I18nProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import { adoption, emptyPlan, overlaps } from '@/lib/changeData'
import { changeReport, labels, reviewMetrics } from '@/lib/changeSummary'
import { downloadReport, printReport } from '@/lib/reports'
import { localToday } from '@/lib/portfolioDerived'
import { levers, type ChangePlan } from '@/types/change'
import type { Initiative } from '@/types/projects'
import PlanEditor, { type Edit } from './PlanEditor'
import AdoptionPanel from './AdoptionPanel'
import s from './ChangeWorkspace.module.css'

type Snapshot = { project: Initiative; plan: ChangePlan; edit: Edit }
type Tab = 'adoption' | 'actions' | 'decision' | 'capacity' | 'portfolio'
const icons = { communication: Megaphone, training: GraduationCap, support: HandHeart }

export default function ChangeWorkspace() {
  const { copy, locale } = useTranslation()
  const { date, saveError } = useProjectText()
  const { initiatives, canEdit, updateInitiative, mode, saving, reload } = useProjects()
  const { data } = usePortfolioDashboard()
  const params = useSearchParams()
  const selected = params.get('project') ?? undefined
  const [groupId, setGroupId] = useState('')
  const requested = params.get('tab')
  const tab: Tab = requested === 'actions' || requested === 'decision' || requested === 'capacity' || requested === 'portfolio' ? requested : 'adoption'
  const [dialog, setDialog] = useState<Snapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savedFor, setSavedFor] = useState<string>()
  const all = useMemo(() => overlaps(initiatives), [initiatives])
  const project = selected === undefined ? initiatives[0] : initiatives.find(p => p.id === selected)
  const plan = project?.changePlan ?? emptyPlan()
  const group = plan.groups.find(g => g.id === groupId) ?? plan.groups[0]
  const common = all.filter(o => o.projects.some(p => p.id === project?.id))
  const status = reviewMetrics(plan)
  const usage = adoption(plan)
  const name = labels(copy)
  const today = new Date(localToday() * 86_400_000).toISOString().slice(0, 10)
  const review = plan.review
  const global = tab === 'portfolio' || tab === 'capacity'

  function show(view: Tab, id?: string) {
    const url = new URL(window.location.href)
    if (id) url.searchParams.set('project', id)
    if (view === 'adoption') url.searchParams.delete('tab')
    else url.searchParams.set('tab', view)
    window.history.replaceState(null, '', url.href)
    setSavedFor(undefined)
    setError(null)
  }
  function choose(id: string, team?: string) {
    const groups = initiatives.find(p => p.id === id)?.changePlan?.groups
    setGroupId(groups?.find(g => g.name.trim().normalize('NFC').toLowerCase() === team?.trim().normalize('NFC').toLowerCase())?.id ?? '')
    show('adoption', id)
  }
  function close() {
    setDialog(null)
    setError(null)
  }
  const edit = canEdit && project && !saving ? (item: Edit) => {
    setSavedFor(undefined)
    setError(null)
    // Keep the exact project version that supplied the form, even during cross-tab edits.
    setDialog({ project, plan, edit: item })
  } : undefined
  async function save(source: Initiative, next: ChangePlan) {
    setSavedFor(undefined)
    setError(null)
    try {
      await updateInitiative(source.id, { version: source.version ?? 1, changePlan: next })
      if (dialog?.edit.kind === 'action') show('actions')
      if (dialog?.edit.kind === 'group' && !dialog.edit.id) setGroupId(next.groups[next.groups.length - 1].id)
      if (dialog?.edit.kind === 'pulse' && !dialog.edit.remove) {
        const p = dialog.edit.id ? next.pulses.find(x => x.id === dialog.edit.id) : next.pulses[next.pulses.length - 1]
        if (p) setGroupId(p.groupId)
      }
      close()
      setSavedFor(source.id)
    } catch (reason) {
      setError(saveError(reason, mode === 'demo'))
    }
  }
  const tabs = [
    { id: 'adoption', label: copy('Adoption'), icon: Activity },
    { id: 'actions', label: copy('Plan d’action'), icon: ListChecks, count: status.pending },
    { id: 'decision', label: copy('Décision'), icon: ClipboardCheck },
    { id: 'capacity', label: copy('Charge des équipes'), icon: CalendarDays, count: all.length },
    { id: 'portfolio', label: copy('Portefeuille'), icon: Layers },
  ] as const
  function report() {
    const result = changeReport(project!, plan, common, locale, copy, date)
    if (mode === 'demo') result.title = copy('Démonstration') + ' · ' + result.title
    return result
  }
  return (
    <div className={s.root}>
      <PageHeader icon={Users} title={copy('Conduite du changement')} subtitle={copy('Suivez l’usage, les retours des équipes et les actions à mener.')}
        actions={<>
          {!canEdit && <span className={s.pill}>{copy('Lecture seule')}</span>}
          <button className={s.icon} aria-label={copy('Actualiser les données')} title={copy('Actualiser les données')} disabled={saving} onClick={() => void reload()}><RefreshCw size={16}/></button>
          {!global && project && <>
            <button className={s.icon} aria-label={copy('Imprimer le rapport')} title={copy('Imprimer le rapport')} onClick={() => printReport(report(), locale)}><Printer size={16}/></button>
            <button className={s.btn} title={copy('Le rapport contient les informations de ce plan. Partagez-le uniquement avec les personnes autorisées.')} onClick={() => downloadReport(report())}><Download size={16}/>{copy('Télécharger le rapport')}</button>
          </>}
        </>}
      />
      <div className={s.tabs} role="group" aria-label={copy('Conduite du changement')}>
        {tabs.map(({ id, label, icon: Icon, ...meta }) => <button key={id} onClick={() => show(id)} aria-pressed={tab === id}>
          <Icon size={16}/>{label}{'count' in meta && <span>{meta.count}</span>}
        </button>)}
      </div>
      {!global && (initiatives.length === 0 ? <section className={s.empty}>
        <h2>{copy('Aucune initiative dans cet espace.')}</h2><Link className={s.btn} href="/dashboard/projects">{canEdit ? copy('Créer une initiative') : copy('Projets')}<ArrowRight size={16}/></Link>
      </section> : <section className={s.overview}>
        <div className={s.overGrid}>
          <div className={s.picker}>
            <label htmlFor="tracked-project">{copy('Initiative')}</label>
            <div><select id="tracked-project" value={project?.id ?? ''} disabled={saving} onChange={e => choose(e.target.value)}>
              {!project && <option value="" disabled>{copy('Choisir une initiative')}</option>}
              {initiatives.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select><ChevronDown size={18}/></div>
            {project && <small>{copy('Sponsor')} · {plan.sponsor || copy('Non renseigné')}</small>}
          </div>
          {project ? <>
            <div><span>{copy('Livraison')}</span><strong>{project.progress} %</strong><small>{project.owner || copy('Non renseigné')}</small></div>
            <div title={copy('Les dernières mesures peuvent dater de jours différents. Les groupes peuvent se recouper.')}>
              <span>{copy('Adoption sur 28 jours')}</span><strong>{usage.percentage == null ? '—' : usage.percentage + ' %'}</strong>
              <small>{copy('Groupes mesurés')} · {usage.measured} / {plan.groups.length}</small>
            </div>
            <div><span>{copy('Actions ouvertes')}</span><strong>{status.pending}</strong><small>{copy('En retard')} · {plan.actions.filter(a => !a.done && a.dueDate < today).length}</small></div>
          </> : <p role="alert">{copy('Cette initiative est introuvable. Sélectionnez-en une autre.')}</p>}
        </div>
        {project && <div className={s.context}>
          <p>{plan.rationale || copy('Raison du changement') + ' · ' + copy('Non renseigné')}</p>
          {edit && <button className={s.link} onClick={() => edit({ kind: 'context' })}><Pencil size={14}/>{copy('Modifier le contexte')}</button>}
        </div>}
      </section>)}
      {savedFor && savedFor === project?.id && <div role="status" className={s.notice}><Check size={16}/>{copy('Données enregistrées.')}</div>}
      {!dialog && error && <p role="alert" className={s.caution}>{error}</p>}
      {tab === 'adoption' && project && <AdoptionPanel plan={plan} group={group} select={setGroupId} edit={edit} />}
      {tab === 'actions' && project && (!group ? <section className={s.empty}><p>{copy('Ajoutez d’abord un groupe.')}</p><button className={s.btn} onClick={() => show('adoption')}>{copy('Retour à l’adoption')}</button></section> :
        <div className={s.lanes}>{levers.map(lever => {
          const Icon = icons[lever]
          const tasks = plan.actions.filter(a => a.lever === lever).sort((a,b) => Number(a.done) - Number(b.done) || a.dueDate.localeCompare(b.dueDate))
          return <section key={lever} className={s.panel}>
            <h2 className={s.row}><Icon size={17}/>{name[lever]} <small>{tasks.length}</small></h2>
            <div className={s.tasks}>
              {!tasks.length && <p>{copy('Aucune action')}</p>}
              {tasks.map(a => <div key={a.id}>
                <small>{plan.groups.find(g => g.id === a.groupId)?.name}</small>
                <h3>{a.title}</h3>
                <p>{a.owner} · {date(a.dueDate)}</p>
                {!a.done && a.dueDate < today && <b className={s.caution}>{copy('En retard')}</b>}
                <div className={s.split}>
                  <label><input type="checkbox" checked={a.done} disabled={!canEdit || saving} onChange={() => void save(project, { ...plan, actions: plan.actions.map(row => row.id === a.id ? { ...a, done: !a.done } : row) })} />{copy('Terminée')}</label>
                  {edit && <div className={s.row}>
                    <button className={s.icon} title={copy('Modifier l’action')} aria-label={copy('Modifier l’action') + ' · ' + a.title} onClick={() => edit({ kind: 'action', id: a.id })}><Pencil size={15}/></button>
                    <button className={s.icon} title={copy('Supprimer l’action')} aria-label={copy('Supprimer l’action') + ' · ' + a.title} onClick={() => edit({ kind: 'action', id: a.id, remove: true })}><Trash2 size={15}/></button>
                  </div>}
                </div>
              </div>)}
            </div>
            {edit && <button className={s.btn} onClick={() => edit({ kind: 'action', lever, groupId: group.id })}><Plus size={16}/>{copy('Ajouter une action')}</button>}
          </section>
        })}</div>
      )}
      {tab === 'decision' && project && <div className={s.layout}>
        <section className={s.panel}><h2>{copy('Points à examiner')}</h2>
          {[[copy('Groupes sous l’objectif'), status.behind], [copy('Groupes sans mesure d’usage'), status.missing], [copy('Actions ouvertes'), status.pending], [copy('Chevauchements'), common.length]].map(([label, count]) =>
            <div key={label} className={s.check}><span>{label}</span><strong>{count}</strong></div>)}
          {!group && <small>{copy('Cartographiez les équipes concernées pour commencer le suivi.')}</small>}
          <button className={s.link} onClick={() => show('actions')}>{copy('Voir le plan d’action')}<ArrowRight size={16}/></button>
        </section>
        <section className={s.panel}>
          <h2>{review ? name[review.decision] : copy('Aucune décision enregistrée.')}</h2>
          {review && <div className={s.stack}>
            <strong>{review.authority} · {date(review.date)}</strong>
            <p>{review.reason}</p><h3>{copy('Plan de retour arrière')}</h3><p>{review.rollback}</p>
          </div>}
          <p>{copy('La décision consignée ne déclenche aucun déploiement.')}</p>
          {edit && <div className={s.row}><button className={s.primary} onClick={() => edit({ kind: 'review' })}><ClipboardCheck size={16}/>{review ? copy('Modifier la décision') : copy('Enregistrer une décision')}</button>
            {review && <button className={s.btn} onClick={() => edit({ kind: 'review', remove: true })}><Trash2 size={15}/>{copy('Supprimer la décision')}</button>}</div>}
        </section>
      </div>}
      {tab === 'capacity' && <section className={s.panel}>
        <h2>{copy('Périodes communes aux initiatives ouvertes pour des groupes de même nom.')}</h2>
        <p>{copy(all.length ? 'Plusieurs initiatives ouvertes concernent la même équipe sur une période commune. Vérifiez sa disponibilité avant de conclure à une surcharge.' : 'Aucun chevauchement détecté.')}</p>
        {all.map(o => <div className={s.interval} key={o.name + ':' + o.start}>
          <div className={s.row}><strong>{o.name}</strong><span className={s.pill}>{o.end < today ? copy('Période passée') : o.start > today ? copy('À venir') : copy('En cours')}</span></div>
          <p>{date(o.start)} → {date(o.end)}</p>
          <div className={s.row}>{o.projects.map(p => <button key={p.id} className={s.btn} onClick={() => choose(p.id, o.name)}>{p.name}<ArrowRight size={15}/></button>)}</div>
        </div>)}
      </section>}
      {tab === 'portfolio' && <TransformationView data={data} embedded />}
      {dialog && canEdit && <PlanEditor edit={dialog.edit} plan={dialog.plan} saving={saving} error={error} onClose={close} onSave={next => save(dialog.project, next)} />}
    </div>
  )
}
