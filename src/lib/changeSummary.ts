import { dimensions, type ChangePlan, type Group, type Pulse, type Lever } from '@/types/change'
import type { Initiative } from '@/types/projects'
import type { Copy } from '@/i18n/messages'
import type { Locale } from '@/i18n/config'
import type { ExecutiveReport } from './reports'
import { history, latest, rate, type Overlap } from './changeData'

export function labels(copy: Copy) {
  return {
    champion: copy('Relais'), neutral: copy('Neutre'), resistant: copy('En opposition'),
    low: copy('Faible'), medium: copy('Modéré'), high: copy('Élevé'),
    none: copy('Aucun signal'), discourse: copy('Discours'), routines: copy('Routines'),
    actions: copy('Actions'), symbols: copy('Symboles'),
    communication: copy('Communication'), training: copy('Formation'), support: copy('Accompagnement'),
    go: copy('Feu vert'), conditional: copy('Sous conditions'), hold: copy('Report'),
    icap: { informed: copy('Information'), understand: copy('Compréhension'), support: copy('Adhésion'), participate: copy('Participation') },
  }
}

// Compare counts directly. Rounding the percentage first can hide a shortfall.
export function underTarget(group: Group, pulse?: Pulse) {
  return pulse?.active != null && pulse.active * 100 < pulse.population * group.target
}

export function suggestion(group: Group, pulse: Pulse, copy: Copy): { lever: Lever; text: string; basis: string } {
  const weakest = dimensions.reduce((a, b) => pulse[b] < pulse[a] ? b : a)
  if (pulse[weakest] === pulse.respondents) {
    return underTarget(group, pulse)
      ? { lever: 'support', text: copy('Vérifier les obstacles à l’usage avec les personnes concernées.'), basis: copy('Le taux d’usage reste inférieur à l’objectif.') }
      : { lever: 'support', text: copy('Poursuivre le suivi avec une nouvelle mesure.'), basis: copy('Enquête ICAP') }
  }
  const basis = labels(copy).icap[weakest] + ' · ' + rate(pulse[weakest], pulse.respondents) + ' %'
  switch (weakest) {
    case 'informed': return { lever: 'communication', text: copy('Présenter le changement et ses bénéfices concrets.'), basis }
    case 'understand': return { lever: 'training', text: copy('Organiser une démonstration sur un cas métier.'), basis }
    case 'support': return { lever: 'support', text: copy('Recueillir les objections et tester une solution avec le groupe.'), basis }
    case 'participate': return { lever: 'support', text: copy('Accompagner le premier usage sur le terrain.'), basis }
  }
}

export function reviewMetrics(plan: ChangePlan) {
  const metrics = { missing: 0, behind: 0, pending: plan.actions.filter(a => !a.done).length }
  for (const group of plan.groups) {
    const current = latest(plan, group.id)
    if (current?.active == null) metrics.missing++
    else if (underTarget(group, current)) metrics.behind++
  }
  return metrics
}

export function changeReport(project: Initiative, plan: ChangePlan, common: Overlap[], locale: Locale, copy: Copy, date: (s: string) => string): ExecutiveReport {
  const name = labels(copy)
  const none = copy('Non renseigné')
  const sections = [{
    heading: copy('Contexte et sponsor'),
    body: [copy('Responsable') + ' · ' + (project.owner || none), copy('Livraison') + ' · ' + project.progress + ' %',
      copy('Sponsor') + ' · ' + (plan.sponsor || none), plan.rationale || none].join('\n'),
  }]
  for (const g of plan.groups) {
    const pulses = history(plan, g.id)
    const details = [
      [copy('Effectif'), g.size, name[g.stance], copy('Impact'), name[g.impact], copy('Objectif'), g.target + ' %'].join(' · '),
      [copy('Signal DRAS'), name[g.signal], g.evidence].filter(Boolean).join(' · '),
    ]
    if (!pulses.length) details.push(copy('Aucune mesure pour ce groupe.'))
    for (const p of pulses) {
      const usage = p.active == null ? copy('Non mesuré') : p.active + '/' + p.population + ' (' + rate(p.active, p.population) + ' %)'
      details.push([date(p.date), copy('Usage sur 28 jours'), usage, copy('Répondants'), p.respondents + '/' + p.population].join(' · '))
      details.push(dimensions.map(d => name.icap[d] + ' ' + p[d] + '/' + p.respondents).join(' · '))
    }
    sections.push({ heading: g.name, body: details.join('\n') })
  }
  sections.push({ heading: copy('Plan d’action'), body: plan.actions.map(a =>
    [a.done ? '✓' : '○', name[a.lever], plan.groups.find(g => g.id === a.groupId)?.name, a.title, a.owner, date(a.dueDate)].join(' · ')
  ).join('\n') || copy('Aucune action') })
  const r = plan.review
  sections.push({ heading: copy('Décision'), body: r ? [
    [name[r.decision], r.authority, date(r.date)].join(' · '), r.reason, copy('Plan de retour arrière'), r.rollback,
  ].join('\n') : copy('Aucune décision enregistrée.') })
  sections.push({ heading: copy('Chevauchements'), body: common.map(o =>
    [o.name, date(o.start), date(o.end), o.projects.map(p => p.name).join(', ')].join(' · ')
  ).join('\n') || copy('Aucun chevauchement détecté.') })
  return { title: project.name + ' · ' + copy('Rapport du changement'), generatedAt: new Date().toLocaleString(locale), sections }
}
