'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useEffect, useMemo, useRef, useState } from 'react'
import { FileText, X } from 'lucide-react'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import { downloadBlob, downloadReport, generateExecutiveReport, printReport } from '@/lib/reports'
import { downloadExecutivePdfFromApi } from '@/services/exportsApi'

type Props = { open: boolean; onClose: () => void }

export default function ExecutiveReportModal({ open, onClose }: Props) {
  const { copy, locale } = useTranslation()
  const intel = useIntelligence()
  const { organization } = useOrganization()
  const { mode, ready } = useProjects()
  const dialog = useRef<HTMLDialogElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const name = organization.name || '4CHGM'
  const report = useMemo(() => open
    ? generateExecutiveReport(intel, mode === 'demo' ? `${name} · ${copy('Démonstration')}` : name, locale)
    : null, [intel, name, mode, open, copy, locale])

  useEffect(() => {
    if (!open || !ready || !dialog.current) return
    const node = dialog.current
    setError('')
    node.showModal()
    return () => node.close()
  }, [open, ready])

  async function exportFile(action: 'print' | 'text' | 'server') {
    if (!report || loading) return
    setError('')
    try {
      if (action === 'text') return downloadReport(report)
      if (action === 'print') return printReport(report, locale)
      setLoading(true)
      const blob = await downloadExecutivePdfFromApi()
      if (!blob || await blob.slice(0, 5).text() !== '%PDF-') throw new Error('PDF indisponible')
      if (dialog.current?.open) downloadBlob(blob, 'initiatives.pdf')
    } catch {
      setError(copy('Export impossible. Réessayez ou utilisez le format texte.'))
    } finally {
      setLoading(false)
    }
  }

  if (!ready || !report) return null
  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="report-title"
      className="m-auto w-[94vw] max-w-2xl overflow-hidden rounded-3xl border border-[var(--border-medium)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] backdrop:bg-black/60 backdrop:backdrop-blur-sm">
      <div className="glass-panel-strong flex max-h-[85dvh] flex-col rounded-3xl">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="min-w-0">
            <h2 className="break-words text-sm font-bold" id="report-title">{report.title}</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{copy('Généré le')} {report.generatedAt} {copy('depuis le portefeuille')}</p>
          </div>
          <button onClick={onClose} aria-label={copy('Fermer le rapport')} className="rounded-full p-2 hover:bg-[var(--bg-surface-hover)]"><X className="h-4 w-4" /></button>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-4">
          {report.sections.map((s) => (
            <section key={s.heading}>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">{s.heading}</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-secondary)]">{s.body}</p>
            </section>
          ))}
        </div>
        <footer className="flex flex-wrap gap-3 border-t border-[var(--border-subtle)] p-4 text-xs font-semibold">
          {error && <p role="alert" className="w-full text-[var(--danger)]">{error}</p>}
          <button disabled={loading} onClick={() => exportFile('print')} className="rounded-xl bg-[var(--primary)] px-4 py-3 text-white">{copy('Imprimer / PDF')}</button>
          <button disabled={loading} onClick={() => exportFile('text')} className="rounded-xl border border-[var(--border-medium)] px-4 py-3">{copy('Rapport TXT')}</button>
          {mode === 'api' && <button disabled={loading} onClick={() => exportFile('server')} className="rounded-xl border border-[var(--border-medium)] px-4 py-3">
            {loading ? copy('Préparation…') : copy('Liste des initiatives · PDF serveur')}
          </button>}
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
