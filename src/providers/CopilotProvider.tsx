'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import {
  generateAnswer,
  generateAnswerWithAttachments,
  portfolioAnswer,
  portfolioContext,
  portfolioShortcut,
  streamAnswerText,
  type EngineContext,
  type EngineResult,
} from '@/services/ai'
import { chatRagWithApi } from '@/services/copilotApi'
import { scopedKey } from '@/services/auth/tokenService'
import { isApiEnabled, apiGet, apiDelete } from '@/lib/apiClient'
import { hasDataConsent } from '@/lib/dataPolicy'
import type { AiThread, AiMessage, ChatAttachment } from '@/types/copilot'

const STORAGE_KEY = '4chgm-copilot'
const MAX_ATTACHMENTS = 3

function welcomeThread(): AiThread {
  const now = new Date().toISOString()
  return {
    id: `t-${Date.now()}`,
    title: 'New conversation',
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: 'm-welcome',
        role: 'assistant',
        content:
          'Bonjour — je suis votre copilot 4CHGM. Importez un document (📎), posez vos questions en continu : résumé, risques, plan d\'action… Le document reste actif dans la conversation.',
        timestamp: now,
      },
    ],
    attachments: [],
  }
}

type CopilotContextValue = {
  ready: boolean
  error: string
  threads: AiThread[]
  activeThreadId: string
  activeThread: AiThread
  attachments: ChatAttachment[]
  streaming: boolean
  newThread: () => void
  selectThread: (id: string) => void
  deleteThread: (id: string) => void
  attachDocument: (att: Omit<ChatAttachment, 'id' | 'uploadedAt'>) => void
  removeAttachment: (id: string) => void
  clearAttachments: () => void
  sendMessage: (text: string) => Promise<void>
  sendDocument: (title: string, text: string) => Promise<void>
}

const CopilotContext = createContext<CopilotContextValue | null>(null)

export function CopilotProvider({ children }: { children: React.ReactNode }) {
  const { copy, locale } = useTranslation()
  const { organization, activeWorkspace } = useOrganization()
  const { initiatives, ready: projectsReady, loading: projectsLoading } = useProjects()
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [threads, setThreads] = useState<AiThread[]>([])
  const [activeThreadId, setActiveThreadId] = useState('')
  const [streaming, setStreaming] = useState(false)
  const persistRef = useRef<AiThread[]>([])

  useEffect(() => {
    if (isApiEnabled()) {
      let alive = true
      type ServerThread = Omit<AiThread, 'messages'> & { messages: (AiMessage & {createdAt: string})[] }
      apiGet<ServerThread[]>('/api/v1/copilot/threads').then(rows => {
        if (!alive) return
        const conversations: AiThread[] = rows.map(row => ({
          ...row, attachments: [], messages: row.messages.map(m => ({ ...m, timestamp: m.createdAt })),
        }))
        if (!conversations.length) conversations.push(welcomeThread())
        setThreads(conversations)
        setActiveThreadId(conversations[0].id)
        setReady(true)
      }).catch(() => {
        if (!alive) return
        setError('Historique indisponible. Rechargez la page pour réessayer.')
        const initial = welcomeThread()
        setThreads([initial])
        setActiveThreadId(initial.id)
        setReady(true)
      })
      return () => { alive = false }
    }
    let loaded: AiThread[] = []
    try {
      const raw = localStorage.getItem(scopedKey(STORAGE_KEY))
      if (raw) loaded = JSON.parse(raw) as AiThread[]
    } catch {
      /* ignore */
    }
    loaded = loaded.map((t) => ({ ...t, attachments: t.attachments ?? [] }))
    if (loaded.length === 0) loaded = [welcomeThread()]
    setThreads(loaded)
    setActiveThreadId(loaded[0].id)
    persistRef.current = loaded
    setReady(true)
  }, [])

  const persist = useCallback((next: AiThread[]) => {
    if (isApiEnabled()) return
    persistRef.current = next
    try {
      localStorage.setItem(scopedKey(STORAGE_KEY), JSON.stringify(next.slice(0, 30)))
    } catch {
      /* ignore */
    }
  }, [])

  const ctx: EngineContext = useMemo(() => {
    return {
      locale,
      orgName: organization.onboarded ? organization.name : undefined,
      industry: organization.industry,
      goals: organization.goals,
      workspace: activeWorkspace?.name,
      role: activeWorkspace?.role,
      portfolio: projectsReady ? portfolioContext(initiatives) : undefined,
    }
  }, [organization, activeWorkspace, initiatives, projectsReady, locale])

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? welcomeThread(),
    [threads, activeThreadId]
  )

  const attachments = activeThread.attachments ?? []

  const updateThread = useCallback(
    (threadId: string, updater: (t: AiThread) => AiThread, save = false) => {
      setThreads((prev) => {
        const next = prev.map((t) => (t.id === threadId ? updater(t) : t))
        if (save) persist(next)
        return next
      })
    },
    [persist]
  )

  const attachDocument = useCallback(
    (att: Omit<ChatAttachment, 'id' | 'uploadedAt'>) => {
      if (!hasDataConsent()) return
      const item: ChatAttachment = {
        ...att,
        id: `att-${Date.now()}`,
        uploadedAt: new Date().toISOString(),
      }
      updateThread(
        activeThreadId,
        (t) => ({
          ...t,
          attachments: [...(t.attachments ?? []).filter((a) => a.fileName !== item.fileName), item].slice(-MAX_ATTACHMENTS),
        }),
        true
      )
      return item
    },
    [activeThreadId, updateThread]
  )

  const removeAttachment = useCallback(
    (id: string) => {
      updateThread(activeThreadId, (t) => ({ ...t, attachments: (t.attachments ?? []).filter((a) => a.id !== id) }), true)
    },
    [activeThreadId, updateThread]
  )

  const clearAttachments = useCallback(() => {
    updateThread(activeThreadId, (t) => ({ ...t, attachments: [] }), true)
  }, [activeThreadId, updateThread])

  const runStreamFromApi = useCallback(
    async (threadId: string, userMsg: AiMessage, prompt: string, attachments: ChatAttachment[]) => {
      if (!hasDataConsent()) {
        setError('Confirmez le traitement des données avant d’utiliser le copilote.')
        return
      }
      setError('')
      setStreaming(true)
      updateThread(threadId, t => ({ ...t, messages: [...t.messages, userMsg] }))
      try {
        const response = await chatRagWithApi(prompt, ctx, threadId.startsWith('t-') ? undefined : threadId, attachments)
        if (!response?.content) throw new Error('Aucune réponse du copilote. Réessayez dans quelques instants.')
        const answer: AiMessage = {
          id: response.messageId, role: 'assistant', timestamp: new Date().toISOString(),
          content: response.mock ? copy('IA non configurée. Aucune analyse IA effectuée. Les raccourcis du portefeuille restent disponibles.') : response.content,
          actions: response.actions,
          citations: response.mock ? [] : response.citations,
          contextUsed: response.mock ? [] : response.contextUsed,
        }
        updateThread(threadId, t => ({
          ...t, id: response.threadId, title: threadId.startsWith('t-') ? prompt.slice(0, 64) : t.title,
          updatedAt: answer.timestamp, messages: [...t.messages, answer],
        }))
        setActiveThreadId(old => old === threadId ? response.threadId : old)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Le copilote est indisponible.')
      } finally {
        setStreaming(false)
      }
    },
    [ctx, updateThread, copy]
  )

  const runStream = useCallback(
    async (threadId: string, userMsg: AiMessage, result: EngineResult) => {
      updateThread(threadId, (t) => ({
        ...t,
        title: t.messages.filter((m) => m.role === 'user').length === 0 ? userMsg.content.slice(0, 40) : t.title,
        updatedAt: new Date().toISOString(),
        messages: [...t.messages, userMsg],
      }))
      setStreaming(true)
      const assistantId = `a-${Date.now()}`
      let appended = false
      for await (const partial of streamAnswerText(result.content)) {
        if (!appended) {
          appended = true
          updateThread(threadId, (t) => ({
            ...t,
            messages: [...t.messages, { id: assistantId, role: 'assistant', content: partial, timestamp: new Date().toISOString() }],
          }))
        } else {
          updateThread(threadId, (t) => ({
            ...t,
            messages: t.messages.map((m) => (m.id === assistantId ? { ...m, content: partial } : m)),
          }))
        }
      }
      updateThread(
        threadId,
        (t) => ({
          ...t,
          updatedAt: new Date().toISOString(),
          messages: t.messages.map((m) =>
            m.id === assistantId
              ? { ...m, citations: result.citations, actions: result.actions, artifact: result.artifact, contextUsed: result.contextUsed }
              : m
          ),
        }),
        true
      )
      setStreaming(false)
    },
    [updateThread]
  )

  const sendMessage = useCallback(
    async (text: string, added?: ChatAttachment) => {
      const value = text.trim()
      const threadAttachments = added
        ? [...attachments.filter(a => a.fileName !== added.fileName), added].slice(-MAX_ATTACHMENTS)
        : attachments
      if (threadAttachments.length && !hasDataConsent()) {
        setError('Confirmez le traitement des documents avant de continuer.')
        return
      }
      if ((!value && threadAttachments.length === 0) || streaming || !activeThreadId) return

      const displayContent = value || copy('Analyse le(s) document(s) joint(s) : {documents}', { documents: threadAttachments.map(a => a.title).join(', ') })
      const prompt = value || copy('Analyse les documents joints. Résume les points clés, les risques et propose des actions.')

      const userMsg: AiMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: displayContent,
        timestamp: new Date().toISOString(),
        attachments: threadAttachments.length ? [...threadAttachments] : undefined,
      }

      // The four portfolio shortcuts work locally, without sending project data or
      // storing the results in the server thread. Attachments always take precedence.
      const shortcut = threadAttachments.length ? undefined : portfolioShortcut(prompt, locale)
      if (shortcut || (!isApiEnabled() && !threadAttachments.length)) {
        if (!projectsReady) {
          setError(projectsLoading ? 'Chargement du portefeuille…' : 'Portefeuille indisponible.')
          return
        }
        setError('')
        const result = shortcut ? portfolioAnswer(shortcut, initiatives, locale) : generateAnswer(prompt, ctx, initiatives)
        if (isApiEnabled()) result.contextUsed = [copy('Calcul local · hors historique serveur')]
        await runStream(activeThreadId, userMsg, result)
        return
      }
      if (isApiEnabled()) {
        await runStreamFromApi(activeThreadId, userMsg, prompt, threadAttachments)
        return
      }
      setError('')
      const result = generateAnswerWithAttachments(prompt, threadAttachments, ctx)
      await runStream(activeThreadId, userMsg, result)
    },
    [streaming, activeThreadId, attachments, ctx, runStream, runStreamFromApi, copy, initiatives, projectsReady, projectsLoading, locale]
  )

  const sendDocument = useCallback(
    async (title: string, docText: string) => {
      const value = docText.trim()
      if (!value || streaming || !activeThreadId) return
      if (!hasDataConsent()) return
      const added = attachDocument({
        title: title || 'Document',
        fileName: title || 'document.txt',
        text: value,
        wordCount: value.split(/\s+/).length,
      })
      if (added) await sendMessage(copy('Résume ce document et identifie les risques et actions prioritaires.'), added)
    },
    [streaming, activeThreadId, attachDocument, sendMessage, copy]
  )

  const newThread = useCallback(() => {
    const t = welcomeThread()
    setThreads((prev) => {
      const next = [t, ...prev]
      persist(next)
      return next
    })
    setActiveThreadId(t.id)
  }, [persist])

  const selectThread = useCallback((id: string) => setActiveThreadId(id), [])

  const deleteThread = useCallback(
    async (id: string) => {
      if (streaming || !window.confirm(copy('Supprimer cette conversation et ses messages ?'))) return
      if (isApiEnabled() && !id.startsWith('t-')) {
        try {
          await apiDelete('/api/v1/copilot/threads/' + encodeURIComponent(id))
        } catch {
          setError('La suppression de la conversation a échoué.')
          return
        }
      }
      setThreads((prev) => {
        const filtered = prev.filter((t) => t.id !== id)
        const next = filtered.length ? filtered : [welcomeThread()]
        persist(next)
        setActiveThreadId((cur) => (cur === id ? next[0].id : cur))
        return next
      })
    },
    [persist, streaming, copy]
  )

  const value = useMemo(
    () => ({
      ready,
      error,
      threads,
      activeThreadId,
      activeThread,
      attachments,
      streaming,
      newThread,
      selectThread,
      deleteThread,
      attachDocument,
      removeAttachment,
      clearAttachments,
      sendMessage,
      sendDocument,
    }),
    [
      ready,
      error,
      threads,
      activeThreadId,
      activeThread,
      attachments,
      streaming,
      newThread,
      selectThread,
      deleteThread,
      attachDocument,
      removeAttachment,
      clearAttachments,
      sendMessage,
      sendDocument,
    ]
  )

  return <CopilotContext.Provider value={value}>{children}</CopilotContext.Provider>
}

export function useCopilot() {
  const ctx = useContext(CopilotContext)
  if (!ctx) throw new Error('useCopilot must be used within CopilotProvider')
  return ctx
}
