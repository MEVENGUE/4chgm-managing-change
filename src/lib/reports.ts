import type { Locale } from '../i18n/config'
import { localize } from '../i18n/messages'
import type { PlatformIntelligence } from '@/lib/intelligence'
import { forecastMethod } from './insights'
import { displayDate, dollars } from './portfolioDerived'

type Bar = {
  label: string
  value: string
  fraction: number | null
  color: string
  detail?: string
}

type ReportSection = {
  heading: string
  body: string
  chart?: { rows: Bar[]; note: string }
  copilot?: boolean
}

export type ExecutiveReport = {
  title: string
  generatedAt: string
  sections: ReportSection[]
}

// Generate the plain text equivalent from the same labelled values as the chart.
function chart(heading: string, rows: Bar[], note = ''): ReportSection {
  const lines = rows.map(r => [r.label, r.value, r.detail].filter(Boolean).join(' · '))
  return { heading, body: [...lines, note].filter(Boolean).join('\n'), chart: { rows, note } }
}

const colors = { blue: '#315ce8', gray: '#667d9e', red: '#d1334c', amber: '#c47909', teal: '#088574' }

function copilotReading(intel: PlatformIntelligence, locale: Locale) {
  const { forecast, risks, adoptionByProject } = intel
  const gap = forecast.projectedTotal - forecast.totalPlanned
  const spent = dollars(forecast.totalSpent, locale)
  const planned = dollars(forecast.totalPlanned, locale)
  const amount = dollars(Math.abs(gap), locale)
  const lines = []
  if (!forecast.totalPlanned) {
    lines.push(localize(locale, 'Le budget prévu est nul. Les dépenses de {spent} ne permettent pas de calculer un taux de consommation.', { spent }))
  } else if (gap > 0) {
    lines.push(localize(locale, 'Sur un budget de {planned}, {spent} ont été dépensés. Si le rythme actuel se maintient, le dépassement final est estimé à {amount}.', { planned, spent, amount }))
  } else if (gap < 0) {
    lines.push(localize(locale, 'Le coût final estimé reste inférieur au budget de {amount}. Confirmez les dépenses à venir avant de réaffecter ce montant.', { amount }))
  } else {
    lines.push(localize(locale, 'Le coût final estimé correspond au budget prévu de {planned}.', { planned }))
  }
  const highest = risks.topRisks[0]
  if (risks.high && highest) {
    lines.push(localize(locale, 'Le risque le plus élevé concerne « {name} » ({score}/100). Vérifiez les mesures de prévention avant le prochain jalon.', { name: highest.name, score: highest.score }))
  }
  const oldest = adoptionByProject.filter(r => r.oldestDue).sort((a,b) => (a.oldestDue ?? '').localeCompare(b.oldestDue ?? ''))[0]
  if (oldest?.oldestDue) {
    lines.push(localize(locale, 'La plus ancienne action en retard concerne « {name} ». Son échéance était le {date}.', { name: oldest.name, date: displayDate(oldest.oldestDue, locale) }))
  }
  if (adoptionByProject.some(p => p.missing || p.stale)) {
    lines.push(localize(locale, 'Des données d’usage manquent ou datent de plus de 28 jours. Actualisez-les avant de comparer les initiatives.'))
  }
  return lines.join('\n')
}

export function generateExecutiveReport(intel: PlatformIntelligence, orgName: string | undefined = undefined, locale: Locale = 'fr'): ExecutiveReport {
  const copy = (label: string) => localize(locale, label)
  const { forecast, risks, roadmap, adoptionByProject, recommendations, executiveSummary } = intel
  const gap = forecast.projectedTotal - forecast.totalPlanned
  const generatedAt = new Date().toLocaleString(locale)
  const sections: ReportSection[] = [{ heading: copy('Synthèse'), body: executiveSummary }]
  const percent = new Intl.NumberFormat(locale, { style: 'percent' })
  if (roadmap.length) {
    const max = Math.max(forecast.totalPlanned, forecast.totalSpent, forecast.projectedTotal)
    const moneyBar = (label: string, amount: number, color: string): Bar =>
      ({ label, value: dollars(amount, locale), fraction: max ? amount / max : 0, color })
    sections.push(
      { heading: copy('Lecture du copilote · Calcul local'), body: copilotReading(intel, locale), copilot: true },
      chart(copy('Situation financière'), [
        moneyBar(copy('Budget prévu'), forecast.totalPlanned, colors.gray),
        moneyBar(copy('Dépenses enregistrées'), forecast.totalSpent, forecast.totalSpent > forecast.totalPlanned ? colors.red : colors.blue),
        moneyBar(copy('Coût final estimé'), forecast.projectedTotal, gap > 0 ? colors.red : colors.teal),
      ], copy('Écart prévisionnel') + ' · ' + dollars(gap, locale) + '\n' + copy(forecastMethod)),
    )
    const open = risks.high + risks.medium + risks.low
    const riskBar = (label: string, n: number, color: string): Bar =>
      ({ label, value: n + ' / ' + open, fraction: n / open, color })
    const riskTitle = copy('Risques des initiatives ouvertes')
    sections.push(open ? chart(riskTitle, [
      riskBar(copy('Élevé · 70 à 100'), risks.high, colors.red),
      riskBar(copy('Modéré · 45 à 69'), risks.medium, colors.amber),
      riskBar(copy('Faible · 0 à 44'), risks.low, colors.teal),
    ], risks.topRisks.map(r => `• ${r.name} · ${r.score}/100 · ${r.owner || copy('Non attribuée')}`).join('\n'))
      : { heading: riskTitle, body: copy('Aucune initiative ouverte.') })
  }
  if (adoptionByProject.length) {
    sections.push(chart(copy('Adoption sur 28 jours'), adoptionByProject.map(row => {
        const dates = !row.firstDate || !row.lastDate ? null : row.firstDate === row.lastDate
          ? displayDate(row.lastDate, locale)
          : `${displayDate(row.firstDate, locale)} – ${displayDate(row.lastDate, locale)}`
        const detail = [
          row.measured && `${copy('Utilisateurs actifs')} ${row.active.toLocaleString(locale)}/${row.population.toLocaleString(locale)}`,
          `${copy('Groupes mesurés')} ${row.measured}/${row.groups}`,
          dates && `${copy('Dernières mesures')} ${dates}`,
          row.stale && `${copy('Mesures de plus de 28 jours')} ${row.stale}`,
          row.missing && `${copy('Groupes sans mesure d’usage')} ${row.missing}`,
          row.behind && `${copy('Groupes sous l’objectif')} ${row.behind}`,
          `${copy('Actions ouvertes')} ${row.openActions}`,
          row.overdueActions && `${copy('Actions en retard')} ${row.overdueActions}`,
        ].filter(Boolean).join(' · ')
        return {
          label: row.name, detail,
          value: row.percentage === null ? copy('Non mesuré') : percent.format(row.percentage / 100),
          fraction: row.percentage === null ? null : row.active / row.population,
          color: row.behind || row.stale ? colors.amber : colors.blue,
        }
      }), copy('Les dernières mesures peuvent dater de jours différents. Les groupes peuvent se recouper.')))
  }
  if (roadmap.length) {
    sections.push(
      chart(copy('Avancement moyen par phase'), roadmap.map(r => ({
        label: r.phase, value: percent.format(r.avgProgress / 100), fraction: r.avgProgress / 100,
        color: colors.blue, detail: r.initiatives.join(', '),
      }))),
      {
        heading: copy('Points prioritaires'),
        body: intel.insights.filter((i) => i.severity === 'high').map((i) => `• ${i.title} · ${i.detail}`).join('\n') || copy('Aucune alerte prioritaire détectée.'),
      },
    )
  }
  if (recommendations.length) sections.push({
    heading: copy('Actions proposées'),
    body: recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n'),
  })
  return { title: `${orgName ?? copy('Organisation')} · ${copy('Rapport de pilotage')}`, generatedAt, sections }
}

export function downloadReport(report: ExecutiveReport) {
  const content = [
    report.title, report.generatedAt, '',
    ...report.sections.flatMap((s) => [s.heading, '', s.body, '']),
    '4CHGM · Managing Change',
  ].join('\n')
  downloadBlob(new Blob(['\uFEFF', content], { type: 'text/plain;charset=utf-8' }), 'rapport.txt')
}

export function downloadBlob(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = `4chgm-${Date.now()}-${fileName}`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 30_000)
}

// Only write text nodes and numeric widths. Never insert project content as markup.
export function printReport(report: ExecutiveReport, locale: Locale = 'fr') {
  const frame = document.createElement('iframe')
  frame.title = localize(locale, 'Impression du rapport')
  frame.style.cssText = 'position:fixed;inset:0;width:0;height:0;border:0'
  document.body.append(frame)
  const doc = frame.contentDocument
  const target = frame.contentWindow
  if (!doc || !target) {
    frame.remove()
    throw new Error(localize(locale, 'Impression indisponible'))
  }
  const add = (tag: string, value = '', parent: HTMLElement = doc.body) => {
    const node = doc.createElement(tag)
    node.textContent = value
    parent.append(node)
    return node
  }
  doc.title = report.title
  doc.documentElement.lang = locale
  add('style', `
    @page{margin:16mm}
    body{font:10.5pt/1.5 sans-serif;color:#14203a;overflow-wrap:anywhere;print-color-adjust:exact;-webkit-print-color-adjust:exact}
    h1{font-size:20pt;line-height:1.2;margin-bottom:3pt} h1,h2{break-after:avoid}
    h2{font-size:13pt;margin:16pt 0 6pt;color:#1c46d3}
    p{margin:4pt 0;white-space:pre-wrap;orphans:2;widows:2}
    .copilot{border-left:3pt solid #315ce8;background:#f2f6ff;padding:8pt 12pt;break-inside:avoid}
    figure{margin:8pt 0;break-inside:avoid}
    figcaption{display:flex;justify-content:space-between;gap:12pt}
    figure div{margin:3pt 0;background:#e6ecf8;border-radius:4pt;overflow:hidden}
    figure span{display:block;border-top:5pt solid}
    small{color:#495972;font-size:9pt}
  `)
  add('h1', report.title)
  add('p', `4CHGM · ${report.generatedAt}`)
  for (const section of report.sections) {
    add('h2', section.heading)
    if (!section.chart) {
      const body = add('p', section.body)
      if (section.copilot) body.className = 'copilot'
      continue
    }
    for (const row of section.chart.rows) {
      const figure = add('figure')
      const caption = add('figcaption', row.label, figure)
      add('strong', row.value, caption)
      if (row.fraction !== null) {
        const track = add('div', '', figure)
        const bar = add('span', '', track)
        bar.style.width = row.fraction * 100 + '%'
        bar.style.borderColor = row.color
      }
      if (row.detail) add('small', row.detail, figure)
    }
    if (section.chart.note) add('p', section.chart.note)
  }
  const cleanup = () => frame.remove()
  target.addEventListener('afterprint', cleanup, { once: true })
  window.setTimeout(cleanup, 120_000)
  target.print()
}
