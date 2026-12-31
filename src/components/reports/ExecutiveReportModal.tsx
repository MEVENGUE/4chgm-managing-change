'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Download, FileText, Sparkles, X } from 'lucide-react'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import { downloadBlob, downloadReport, generateExecutiveReport, printReport } from '@/lib/reports'
import { downloadExecutivePdfFromApi } from '@/services/exportsApi'
import { hasDataConsent } from '@/lib/dataPolicy'

type Props = { open: boolean; onClose: () => void }

export default function ExecutiveReportModal({ open, onClose }: Props) {
  const { copy, locale } = useTranslation()
  const intel = useIntelligence()
  const { organization } = useOrganization()
  const { mode, ready, canEdit } = useProjects()
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const [analysis, setAnalysis] = useState(false)
  const canOfferAnalysis = mode === 'api' && canEdit && intel.roadmap.length > 0
  const canRequestAnalysis = canOfferAnalysis && consent
  const name = organization.name || '4CHGM'
  const report = useMemo(() => open
    ? generateExecutiveReport(intel, mode === 'demo' ? `${name} · ${copy('Démonstration')}` : name, locale)
    : null, [intel, name, mode, open, copy, locale])

  useEffect(() => {
    if (!open || !ready || !dialog.current) return
    const node = dialog.current
    const syncConsent = () => {
      const current = hasDataConsent()
      setConsent(current)
      if (!current) setAnalysis(false)
    }
    syncConsent()
    window.addEventListener('storage', syncConsent)
    window.addEventListener('4chgm:consent', syncConsent)
    setAnalysis(false)
    setLoading(false)
    setError('')
    node.showModal()
    return () => {
      request.current?.abort()
      request.current = null
      window.removeEventListener('storage', syncConsent)
      window.removeEventListener('4chgm:consent', syncConsent)
      node.close()
    }
  }, [open, ready, canEdit])

  async function exportFile(action: 'print' | 'text' | 'server') {
    if (!report || loading) return
    setError('')
    const controller = new AbortController()
    try {
      if (action === 'text') return downloadReport(report)
      if (action === 'print') return printReport(report, locale)
      request.current = controller
      setLoading(true)
      const blob = await downloadExecutivePdfFromApi(locale, canRequestAnalysis && analysis, controller.signal)
      if (!blob || await blob.slice(0, 5).text() !== '%PDF-') throw new Error('PDF indisponible')
      if (!controller.signal.aborted && dialog.current?.open) downloadBlob(blob, 'rapport.pdf')
    } catch {
      if (!controller.signal.aborted) setError(copy('Export impossible. Réessayez ou utilisez le format texte.'))
    } finally {
      if (request.current === controller) {
        request.current = null
        setLoading(false)
      }
    }
  }

  if (!ready || !report) return null
  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="report-title"
      className="m-auto w-[94vw] max-w-3xl overflow-hidden rounded-3xl border border-[var(--border-medium)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] backdrop:bg-black/60 backdrop:backdrop-blur-sm">
      <div className="glass-panel-strong flex max-h-[90dvh] flex-col rounded-3xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="line-clamp-2 break-words text-base font-bold" title={report.title} id="report-title">{report.title}</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{copy('Généré le')} {report.generatedAt} {copy('depuis le portefeuille')}</p>
          </div>
          <button onClick={onClose} aria-label={copy('Fermer le rapport')} className="rounded-full p-2 hover:bg-[var(--bg-surface-hover)]"><X className="h-4 w-4" /></button>
        </header>
        <div className="chgm-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 [overflow-wrap:anywhere] sm:px-6" role="region" aria-labelledby="report-title" tabIndex={0}>
          {canOfferAnalysis && !consent && (
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {copy('Le commentaire IA est facultatif.')}{' '}
              <Link href="/dashboard/ai" prefetch={false} onClick={onClose} className="font-medium text-[var(--primary)] underline underline-offset-2">
                {copy('Gérer mon consentement dans Copilote IA')}
              </Link>
            </p>
          )}
          {canRequestAnalysis && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-medium)] p-3 text-xs leading-relaxed">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" checked={analysis}
                onChange={event => setAnalysis(event.target.checked)} disabled={loading} />
              <span>
                <strong className="block text-sm">{copy('Ajouter un commentaire IA au PDF')}</strong>
                <span className="text-[var(--text-secondary)]">{copy('Seuls les indicateurs agrégés sont transmis à OpenAI, sans noms ni notes. Si le service est indisponible, le PDF conserve la lecture locale.')}</span>
              </span>
            </label>
          )}
          {report.sections.map((s) => (
            <section key={s.heading} className={s.copilot ? 'rounded-xl border-l-4 border-[var(--primary)] bg-[var(--primary)]/[0.065] p-4' : ''}>
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                {s.copilot && <Sparkles aria-hidden size={16}/>}{s.heading}
              </h3>
              {s.chart && <figure aria-label={s.heading} className="mt-3 space-y-3 rounded-xl border border-[var(--border-medium)] p-4">
                {s.chart.rows.map((row, i) => <div key={i}>
                  <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-[13px]">
                    <span>{row.label}</span>
                    <strong className="tabular-nums">{row.value}</strong>
                  </div>
                  {row.fraction !== null && <div aria-hidden className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--border-medium)]">
                    <div className="h-full rounded-full" style={{ width: row.fraction * 100 + '%', backgroundColor: row.color }} />
                  </div>}
                  {row.detail && <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{row.detail}</p>}
                </div>)}
              </figure>}
              {(s.chart ? s.chart.note : s.body) && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">{s.chart?.note ?? s.body}</p>}
            </section>
          ))}
        </div>
        <footer className="flex shrink-0 flex-wrap gap-2 border-t border-[var(--border-subtle)] p-3 text-xs font-semibold">
          {error && <p role="alert" className="w-full text-[var(--danger)]">{error}</p>}
          {mode === 'api' && <button disabled={loading} aria-busy={loading} onClick={() => exportFile('server')} className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--primary)] px-3 py-3 text-white">
            <Download aria-hidden size={15}/>
            {loading ? copy('Préparation…') : canRequestAnalysis && analysis ? copy('PDF avec IA') : copy('Rapport PDF')}
          </button>}
          <button disabled={loading} onClick={() => exportFile('print')} className={mode === 'api' ? 'rounded-xl border border-[var(--border-medium)] px-3 py-3' : 'rounded-xl bg-[var(--primary)] px-3 py-3 text-white'}>{mode === 'api' ? copy('Imprimer') : copy('Imprimer / PDF')}</button>
          <button disabled={loading} onClick={() => exportFile('text')} className="rounded-xl border border-[var(--border-medium)] px-3 py-3">{copy('Rapport TXT')}</button>
        </footer>
      </div>
    </dialog>
  )
}

export function GenerateReportButton() {
  const { copy } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3 py-1.5 text-[11px] font-semibold">
        <FileText className="h-3.5 w-3.5 text-[var(--primary)]" />
        {copy('Rapport de pilotage')}
      </button>
      <ExecutiveReportModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}
