'use client'

import { useTranslation } from '@/i18n/I18nProvider'

import { useMemo } from 'react'
import { buildDashboardFromPortfolio } from '@/lib/portfolioDashboard'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import { localToday } from '@/lib/portfolioDerived'

export function usePortfolioDashboard() {
  const { locale } = useTranslation()
  const { initiatives, ready } = useProjects()
  const intel = useIntelligence()
  const today = localToday()
  const data = useMemo(() => buildDashboardFromPortfolio(initiatives, today, locale), [initiatives, today, locale])
  return { data, initiatives, intel, ready }
}
