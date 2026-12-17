'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useEffect, useState } from 'react'
import { ArrowUpRight, Database, FileText, Boxes, BarChart3, StickyNote, BookOpen } from 'lucide-react'
import { getAllSources, KNOWLEDGE_UPDATED_EVENT, type KnowledgeSource } from '@/services/knowledge'
import { useAuth } from '@/providers/AuthProvider'
import { useCopilot } from '@/providers/CopilotProvider'

const TYPE_ICON = {
  document: FileText,
  connector: Boxes,
  report: BarChart3,
  note: StickyNote,
  playbook: BookOpen,
}

const QUESTIONS = [
  'Quelles décisions les documents mentionnent-ils ? Cite les sources disponibles.',
  'Quels risques sont documentés et lesquels restent à confirmer ?',
  'Quelles actions ont un responsable et une échéance explicites ?',
]

export default function KnowledgePanel({ onChoose }: { onChoose?: () => void }) {
  const { copy } = useTranslation()
  const { session } = useAuth()
  const { sendMessage, ready, streaming } = useCopilot()
  const [sources, setSources] = useState<KnowledgeSource[]>([])

  useEffect(() => {
    const refresh = () => setSources(getAllSources())
    refresh()
    window.addEventListener(KNOWLEDGE_UPDATED_EVENT, refresh)
    return () => window.removeEventListener(KNOWLEDGE_UPDATED_EVENT, refresh)
  }, [])

  return (
    <div className="space-y-6">
      <div className="glass-panel-strong rounded-3xl p-5">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-[var(--primary)]" />
          <p className="section-title">{copy('Sources disponibles')}</p>
          <span className="ml-auto text-xs font-semibold text-[var(--text-muted)]">{sources.length}</span>
        </div>
        <div className="mt-4 space-y-2">
          {!sources.length && <p className="text-xs text-[var(--text-muted)]">{copy('Aucune source à afficher.')}</p>}
          {sources.slice(0, 6).map((s) => {
            const Icon = TYPE_ICON[s.type]
            return (
              <div key={s.id} className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface-strong)]">
                  <Icon className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[var(--text-primary)]">{s.status || s.canDelete ? s.title : copy(s.title)}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">{s.origin} · {s.status === 'indexed' ? copy('Indexé') : s.canDelete ? copy('Local') : copy('Exemple')}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="glass-panel-strong rounded-3xl p-5">
        <p className="section-title">{copy('Questions à poser')}</p>
        <div className="mt-4 space-y-2.5">
          {QUESTIONS.map(q => copy(q)).map((question) => (
            <button
              type="button"
              key={question}
              disabled={!ready || streaming || session?.user.accessRole === 'viewer'}
              onClick={() => { onChoose?.(); void sendMessage(question) }}
              className="flex w-full items-start justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-left text-xs leading-relaxed text-[var(--text-primary)] transition hover:border-[var(--border-medium)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {question}
              <ArrowUpRight aria-hidden="true" size={15} className="shrink-0 text-[var(--primary)]" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
