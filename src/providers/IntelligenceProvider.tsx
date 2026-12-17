'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { createContext, useContext, useMemo } from 'react'
import { useProjects } from '@/providers/ProjectsProvider'
import { derivePlatformState, type PlatformIntelligence } from '@/lib/intelligence'

const IntelligenceContext = createContext<PlatformIntelligence | null>(null)

export function IntelligenceProvider({ children }: { children: React.ReactNode }) {
  const { locale } = useTranslation()
  const { initiatives } = useProjects()
  const state = useMemo(() => derivePlatformState(initiatives, undefined, locale), [initiatives, locale])
  return <IntelligenceContext.Provider value={state}>{children}</IntelligenceContext.Provider>
}

export function useIntelligence() {
  const ctx = useContext(IntelligenceContext)
  if (!ctx) throw new Error('useIntelligence must be used within IntelligenceProvider')
  return ctx
}
