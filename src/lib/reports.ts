import type { Locale } from '../i18n/config'
import { localize } from '../i18n/messages'
import type { PlatformIntelligence } from '@/lib/intelligence'
import { forecastMethod } from './insights'
import { displayDate, dollars } from './portfolioDerived'

export type ExecutiveReport = {
  title: string
  generatedAt: string
  sections: { heading: string; body: string }[]
}

export function generateExecutiveReport(intel: PlatformIntelligence, orgName: string | undefined = undefined, locale: Locale = 'fr'): ExecutiveReport {
  const copy = (label: string) => localize(locale, label)
  const { forecast, risks, roadmap, adoptionByProject, recommendations, executiveSummary } = intel
  const gap = forecast.projectedTotal - forecast.totalPlanned
  const generatedAt = new Date().toLocaleString(locale)
  const sections = [{ heading: copy('Synthèse'), body: executiveSummary }]
  if (adoptionByProject.length) {
    const percent = new Intl.NumberFormat(locale, { style: 'percent' })
    sections.push({
      heading: copy('Adoption sur 28 jours'),
      body: adoptionByProject.map(row => {
        const dates = row.firstDate === row.lastDate
          ? displayDate(row.lastDate, locale)
          : `${displayDate(row.firstDate, locale)} – ${displayDate(row.lastDate, locale)}`
        return [
          `• ${row.name} · ${percent.format(row.percentage / 100)}`,
          `${copy('Utilisateurs actifs')} ${row.active.toLocaleString(locale)}/${row.population.toLocaleString(locale)}`,
          `${copy('Groupes mesurés')} ${row.measured}/${row.groups}`,
          `${copy('Dernières mesures')} ${dates}`,
          `${copy('Actions ouvertes')} ${row.openActions}`,
        ].join(' · ')
      }).join('\n'),
    })
  }
  if (roadmap.length) {
    sections.push(
      {
        heading: copy('Situation financière'),
        body: [
          `${copy('Budget prévu')} · ${dollars(forecast.totalPlanned, locale)}`,
          `${copy('Dépenses enregistrées')} · ${dollars(forecast.totalSpent, locale)}`,
          `${copy('Coût final estimé')} · ${dollars(forecast.projectedTotal, locale)}`,
          `${copy('Écart prévisionnel')} · ${dollars(gap, locale)}`,
          copy(forecastMethod),
        ].join('\n'),
      },
      {
        heading: copy('Risques des initiatives ouvertes'),
        body: [
          `${copy('Élevé · 70 à 100')} · ${risks.high}     ${copy('Modéré · 45 à 69')} · ${risks.medium}     ${copy('Faible · 0 à 44')} · ${risks.low}`,
          ...risks.topRisks.map((r) => `• ${r.name} · ${r.score}/100 · ${r.owner}`),
        ].join('\n'),
      },
      {
        heading: copy('Avancement moyen par phase'),
        body: roadmap.map((r) => `${r.phase} · ${r.avgProgress} % · ${r.initiatives.join(', ')}`).join('\n'),
      },
      {
        heading: copy('Points prioritaires'),
        body: intel.insights.filter((i) => i.severity === 'high').map((i) => `• ${i.title} — ${i.detail}`).join('\n') || copy('Aucune alerte prioritaire détectée.'),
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

// Le document d'impression contient uniquement les données affichées, sous forme de texte.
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
  const add = (tag: string, value: string) => {
    const node = doc.createElement(tag)
    node.textContent = value
    doc.body.append(node)
  }
  doc.title = report.title
  doc.documentElement.lang = locale
  add('style', '@page {margin:20mm} body{font:11pt/1.5 sans-serif;color:#14203a} h1{font-size:20pt} h2{color:#5739b5;font-size:13pt;break-after:avoid} p{white-space:pre-wrap;overflow-wrap:anywhere}')
  add('h1', report.title)
  add('p', `4CHGM · ${report.generatedAt}`)
  for (const section of report.sections) {
    add('h2', section.heading)
    add('p', section.body)
  }
  const cleanup = () => frame.remove()
  target.addEventListener('afterprint', cleanup, { once: true })
  window.setTimeout(cleanup, 120_000)
  target.print()
}
