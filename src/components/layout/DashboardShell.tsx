'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useProjects } from '@/providers/ProjectsProvider'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useAuth } from '@/providers/AuthProvider'
import { loadPreferences } from '@/services/preferences/preferencesService'
import Sidebar from '@/components/layout/Sidebar'
import Topbar from '@/components/layout/Topbar'
import CommandPalette from '@/components/layout/CommandPalette'
import AmbientBackground from '@/components/layout/AmbientBackground'
import OnboardingBanner from '@/components/layout/OnboardingBanner'
import { ShellProvider } from '@/providers/ShellProvider'
import { CopilotProvider } from '@/providers/CopilotProvider'
import { ProjectsProvider } from '@/providers/ProjectsProvider'
import { IntelligenceProvider } from '@/providers/IntelligenceProvider'
import { DashboardLayoutProvider } from '@/providers/DashboardLayoutProvider'

function Workspace({ children }: { children: React.ReactNode }) {
  const { ready, error, reload, loading, mode, canEdit } = useProjects()
  const org = useOrganization()
  const path = usePathname()
  const { session } = useAuth()
  const needsData = !['projects', 'settings', 'team', 'knowledge', 'integrations', 'pipelines'].includes(path.split('/')[2])
  useEffect(() => {
    const apply = () => {
      const prefs = loadPreferences()
      document.documentElement.dataset.density = prefs.density
      document.documentElement.dataset.motion = prefs.animations ? 'auto' : 'off'
    }
    apply()
    window.addEventListener('4chgm:preferences', apply)
    return () => {
      window.removeEventListener('4chgm:preferences', apply)
      delete document.documentElement.dataset.density
      delete document.documentElement.dataset.motion
    }
  }, [])
  return (
    <>
      {mode === 'demo' ? (
        <p className="mb-5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-xs">
          Démonstration locale · Données d’exemple, enregistrées dans ce navigateur. Utilisez uniquement des données fictives.
        </p>
      ) : (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
          <span>{org.organization.name || session?.organizationName}</span><span>·</span>
          <span>{!canEdit ? 'Lecture seule' : session?.user.accessRole === 'owner' ? 'Propriétaire' : 'Éditeur'}</span>
          <button onClick={reload} disabled={loading} className="ml-auto underline">Actualiser le portefeuille</button>
        </div>
      )}
      {org.error && <p className="mb-4 text-sm" role="alert">{org.error} <button className="underline" onClick={() => location.reload()}>Recharger</button></p>}
      <OnboardingBanner />
      {needsData && !ready ? (
        <div role={error ? 'alert' : 'status'} className="glass-panel-strong rounded-2xl p-8">
          {error || 'Chargement du portefeuille…'}
          {error && <button className="ml-3 underline" onClick={reload}>Réessayer</button>}
        </div>
      ) : children}
    </>
  )
}

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <ShellProvider>
      <ProjectsProvider>
      <IntelligenceProvider>
      <DashboardLayoutProvider>
      <CopilotProvider>
      <div className="dashboard-layout relative flex h-screen min-h-screen w-full overflow-hidden text-[var(--text-primary)]">
        <AmbientBackground variant="subtle" />
        <Sidebar />
        <div className="relative z-10 flex min-h-0 flex-1 flex-col">
          <div className="relative z-50 shrink-0 overflow-visible">
            <Topbar />
          </div>
          <main className="dashboard-main min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            <Workspace>{children}</Workspace>
          </main>
        </div>
        <CommandPalette />
      </div>
      </CopilotProvider>
      </DashboardLayoutProvider>
      </IntelligenceProvider>
      </ProjectsProvider>
    </ShellProvider>
  )
}
