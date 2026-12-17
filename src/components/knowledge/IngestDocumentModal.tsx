'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useEffect, useRef, useState } from 'react'
import { Upload, X, FileText, Loader2 } from 'lucide-react'
import DataProcessingConsent from '@/components/legal/DataProcessingConsent'
import { hasDataConsent } from '@/lib/dataPolicy'
import { isApiEnabled } from '@/lib/apiClient'
import { useAuth } from '@/providers/AuthProvider'
import {
  checkDocument, MAX_DOCUMENT_BYTES, SERVER_FORMATS, TEXT_FORMATS, uploadDocumentToApi,
} from '@/services/documentsApi'
import { ingestDocument, readFileAsText } from '@/services/knowledge'

type Props = { open: boolean; onClose: () => void; onIngested: () => void }

export default function IngestDocumentModal({ open, onClose, onIngested }: Props) {
  const { user } = useAuth()
  const canEdit = user && (!isApiEnabled() || user.accessRole === 'owner' || user.accessRole === 'editor')
  return open && canEdit ? <ImportDialog onClose={onClose} onIngested={onIngested} /> : null
}

function ImportDialog({ onClose, onIngested }: Omit<Props, 'open'>) {
  const { copy } = useTranslation()
  const api = isApiEnabled()
  const formats = api ? SERVER_FORMATS : TEXT_FORMATS
  const ref = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const field = 'mt-1 w-full rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--primary)]'

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    if (!hasDataConsent()) {
      setError(copy('Acceptez la politique de traitement des données avant cet import.'))
      return
    }
    if (!file && (!title.trim() || !content.trim())) {
      setError(copy('Indiquez un titre et un contenu ou choisissez un fichier.'))
      return
    }
    if (!file && new Blob([content]).size > MAX_DOCUMENT_BYTES) {
      setError(copy('La note dépasse la limite de 4 Mo.'))
      return
    }

    setLoading(true)
    setError('')
    try {
      if (api) {
        const name = title.trim().replace(/[^\p{L}\p{N} _.-]/gu, '_')
        const upload = file ?? new File([content], name + '.txt', { type: 'text/plain' })
        const result = await uploadDocumentToApi(upload)
        if (!result) throw new Error(copy('Import indisponible.'))
      } else {
        const text = file ? await readFileAsText(file) : content
        if (!ref.current || !hasDataConsent()) return
        ingestDocument(file?.name ?? title.trim(), text, file ? copy('Fichier local') : copy('Note locale'))
      }
    } catch (reason) {
      const status = (reason as { status?: number } | null)?.status
      setError(status === 403 ? copy('Votre rôle ne permet pas cet import.')
        : status === 413 ? copy('Le fichier dépasse la limite de 4 Mo.')
        : status === 415 || status === 422 ? copy('Le serveur a refusé le format ou le contenu du document.')
        : !api && reason instanceof Error ? reason.message
        : copy('Import non confirmé. Vérifiez la liste des documents avant de réessayer.'))
      return
    } finally {
      setLoading(false)
    }
    onIngested()
    onClose()
  }

  return (
    <dialog
      ref={ref}
      aria-label={copy('Importer un document')}
      className="m-auto max-h-[92dvh] w-full max-w-[min(34rem,94vw)] overflow-auto rounded-3xl border border-[var(--border-medium)] bg-[var(--bg-base)] p-6 text-[var(--text-primary)] shadow-2xl backdrop:bg-[var(--bg-overlay)] backdrop:backdrop-blur-sm"
      onCancel={(event) => { event.preventDefault(); if (!loading) onClose() }}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{copy('Importer un document')}</h2>
        <button type="button" disabled={loading} onClick={onClose} aria-label={copy('Fermer')}><X className="h-5 w-5" /></button>
      </div>
      <p className="mb-3 text-xs leading-relaxed text-[var(--text-secondary)]">
        {api ? copy('Les membres de votre espace pourront consulter ce document.') : copy('Cette copie reste dans le stockage de votre navigateur.')}
      </p>
      <DataProcessingConsent compact />
      <form className="mt-4" onSubmit={submit} aria-busy={loading}>
        <fieldset className="min-w-0 space-y-3 text-sm" disabled={loading}>
          {file ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-medium)] p-3">
              <FileText className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 break-words">{file.name} · {Math.ceil(file.size / 1024)} {copy('Ko')}</span>
              <button type="button" className="text-xs text-[var(--text-secondary)]" onClick={() => { setFile(null); setError('') }}>{copy('Retirer')}</button>
            </div>
          ) : (
            <>
              <label className="block">
                {copy('Fichier')}
                <input
                  className={field}
                  type="file"
                  accept={formats.map((ext) => '.' + ext).join(',')}
                  onChange={(e) => {
                    const chosen = e.target.files?.[0]
                    if (!chosen) return
                    try {
                      checkDocument(chosen, formats)
                      setFile(chosen)
                      setError('')
                    } catch (reason) {
                      e.target.value = ''
                      setError(reason instanceof Error ? reason.message : copy('Fichier non accepté.'))
                    }
                  }}
                />
              </label>
              <p className="text-xs text-[var(--text-muted)]">{copy('4 Mo maximum ·')} {formats.join(', ')}</p>
              <p className="border-t border-[var(--border-medium)] pt-3 font-semibold">{copy('Ou rédiger une note')}</p>
              <label className="block">
                {copy('Titre')}
                <input className={field} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="block">
                {copy('Contenu')}
                <textarea className={field + ' min-h-28'} value={content} onChange={(e) => setContent(e.target.value)} />
              </label>
            </>
          )}
          {error && <p role="alert" className="text-xs text-[var(--danger)]">{error.startsWith('Choisissez un fichier au format ') ? copy('Choisissez un fichier au format {formats}.', {
            formats: error.slice('Choisissez un fichier au format '.length, -1),
          }) : copy(error)}</p>}
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-indigo)] py-2.5 font-semibold text-white disabled:opacity-50">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {file ? copy('Importer le fichier') : copy('Enregistrer la note')}
          </button>
        </fieldset>
      </form>
    </dialog>
  )
}
