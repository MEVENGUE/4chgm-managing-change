'use client'

import { useMemo } from 'react'
import { buildDashboardFromPortfolio } from '@/lib/portfolioDashboard'
import { useIntelligence } from '@/providers/IntelligenceProvider'
import { useProjects } from '@/providers/ProjectsProvider'
import { localToday } from '@/lib/portfolioDerived'

export function usePortfolioDashboard() {
  const { initiatives, ready } = useProjects()
  const intel = useIntelligence()
  const today = localToday()
  const data = useMemo(() => buildDashboardFromPortfolio(initiatives, today), [initiatives, today])
  return { data, initiatives, intel, ready }
}
