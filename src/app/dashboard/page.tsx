'use client'

import Link from 'next/link'
import { Building2, FolderPlus, Plus } from 'lucide-react'
import { useOrganization } from '@/providers/OrganizationProvider'
import type { WorkspaceView } from '@/lib/workspaces'
import { useTranslation } from '@/i18n/I18nProvider'
import ExecutiveView from '@/components/dashboard/views/ExecutiveView'
import EngineeringView from '@/components/dashboard/views/EngineeringView'
import TransformationView from '@/components/dashboard/views/TransformationView'
import FinanceView from '@/components/dashboard/views/FinanceView'
import { usePortfolioDashboard } from '@/hooks/usePortfolioDashboard'
import { useProjects } from '@/providers/ProjectsProvider'
import { GenerateReportButton } from '@/components/reports/ExecutiveReportModal'
import DashboardCustomizeBar from '@/components/dashboard/DashboardCustomizeBar'

const VIEW_KEYS: Record<WorkspaceView, string> = {
  executive: 'dashboard.executive',
  engineering: 'dashboard.engineering',
  transformation: 'dashboard.transformation',
  finance: 'dashboard.finance',
}

const FR_TITLES: Record<WorkspaceView, string> = {
  executive: 'Vue d’ensemble',
  engineering: 'Suivi des livraisons',
  transformation: 'Pilotage des transformations',
  finance: 'Pilotage financier',
}

function ViewHeader() {
  const { organization, activeWorkspace } = useOrganization()
  const { t, locale, copy } = useTranslation()
  const { canEdit } = useProjects()
  const executive = activeWorkspace.view === 'executive'

  return (
    <header className="pf-header">
      <div className="min-w-0">
        <h1>{locale === 'fr' ? FR_TITLES[activeWorkspace.view] : t(VIEW_KEYS[activeWorkspace.view])}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--text-secondary)]">
          <Building2 size={15} aria-hidden />
          <span className="break-words">{organization.onboarded ? organization.name : t('brand.name')}</span>
          <span aria-hidden>·</span>
          <span title={t('dashboard.roleBadge', { role: activeWorkspace.role })}>{activeWorkspace.name}</span>
        </div>
      </div>
      <div className="pf-actions">
        {executive && <DashboardCustomizeBar />}
        {executive && <GenerateReportButton />}
        {canEdit && <Link href="/dashboard/projects?new=1" className="pf-primary">
          <Plus size={16} aria-hidden />
          {copy('Nouvelle initiative')}
        </Link>}
      </div>
    </header>
  )
}

export default function DashboardPage() {
  const { copy } = useTranslation()
  const { activeWorkspace } = useOrganization()
  const { data, ready } = usePortfolioDashboard()
  const { canEdit } = useProjects()
  if (!ready) return (
    <div role="status" className="space-y-5 animate-pulse-soft">
      <span className="sr-only">{copy('Chargement du portefeuille…')}</span>
      <div className="skeleton h-12 w-56 rounded-xl" />
      <div className="pf-metrics">
        {[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
      </div>
      <div className="skeleton h-80 rounded-2xl" />
    </div>
  )
  return (
    <div className="pf-page space-y-5">
      <ViewHeader />
      {!data.initiatives.length && (
        <div className="pf-card flex items-start gap-4">
          <span className="pf-icon"><FolderPlus size={20} aria-hidden /></span>
          <div>
            <h2 className="pf-title">{copy('Aucune initiative dans ce portefeuille')}</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{copy('Les indicateurs apparaîtront dès la première initiative enregistrée.')}</p>
            {canEdit && <Link href="/dashboard/projects?new=1" className="pf-link mt-3">{copy('Créer une initiative →')}</Link>}
          </div>
        </div>
      )}
      {activeWorkspace.view === 'executive' && <ExecutiveView data={data} />}
      {activeWorkspace.view === 'engineering' && <EngineeringView data={data} />}
      {activeWorkspace.view === 'transformation' && <TransformationView data={data} />}
      {activeWorkspace.view === 'finance' && <FinanceView />}
    </div>
  )
}
