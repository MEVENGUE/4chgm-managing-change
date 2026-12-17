'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { CircleAlert, FlaskConical, LoaderCircle } from 'lucide-react'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useTranslation } from '@/i18n/I18nProvider'
import { loadPreferences } from '@/services/preferences/preferencesService'
import CookieConsent from '@/components/legal/CookieConsent'
import Sidebar from '@/components/layout/Sidebar'
import Topbar from '@/components/layout/Topbar'
import CommandPalette from '@/components/layout/CommandPalette'
import OnboardingBanner from '@/components/layout/OnboardingBanner'
import { ShellProvider } from '@/providers/ShellProvider'
import { CopilotProvider } from '@/providers/CopilotProvider'
import { ProjectsProvider, useProjects } from '@/providers/ProjectsProvider'
import { IntelligenceProvider } from '@/providers/IntelligenceProvider'
import { DashboardLayoutProvider } from '@/providers/DashboardLayoutProvider'

function Workspace({ children }: { children: React.ReactNode }) {
  const { ready, error, reload, mode } = useProjects()
  const org = useOrganization()
  const path = usePathname()
  const { locale, copy } = useTranslation()
  const main = useRef<HTMLElement>(null)
  const needsData = !['projects', 'settings', 'team', 'knowledge', 'integrations', 'pipelines'].includes(path.split('/')[2])

  useEffect(() => { main.current?.scrollTo(0, 0) }, [path])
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
    <main id="wc-main" ref={main} tabIndex={-1} className="dashboard-main min-h-0 flex-1 overflow-y-auto">
      {mode === 'demo' && (
        <p className="wc-demo">
          <FlaskConical size={15} aria-hidden />
          <span>
            <strong>{copy('Démonstration locale')}</strong>
            <span className="mx-2 opacity-60">·</span>
            {copy('Données enregistrées dans ce navigateur. Utilisez uniquement des données fictives.')}
          </span>
        </p>
      )}
      {org.error && (
        <p className="wc-demo" role="alert">
          <CircleAlert size={16} aria-hidden />{org.error}
          <button className="underline" onClick={() => location.reload()}>{copy('Recharger')}</button>
        </p>
      )}
      <OnboardingBanner />
      {needsData && !ready ? (
        <div role={error ? 'alert' : 'status'} className="glass-panel-strong flex flex-wrap items-center justify-center gap-3 rounded-2xl p-8 text-sm">
          {!error && <LoaderCircle size={18} className="animate-spin text-[var(--primary)]" aria-hidden />}
          {error || copy('Chargement du portefeuille…')}
          {error && <button className="underline" onClick={reload}>{copy('Réessayer')}</button>}
        </div>
      ) : children}
      <CookieConsent inWorkspace />
    </main>
  )
}

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const { copy } = useTranslation()
  return (
    <ShellProvider>
      <ProjectsProvider>
        <IntelligenceProvider>
          <DashboardLayoutProvider>
            <CopilotProvider>
              <div className="dashboard-layout wc-shell">
                <a href="#wc-main" className="wc-skip">{copy('Aller au contenu')}</a>
                <Sidebar />
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <Topbar />
                  <Workspace>{children}</Workspace>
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
