import type { ChangePlan } from '@/types/change'
import type { Copy } from '@/i18n/messages'

// Initial contents only for new demo portfolios. The server never uses these examples.
export const cloudPlan: ChangePlan = {
  sponsor: 'Alex Johnson',
  rationale: 'Migrer les services sans interrompre le traitement des demandes.',
  groups: [
    { id: 'ops', name: 'Service Desk', size: 120, stance: 'neutral', impact: 'high', signal: 'routines', evidence: 'Les demandes passent encore par deux outils.', target: 85 },
    { id: 'infra', name: 'Cloud Ops', size: 32, stance: 'champion', impact: 'medium', signal: 'none', evidence: '', target: 90 },
    { id: 'pmo', name: 'PMO', size: 18, stance: 'neutral', impact: 'low', signal: 'none', evidence: '', target: 75 },
  ],
  pulses: [
    { id: 'm1', groupId: 'ops', date: '2026-04-30', population: 112, respondents: 72, active: 51, informed: 58, understand: 44, support: 36, participate: 25 },
    { id: 'm2', groupId: 'ops', date: '2026-05-31', population: 120, respondents: 88, active: 69, informed: 76, understand: 65, support: 56, participate: 42 },
    { id: 'm3', groupId: 'ops', date: '2026-06-30', population: 120, respondents: 96, active: 84, informed: 90, understand: 78, support: 69, participate: 56 },
    { id: 'i1', groupId: 'infra', date: '2026-06-30', population: 32, respondents: 30, active: 31, informed: 30, understand: 29, support: 28, participate: 27 },
  ],
  actions: [
    { id: 'a1', groupId: 'ops', title: 'Atelier de prise en main du portail', owner: 'Alex Johnson', dueDate: '2026-07-14', lever: 'training', done: false },
    { id: 'a2', groupId: 'infra', title: 'Publier le calendrier de transition', owner: 'Priya Nair', dueDate: '2026-06-15', lever: 'communication', done: true },
    { id: 'a3', groupId: 'ops', title: 'Permanence de proximité', owner: 'Service Desk', dueDate: '2026-08-03', lever: 'support', done: false },
  ],
  review: null,
}

export const erpPlan: ChangePlan = {
  sponsor: 'Maria Santos',
  rationale: 'Unifier le suivi des commandes et réduire les doubles saisies.',
  groups: [
    { id: 'sales', name: 'Sales Ops', size: 60, stance: 'resistant', impact: 'high', signal: 'discourse', evidence: 'Les équipes demandent une démonstration avant la bascule.', target: 80 },
    { id: 'help', name: 'Service Desk', size: 120, stance: 'neutral', impact: 'medium', signal: 'none', evidence: '', target: 75 },
  ],
  pulses: [{ id: 'p1', groupId: 'sales', date: '2026-05-31', population: 60, respondents: 40, active: 21, informed: 36, understand: 14, support: 26, participate: 18 }],
  actions: [{ id: 'a4', groupId: 'sales', title: 'Tester le nouveau parcours de commande', owner: 'Maria Santos', dueDate: '2026-07-15', lever: 'training', done: false }],
  review: null,
}

// Reversible translation for untouched sample fields only. Never pass user content to copy().
export function exampleText(plan: ChangePlan, seed: ChangePlan, copy: Copy, reverse = false): ChangePlan {
  function field(text: string, original?: string) {
    if (!original) return text
    const localized = copy(original)
    if (reverse) return text === localized ? original : text
    return text === original ? localized : text
  }
  return {
    ...plan, rationale: field(plan.rationale, seed.rationale),
    groups: plan.groups.map(g => ({ ...g, evidence: field(g.evidence, seed.groups.find(s => s.id === g.id)?.evidence) })),
    actions: plan.actions.map(a => ({ ...a, title: field(a.title, seed.actions.find(s => s.id === a.id)?.title) })),
  }
}
