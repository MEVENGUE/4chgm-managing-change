'use client'

import { useTranslation } from '@/i18n/I18nProvider'
import { useEffect, useState } from 'react'
import { useAuth } from '@/providers/AuthProvider'
import { refreshKnowledgeSources } from '@/services/knowledge'
import { Bot, History, BookOpen, MessagesSquare } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import AiCopilot from '@/components/ai/AiCopilot'
import ThreadSidebar from '@/components/ai/ThreadSidebar'
import KnowledgePanel from '@/components/ai/KnowledgePanel'

export default function AiPage() {
  const { session } = useAuth()
  const { locale } = useTranslation()
  const fr = locale === 'fr'
  const [pane, setPane] = useState('chat')
  const sections = [
    { id: 'chat', name: fr ? 'Discussion' : 'Chat', icon: MessagesSquare },
    { id: 'threads', name: fr ? 'Historique' : 'History', icon: History },
    { id: 'sources', name: fr ? 'Sources' : 'Sources', icon: BookOpen },
  ]
  useEffect(() => {
    if (session?.mode === 'api') void refreshKnowledgeSources(session.workspaceId).catch(() => undefined)
  }, [session])
  return (
    <div className="space-y-6">
      <PageHeader
        icon={Bot}
        title={fr ? 'Copilote IA' : 'AI Copilot'}
        subtitle={fr ? 'Retrouvez vos échanges et consultez les sources utilisées pour préparer vos décisions.' : 'Review your conversations and the sources behind your decisions.'}
      />
      <div className="copilot-area">
        <div className="copilot-modes">
          {sections.map(({ id, name, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={pane === id} onClick={() => setPane(id)}>
              <Icon size={16} aria-hidden />{name}
            </button>
          ))}
        </div>
        <div className="copilot-grid">
          <div className="copilot-history" data-active={pane === 'threads'}>
            <ThreadSidebar onChoose={() => setPane('chat')} />
          </div>
          <div className="copilot-conversation" data-active={pane === 'chat'}>
            <AiCopilot />
          </div>
          <div data-active={pane === 'sources'}>
            <KnowledgePanel onChoose={() => setPane('chat')} />
          </div>
        </div>
      </div>
    </div>
  )
}
