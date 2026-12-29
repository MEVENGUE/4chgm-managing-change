'use client'

import { ArrowRight, ChevronRight, CirclePlus, Lightbulb, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { useProjectText } from '@/components/projects/projectText'
import { dimensions, type ChangePlan, type Group, type Pulse } from '@/types/change'
import { history, latest, rate } from '@/lib/changeData'
import { labels, suggestion, underTarget } from '@/lib/changeSummary'
import type { Edit } from './PlanEditor'
import s from './ChangeWorkspace.module.css'

type Props = {
  plan: ChangePlan
  group?: Group
  select: (id: string) => void
  edit?: (item: Edit) => void
}

export default function AdoptionPanel({ plan, group, select, edit }: Props) {
  const { copy, locale } = useTranslation()
  const { date } = useProjectText()
  const name = labels(copy)
  const pulses = group ? history(plan, group.id) : []
  const pulse = pulses[0]
  const advice = group && pulse && suggestion(group, pulse, copy)
  const pct = (p?: Pulse) => p?.active == null ? copy('Non mesuré') : rate(p.active, p.population) + ' %'
  const addGroup = edit && <button className={s.btn} onClick={() => edit({ kind: 'group' })}><Plus size={16} />{copy('Ajouter un groupe')}</button>
  if (!group) return <section className={s.empty}><Users size={32} /><h2>{copy('Groupes concernés')}</h2>
    <p>{copy('Cartographiez les équipes concernées pour commencer le suivi.')}</p>{addGroup}</section>
  return (
    <div className={s.layout}>
      <section className={s.panel}>
        <h2 className={s.row}><Users size={17} />{copy('Groupes concernés')}<small>{plan.groups.length}</small></h2>
        <div className={s.groups}>
          {plan.groups.map(g => {
            const last = latest(plan, g.id)
            return <button key={g.id} aria-pressed={g.id === group.id} onClick={() => select(g.id)}>
              <span><strong>{g.name}</strong><small>{g.size.toLocaleString(locale)} · {name[g.stance]}</small></span>
              <b className={last?.active == null ? s.quiet : underTarget(g, last) ? s.caution : s.good}>{pct(last)}</b>
              <ChevronRight size={15} />
            </button>
          })}
        </div>
        {addGroup}
      </section>
      <div className={s.stack}>
        <section className={s.panel} aria-label={copy('Détail du groupe')}>
          <div className={s.split}>
            <div className={s.row}><h2>{group.name}</h2><span className={s.pill}>{copy('Impact')} · {name[group.impact]}</span></div>
            {edit && <div className={s.row}>
              <button className={s.icon} title={copy('Modifier le groupe')} aria-label={copy('Modifier le groupe')} onClick={() => edit({ kind: 'group', id: group.id })}><Pencil size={15}/></button>
              <button className={s.icon} title={copy('Supprimer le groupe')} aria-label={copy('Supprimer le groupe')} onClick={() => edit({ kind: 'group', id: group.id, remove: true })}><Trash2 size={15}/></button>
              <button className={s.primary} onClick={() => edit({ kind: 'pulse', groupId: group.id })}><CirclePlus size={16}/>{copy('Ajouter une mesure')}</button>
            </div>}
          </div>
          {(group.signal !== 'none' || group.evidence) && <p className={s.evidence}><strong>{copy('Signal DRAS')} · {name[group.signal]}</strong> {group.evidence}</p>}
          {pulse ? <>
            <div className={s.chart}>
              <div className={s.usage}>
                <span>{copy('Usage sur 28 jours')}</span>
                <strong>{pct(pulse)}</strong>
                <small>{pulse.active == null ? copy('Sans mesure') : pulse.active.toLocaleString(locale) + ' / ' + pulse.population.toLocaleString(locale) + ' · ' + copy('Actifs')}</small>
                <div className={s.track} aria-hidden="true">
                  <i style={{ width: (rate(pulse.active, pulse.population) ?? 0) + '%' }}/>
                  <b style={{ left: group.target + '%' }}/>
                </div>
                <div className={s.split}><small>{copy('Objectif')} · {group.target} %</small><small>{date(pulse.date)}</small></div>
              </div>
              <div className={s.icap}>
                <div className={s.split}><strong>{copy('Enquête ICAP')}</strong><small>{pulse.respondents} / {pulse.population} · {copy('Répondants')}</small></div>
                {dimensions.map(d => <div key={d} className={s.dimension}>
                  <span>{name.icap[d]}</span>
                  <span className={s.track} title={pulse[d] + ' / ' + pulse.respondents}><i style={{ width: rate(pulse[d], pulse.respondents) + '%' }}/></span>
                  <strong>{rate(pulse[d], pulse.respondents)} %</strong>
                </div>)}
              </div>
            </div>
            <small>{copy('Les pourcentages ICAP portent sur les répondants. L’usage porte sur tout l’effectif à la date de mesure.')}</small>
          </> : <div className={s.blank}><strong>{copy('Aucune mesure pour ce groupe.')}</strong><p>{copy('Objectif d’adoption')} · {group.target} %</p></div>}
        </section>
        {advice && <section className={s.recommend}>
          <div className={s.row}><Lightbulb size={17}/><strong>{copy('Recommandation')} · {name[advice.lever]}</strong></div>
          <div className={s.split}>
            <div><h3>{advice.text}</h3><small>{advice.basis}{pulse && dimensions.some(d => pulse[d] < pulse.respondents) ? ' · ' + copy('Le point le plus faible du questionnaire oriente la proposition. Vérifiez-la avec l’équipe.') : ''}</small></div>
            {edit && <button className={s.btn} onClick={() => edit({ kind: 'action', groupId: group.id, lever: advice.lever })}>{copy('Préparer une action')}<ArrowRight size={15}/></button>}
          </div>
        </section>}
        {!!pulses.length && <section className={s.panel}>
          <h2>{copy('Historique des mesures')}</h2>
          {pulses.map(p => <div className={s.record} key={p.id}>
            <details><summary>{date(p.date)} · {copy('Usage observé')} <strong>{pct(p)}</strong></summary>
              <div className={s.row}>
                <span>{copy('Actifs')} · {p.active == null ? copy('Non mesuré') : p.active + ' / ' + p.population}</span>
                <span>{copy('Taux de réponse')} · {p.respondents} / {p.population} ({rate(p.respondents, p.population)} %)</span>
              </div>
              <div className={s.row}>{dimensions.map(d => <span key={d}>{name.icap[d]} · {p[d]} / {p.respondents} ({rate(p[d], p.respondents)} %)</span>)}</div>
            </details>
            {edit && <div className={s.row}>
              <button className={s.icon} aria-label={copy('Modifier la mesure') + ' · ' + date(p.date)} title={copy('Modifier la mesure')} onClick={() => edit({ kind: 'pulse', id: p.id })}><Pencil size={15}/></button>
              <button className={s.icon} aria-label={copy('Supprimer la mesure') + ' · ' + date(p.date)} title={copy('Supprimer la mesure')} onClick={() => edit({ kind: 'pulse', id: p.id, remove: true })}><Trash2 size={15}/></button>
            </div>}
          </div>)}
        </section>}
      </div>
    </div>
  )
}
