import { localize, type Copy } from '@/i18n/messages'
import type { Locale } from '@/i18n/config'
import { calendarDay, displayDate, dollars, localToday, phaseText, riskBand, statuses } from '@/lib/portfolioDerived'
import { forecastPortfolio } from '@/lib/insights'
import { retrieve, summarizeDocument } from '@/services/knowledge'
import type { AiAction, Artifact, KnowledgeRef } from '@/types/copilot'
import type { Initiative } from '@/types/projects'

export type { AiMessage } from '@/types/copilot'

export type EngineContext = {
  locale?: Locale
  orgName?: string
  industry?: string
  goals?: string[]
  workspace?: string
  role?: string
  portfolio?: {
    total: number
    atRisk: number
    avgHealth: number
    overrunPct: number | null
  }
}

export type EngineResult = {
  content: string
  citations: KnowledgeRef[]
  actions: AiAction[]
  artifact?: Artifact
  contextUsed: string[]
}

export const QUICK_PROMPTS = [
  { id: 'cost', prompt: 'Quels projets dépassent leur budget ?' },
  { id: 'risk', prompt: 'Quels sont les risques du portefeuille ?' },
  { id: 'week', prompt: 'Résume les priorités de cette semaine' },
  { id: 'roadmap', prompt: 'Propose une feuille de route' },
] as const

type PortfolioIntent = typeof QUICK_PROMPTS[number]['id']

// API schema accepts only whole percentages. Never include initiative names,
// owners, action titles or notes in the context sent to a model.
export function portfolioContext(items: Initiative[]): NonNullable<EngineContext['portfolio']> {
  const { atRiskCount, avgHealth, overrunPct } = forecastPortfolio(items)
  return {
    total: items.length, atRisk: atRiskCount, avgHealth,
    overrunPct: overrunPct == null ? null : Math.round(overrunPct),
  }
}

// Only match a built-in question. A free-form question and attachments still use the normal API.
export function portfolioShortcut(prompt: string, locale: Locale): PortfolioIntent | undefined {
  const clean = (s: string) => s.trim().replace(/[\s?？.。]+$/u, '').toLocaleLowerCase(locale)
  const query = clean(prompt)
  return QUICK_PROMPTS.find(({ prompt }) => clean(localize(locale, prompt)) === query)?.id
}

const pages = {
  cost: ['Open Cost Forecast', '/dashboard/cost'],
  risk: ['Open Risks & Impact', '/dashboard/risks'],
  week: ['Open Roadmap', '/dashboard/roadmap'],
  roadmap: ['Open Roadmap', '/dashboard/roadmap'],
  diagram: ['Open Mermaid Studio', '/dashboard/mermaid'],
  analytics: ['Open Analytics', '/dashboard/analytics'],
}

function linkTo(page: keyof typeof pages): AiAction {
  const [label, payload] = pages[page]
  return { id: page, label, payload, kind: 'navigate' }
}

// Keep the rows separate from EngineContext. Only aggregate figures may enter the API payload.
export function portfolioAnswer(
  intent: PortfolioIntent, items: Initiative[], locale: Locale, today = localToday()
): EngineResult {
  const copy: Copy = (key, values) => localize(locale, key, values)
  const money = (amount: number) => dollars(amount, locale)
  const percent = new Intl.NumberFormat(locale, { style: 'percent' })
  const day = (date: string) => displayDate(date, locale)
  const row = (...fields: string[]) => fields.filter(Boolean).join(' · ')
  const answer = (headline: string, rows: string[] = []): EngineResult => {
    const limit = 10
    const more = rows.length > limit ? copy('Résultats affichés · {shown} sur {total}', { shown: limit, total: rows.length }) : ''
    return {
      content: [headline, ...rows.slice(0, limit).map(item => '• ' + item), more].filter(Boolean).join('\n'),
      citations: [], actions: [linkTo(intent)], contextUsed: [copy('Portefeuille')],
    }
  }
  if (!items.length) return answer(copy('Ce portefeuille ne contient aucune initiative.'))

  if (intent === 'cost') {
    const { totalSpent, totalPlanned } = forecastPortfolio(items)
    const gap = (p: Initiative) => p.budgetSpent - p.budgetPlanned
    const overruns = items.filter(p => gap(p) > 0).sort((a, b) => gap(b) - gap(a))
    const headline = row(copy('Dépenses') + ' ' + money(totalSpent), copy('Budget prévu') + ' ' + money(totalPlanned))
    return answer(headline + '\n' + (overruns.length
      ? row(copy('Dépassements de budget'), String(overruns.length))
      : copy('Aucun dépassement constaté.')), overruns.map(p => row(
        p.name, money(p.budgetSpent) + ' / ' + money(p.budgetPlanned), '+' + money(gap(p)), p.owner,
      )))
  }

  const open = items.filter(p => p.status !== 'completed')
  if (intent === 'risk') {
    if (!open.length) return answer(copy('Aucune initiative ouverte.'))
    const risks = open.filter(p => p.status === 'at-risk' || riskBand(p.riskScore) !== 'low')
      .sort((a, b) => b.riskScore - a.riskScore || b.impactScore - a.impactScore)
    return answer(row(copy('Statut à risque ou score d’au moins 45/100'), String(risks.length)),
      risks.map(p => row(p.name, copy(statuses[p.status]), copy('Risque') + ' ' + p.riskScore + '/100', p.owner)))
  }

  if (intent === 'week') {
    // ISO week. Outstanding work carried over from earlier weeks is also actionable.
    const sunday = today + (7 - new Date(today * 86_400_000).getUTCDay()) % 7
    const tasks: { due: number; line: string }[] = []
    function add(date: string, name: string, owner: string) {
      const due = calendarDay(date)
      if (due === null || due > sunday) return
      tasks.push({ due, line: row(day(date), due < today ? copy('En retard') : '', name, owner) })
    }
    for (const p of items) {
      if (p.status !== 'completed') add(p.dueDate, p.name, p.owner)
      for (const action of p.changePlan?.actions ?? []) {
        if (!action.done) add(action.dueDate, row(p.name, action.title), action.owner)
      }
    }
    return answer(row(copy('Échéances de la semaine et retards'), String(tasks.length)),
      tasks.sort((a, b) => a.due - b.due).map(t => t.line))
  }

  if (!open.length) return answer(copy('Aucune initiative ouverte.'))
  const deadline = (p: Initiative) => calendarDay(p.dueDate) ?? Infinity
  return answer(row(copy('Calendrier des initiatives'), String(open.length)),
    open.sort((a, b) => deadline(a) - deadline(b)).map(p =>
      row(day(p.dueDate), p.name, phaseText(p.phase, locale), percent.format(p.progress / 100), p.owner)))
}

function intentOf(prompt: string) {
  const p = prompt.toLowerCase()
  if (/diagram|mermaid|dependency map|dépendances|abhängigkeitskarte|图表|依赖关系图|架构图|依存関係図|ダイアグラム|フローチャート|диаграм|карт[ау] зависимост/.test(p)) return 'diagram'
  if (/roadmap|feuille de route|plan d[’']action|action plan|aktionsplan|fahrplan|路线图|行动计划|ロードマップ|行動計画|дорожн\S* карт|план действий/.test(p)) return 'roadmap'
  if (/sprint|velocity|vélocité|scrum|cette semaine|this week|dieser woche|本周|冲刺|迭代速率|今週|スプリント|ベロシティ|スクラム|спринт|этой недели/.test(p)) return 'week'
  if (/ris[kq]|risik|vulnerab|vulnérab|audit|schwachstell|风险|漏洞|审计|リスク|脆弱性|監査|риск|уязвим|аудит/.test(p)) return 'risk'
  if (/cost|coût|couts|cloud|budget|saving|économi|kosten|einspar|成本|预算|节省|云端|コスト|費用|予算|節約|クラウド|бюджет|расход|затрат|экономи|облак/.test(p)) return 'cost'
  return 'general'
}

/** Offline demo only. Never infer projects or figures from sample knowledge documents. */
export function generateAnswer(prompt: string, ctx: EngineContext = {}, items: Initiative[] = []): EngineResult {
  const locale = ctx.locale ?? 'fr'
  const copy: Copy = (key, values) => localize(locale, key, values)
  const intent = intentOf(prompt)
  if (intent !== 'general' && intent !== 'diagram') return portfolioAnswer(intent, items, locale)
  const citations = retrieve(prompt)
  const portfolio = ctx.portfolio
  const lines = [copy('Réponse de démonstration · IA non configurée')]
  if (intent === 'diagram') {
    lines.push(copy('Dans le studio Mermaid, sélectionnez « À partir des initiatives » pour cartographier les dépendances du portefeuille. Vous pouvez aussi demander une architecture de migration vers AWS.'))
  } else if (portfolio?.total) {
    const percent = new Intl.NumberFormat(locale, { style: 'percent', signDisplay: 'always' })
    lines.push(copy('Portefeuille · {total} initiatives, dont {risk} à risque. Indice de santé moyen de {health}. Écart prévu par rapport au budget initial de {variance}.', {
      total: portfolio.total, risk: portfolio.atRisk, health: portfolio.avgHealth,
      variance: portfolio.overrunPct == null ? copy('Non mesuré') : percent.format(portfolio.overrunPct / 100),
    }))
  } else if (portfolio) {
    lines.push(copy('Ce portefeuille ne contient aucune initiative.'))
  }
  return {
    content: lines.join('\n\n'), citations, actions: [linkTo(intent === 'diagram' ? 'diagram' : 'analytics')],
    contextUsed: [copy('Portefeuille'), ...citations.map(c => c.title)],
  }
}

/** Extractive preview in the demo. Avoid attributing unrelated portfolio figures to a document. */
export function generateAnswerWithAttachments(
  _prompt: string, attachments: { title: string; text: string }[], ctx: EngineContext = {}
): EngineResult {
  const locale = ctx.locale ?? 'fr'
  const summary = attachments.map(a => a.title + '\n' + summarizeDocument(a.text).slice(0, 1000))
  return {
    content: [localize(locale, 'Extraits des documents joints · IA non configurée'), ...summary].join('\n\n'),
    citations: [], contextUsed: attachments.map(a => a.title), actions: [],
  }
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

/** Preserve whitespace and bound the streaming time of long local summaries. */
export async function* streamAnswerText(content: string): AsyncGenerator<string> {
  const words = content.split(/(\s+)/u)
  const step = Math.max(2, 2 * Math.ceil(words.length / 180))
  let acc = ''
  for (let i = 0; i < words.length; i += step) {
    acc += words.slice(i, i + step).join('')
    yield acc
    if (i + step < words.length) await delay(22)
  }
}
