import { localize, type Copy } from '@/i18n/messages'
import { WORKSPACES } from '@/lib/workspaces'
import { retrieve, summarizeDocument } from '@/services/knowledge'
import type { AiAction, Artifact, KnowledgeRef } from '@/types/copilot'

export type { AiMessage } from '@/types/copilot'

export type AiSuggestion = { id: string; prompt: string; category: string }
export type AiRecommendation = {
  id: string
  title: string
  detail: string
  impact: 'high' | 'medium' | 'low'
  action: string
}

export type EngineContext = {
  locale?: import('@/i18n/config').Locale
  orgName?: string
  industry?: string
  goals?: string[]
  workspace?: string
  role?: string
  portfolio?: {
    total: number
    atRisk: number
    avgHealth: number
    overrunPct: number
  }
}

export type EngineResult = {
  content: string
  citations: KnowledgeRef[]
  actions: AiAction[]
  artifact?: Artifact
  contextUsed: string[]
}

export const QUICK_PROMPTS: AiSuggestion[] = [
  { id: '1', prompt: 'Quels projets dépassent leur budget ?', category: 'Cost' },
  { id: '2', prompt: 'Quels sont les risques du portefeuille ?', category: 'Risk' },
  { id: '3', prompt: 'Résume les priorités de cette semaine', category: 'Agile' },
  { id: '4', prompt: 'Propose une feuille de route', category: 'Strategy' },
]

export const RECOMMENDATIONS: AiRecommendation[] = [
  { id: '1', title: 'Rightsize cloud reserved instances', detail: 'Move 3 workloads to reserved capacity — ~$680K/year savings.', impact: 'high', action: 'Simulate savings' },
  { id: '2', title: 'Remediate dependency vulnerabilities', detail: '1 high-severity issue, fixable this sprint.', impact: 'high', action: 'View risks' },
  { id: '3', title: 'Rebalance Sprint 24 scope', detail: '2 stories at risk of slipping.', impact: 'medium', action: 'Open Scrum Hub' },
]

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

function intentOf(prompt: string) {
  const p = prompt.toLowerCase()
  if (/diagram|mermaid|dependency map|dépendances|abhängigkeitskarte|图表|依赖关系图|架构图|依存関係図|ダイアグラム|フローチャート|диаграм|карт[ау] зависимост/.test(p)) return 'diagram'
  if (/roadmap|feuille de route|plan d[’']action|action plan|aktionsplan|fahrplan|路线图|行动计划|ロードマップ|行動計画|дорожн\S* карт|план действий/.test(p)) return 'roadmap'
  if (p.includes('plan') && /generate|build|create/.test(p)) return 'roadmap'
  if (/sprint|velocity|vélocité|scrum|cette semaine|this week|dieser woche|本周|冲刺|迭代速率|今週|スプリント|ベロシティ|スクラム|спринт|этой недели/.test(p)) return 'sprint'
  if (/ris[kq]|risik|vulnerab|vulnérab|audit|schwachstell|风险|漏洞|审计|リスク|脆弱性|監査|риск|уязвим|аудит/.test(p)) return 'risk'
  if (/cost|coût|couts|cloud|budget|saving|économi|kosten|einspar|成本|预算|节省|云端|コスト|費用|予算|節約|クラウド|бюджет|расход|затрат|экономи|облак/.test(p)) return 'cost'
  return 'general'
}

function replyText(ctx: EngineContext): Copy {
  return (key, values) => localize(ctx.locale ?? 'fr', key, values)
}

function titles(names: string[], locale: EngineContext['locale']) {
  return names.map(name => '“' + name + '”').join(locale === 'ja' || locale === 'zh' ? '、' : ', ')
}

function workspaceLine(ctx: EngineContext, copy: Copy): string {
  if (!ctx.workspace) return ''
  const known = WORKSPACES.find(item => item.name === ctx.workspace)
  const workspace = known ? copy(known.name) : ctx.workspace
  const role = known && ctx.role === known.role ? copy(known.role) : ctx.role
  return [copy('Espace de travail · {workspace}', { workspace }), role && copy('Vue · {role}', { role })]
    .filter(Boolean).join(' · ')
}

function portfolioLine(ctx: EngineContext, copy: Copy): string {
  const p = ctx.portfolio
  if (!p) return ''
  const locale = ctx.locale ?? 'fr'
  const value = new Intl.NumberFormat(locale)
  const percent = new Intl.NumberFormat(locale, { style: 'percent', signDisplay: 'always', maximumFractionDigits: 2 })
  return copy('Portefeuille · {total} initiatives, dont {risk} à risque. Indice de santé moyen de {health}. Écart prévu par rapport au budget initial de {variance}.', {
    total: value.format(p.total), risk: value.format(p.atRisk), health: value.format(p.avgHealth),
    variance: percent.format(p.overrunPct / 100),
  })
}

const goalCodes = new Set([
  'Cloud migration', 'AI adoption', 'Cost reduction', 'Reduce cost', 'Accelerate delivery',
  'Risk reduction', 'Team enablement', 'Data governance',
])

/** Core knowledge-grounded engine. Swap for a real LLM call without UI changes. */
export function generateAnswer(prompt: string, ctx: EngineContext = {}): EngineResult {
  const citations = retrieve(prompt)
  const copy = replyText(ctx)
  const who = ctx.orgName || copy('Votre organisation')
  const contextUsed = [copy('Organization profile'), ...citations.map((c) => c.title)]
  const sources = citations.length
    ? copy('Sources consultées · {sources}', { sources: titles(citations.map(c => c.title), ctx.locale) })
    : ''
  const response = (...lines: string[]) => [...lines, sources].filter(Boolean).join('\n\n')
  const intent = intentOf(prompt)

  if (intent === 'diagram') {
    return {
      content: response(workspaceLine(ctx, copy), copy('Dans le studio Mermaid, sélectionnez « À partir des initiatives » pour cartographier les dépendances du portefeuille. Vous pouvez aussi demander une architecture de migration vers AWS.')),
      citations,
      contextUsed,
      actions: [
        { id: 'a1', label: copy('Open Mermaid Studio'), kind: 'navigate', payload: '/dashboard/mermaid' },
        { id: 'a2', label: copy('Generate roadmap'), kind: 'generate', payload: copy('Generate a transformation roadmap from my initiatives') },
      ],
    }
  }

  if (intent === 'roadmap') {
    const selected = ctx.goals?.length ? ctx.goals : ['Cloud migration', 'AI adoption', 'Cost reduction']
    const goals = selected.map(goal => goalCodes.has(goal) ? copy(goal) : goal)
    return {
      content: response(copy('{who} · Cette feuille de route organise la transformation par étapes pour réduire les risques de livraison. La première priorité est « {goal} ».', { who, goal: goals[0] })),
      citations,
      contextUsed,
      actions: [
        { id: 'a1', label: copy('Open Roadmap'), kind: 'navigate', payload: '/dashboard/roadmap' },
        { id: 'a2', label: copy('Generate sprint plan'), kind: 'generate', payload: copy('Summarize Sprint 24 performance') },
      ],
      artifact: {
        type: 'roadmap',
        title: 'AI-generated Transformation Roadmap',
        phases: [
          { name: 'Assess & Align', duration: '4 weeks', focus: 'Baseline, KPIs, stakeholder alignment', progress: 100 },
          { name: 'Foundation', duration: '8 weeks', focus: goals[0], progress: 62 },
          { name: 'Scale', duration: '10 weeks', focus: goals[1] ?? 'Platform rollout', progress: 28 },
          { name: 'Optimize', duration: '6 weeks', focus: 'Cost & value realization', progress: 8 },
        ],
      },
    }
  }

  if (intent === 'sprint') {
    return {
      content: response(copy('Bilan du sprint 24 · La vélocité progresse. Les délais de revue ralentissent encore la livraison et méritent une attention prioritaire.')),
      citations,
      contextUsed,
      actions: [
        { id: 'a1', label: copy('Open Scrum Hub'), kind: 'navigate', payload: '/dashboard/scrum' },
        { id: 'a2', label: copy('Explain the risks'), kind: 'generate', payload: copy('Explain our current portfolio risks') },
      ],
      artifact: {
        type: 'sprint',
        title: 'Sprint 24 — Intelligence Summary',
        metrics: [
          { label: copy('Completion'), value: '68%' },
          { label: copy('Velocity'), value: '68 pts' },
          { label: copy('Trend'), value: '+7.3%' },
        ],
        highlights: ['342 / 500 story points delivered', '3-sprint velocity up 7.3%'],
        risks: ['Review cycle time +12%', '2 stories at risk of slipping'],
      },
    }
  }

  if (intent === 'risk') {
    return {
      content: response(
        copy('{who} · J’ai examiné le registre des risques en cours.', { who }),
        portfolioLine(ctx, copy),
        copy('La priorité est de corriger une vulnérabilité grave dans une dépendance. L’équipe peut intervenir dès ce sprint.'),
      ),
      citations,
      contextUsed,
      actions: [
        { id: 'a1', label: copy('Open Risks & Impact'), kind: 'navigate', payload: '/dashboard/risks' },
        { id: 'a2', label: copy('Draft mitigation plan'), kind: 'generate', payload: copy('Generate a transformation roadmap to address risks') },
      ],
      artifact: {
        type: 'risk',
        title: 'Portfolio Risk Assessment',
        items: [
          { name: 'Dependency vulnerabilities', severity: 'high', mitigation: 'Version bumps this sprint + CI scanning' },
          { name: 'ERP schedule slip', severity: 'high', mitigation: 'Add 2 data engineers to governance workstream' },
          { name: 'Cloud cost variance', severity: 'medium', mitigation: 'Reserved instances + dev consolidation' },
        ],
      },
    }
  }

  if (intent === 'cost') {
    return {
      content: response(copy('{who} · Regrouper les ressources de calcul inutilisées et transférer trois charges de travail vers des instances réservées pourrait réduire les coûts cloud de 18 à 22 %, soit environ 680 000 $ par an, tout en respectant le taux de disponibilité de 99,95 % prévu au contrat. Commencez par les clusters hors production.', { who })),
      citations,
      contextUsed,
      actions: [
        { id: 'a1', label: copy('Open Cost Forecast'), kind: 'navigate', payload: '/dashboard/cost' },
        { id: 'a2', label: copy('Build savings roadmap'), kind: 'generate', payload: copy('Generate a transformation roadmap focused on cost reduction') },
      ],
    }
  }

  return {
    content: response(
      workspaceLine(ctx, copy),
      copy('{who} · Voici mon analyse.', { who }),
      portfolioLine(ctx, copy),
      copy('Je peux préparer une feuille de route, un bilan de sprint, une analyse des risques ou un diagramme Mermaid.'),
    ),
    citations,
    contextUsed,
    actions: [
      { id: 'a1', label: copy('Generate roadmap'), kind: 'generate', payload: copy('Generate a transformation roadmap') },
      { id: 'a2', label: copy('Open Analytics'), kind: 'navigate', payload: '/dashboard/analytics' },
    ],
  }
}

/** Answer using attached documents + prompt (chatbot-style follow-ups). */
export function generateAnswerWithAttachments(
  prompt: string,
  attachments: { title: string; text: string }[],
  ctx: EngineContext = {}
): EngineResult {
  const copy = replyText(ctx)
  const query = prompt.trim()
  if (!query || /résume|résumé|summari[sz]|zusammenfass|fasse .* zusammen|总结|概括|要約|кратк.*(?:содержан|изложи)/i.test(query)) {
    const combined = attachments.map((a) => a.text).join('\n\n')
    const docSummary = summarizeDocument(combined)
    const citations = retrieve(query || 'Analyse ce document et résume les points clés. ' + combined.slice(0, 500))
    const who = ctx.orgName || copy('Votre organisation')
    return {
      content: copy('{who} · Documents analysés · {count}', { who, count: attachments.length }) + '\n\n' + docSummary,
      citations,
      contextUsed: [copy('Document upload'), ...attachments.map((a) => a.title), ...citations.map((c) => c.title)],
      actions: [
        { id: 'a1', label: copy('Extraire les risques'), kind: 'generate', payload: copy('Quels sont les risques identifiés dans le document ?') },
        { id: 'a2', label: copy('Plan d\'action'), kind: 'generate', payload: copy('Propose un plan d\'action basé sur le document') },
      ],
    }
  }

  const base = generateAnswer(query, ctx)
  return {
    ...base,
    content: copy('Documents joints · {documents}', { documents: titles(attachments.map(a => a.title), ctx.locale) }) + '\n\n' + base.content,
    contextUsed: [...attachments.map((a) => a.title), ...base.contextUsed],
  }
}

export function answerForDocument(text: string, ctx: EngineContext = {}): EngineResult {
  const copy = replyText(ctx)
  const summary = summarizeDocument(text)
  const citations = retrieve(text)
  return {
    content: copy('Voici les points clés du document partagé.') + '\n\n' + summary,
    citations,
    contextUsed: [copy('Document understanding'), ...citations.map((c) => c.title)],
    actions: [
      { id: 'a1', label: copy('Extract action items'), kind: 'generate', payload: copy('What are the key risks and action items in that document?') },
    ],
  }
}

/** Streams the textual part word-by-word; structured fields are applied at completion. */
export async function* streamAnswerText(content: string): AsyncGenerator<string> {
  await delay(420)
  const words = content.split(' ')
  let acc = ''
  for (const w of words) {
    acc += (acc ? ' ' : '') + w
    yield acc
    await delay(22)
  }
}
