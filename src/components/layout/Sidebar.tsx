'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { NAV_ITEMS, isActiveRoute, type NavItem } from '@/lib/navigation'
import { useShell } from '@/providers/ShellProvider'
import { useOrganization } from '@/providers/OrganizationProvider'
import { canAccess } from '@/lib/rbac'
import { useTranslation } from '@/i18n/I18nProvider'
import LogoFull from '@/components/brand/LogoFull'
import { useProjects } from '@/providers/ProjectsProvider'
import { healthScore as initiativeHealth } from '@/types/projects'

const sections = [
  { fr: 'Pilotage', en: 'Overview', keys: ['dashboard', 'projects', 'roadmap', 'analytics', 'risksImpact', 'costForecast'] },
  { fr: 'Opérations', en: 'Operations', keys: ['transformation', 'scrumHub', 'devopsFlow', 'pipelines'] },
  { fr: 'Ressources', en: 'Resources', keys: ['aiCopilot', 'knowledge', 'mermaidStudio'] },
  { fr: 'Organisation', en: 'Organization', keys: ['teamCulture', 'integrations'] },
].map(({ fr, en, keys }) => ({
  fr, en, links: keys.map(key => NAV_ITEMS.find(item => item.key === 'nav.' + key)!),
}))
const settings = NAV_ITEMS.find(item => item.key === 'nav.settings')!

function SidebarContent({ collapsed, mobile = false }: { collapsed: boolean; mobile?: boolean }) {
  const pathname = usePathname()
  const { activeWorkspace } = useOrganization()
  const { t, locale } = useTranslation()
  const { toggleSidebar, setMobileOpen } = useShell()
  const { initiatives, ready } = useProjects()
  const healthScore = ready && initiatives.length
    ? Math.round(initiatives.reduce((sum, i) => sum + initiativeHealth(i), 0) / initiatives.length)
    : null
  const fr = locale === 'fr'
  const healthLabel = fr ? 'Santé du portefeuille' : 'Portfolio health'
  const toggleLabel = mobile ? (fr ? 'Fermer le menu' : 'Close menu') : collapsed
    ? (fr ? 'Développer le menu' : 'Expand sidebar') : (fr ? 'Réduire le menu' : 'Collapse sidebar')
  const ToggleIcon = mobile ? X : collapsed ? PanelLeftOpen : PanelLeftClose
  const close = () => { if (mobile) setMobileOpen(false) }

  function navLink(item: NavItem) {
    const active = isActiveRoute(pathname, item.href)
    const label = t(item.key)
    return (
      <Link
        href={item.href}
        key={item.href}
        aria-current={active ? 'page' : undefined}
        aria-label={label}
        title={label}
        onClick={close}
        className="wc-link"
        data-secondary={!canAccess(activeWorkspace.view, item.href)}
      >
        <item.icon size={17} strokeWidth={active ? 2 : 1.75} aria-hidden />
        {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
        {!collapsed && item.badge && <span className="wc-beta">{t('common.beta')}</span>}
      </Link>
    )
  }

  return (
    <>
      <div className="wc-brand">
        <Link href="/dashboard" aria-label="4CHGM" onClick={close}><LogoFull compact={collapsed} /></Link>
        <button
          type="button" className="wc-icon" aria-label={toggleLabel} title={toggleLabel}
          onClick={mobile ? close : toggleSidebar}
        >
          <ToggleIcon size={17} aria-hidden />
        </button>
      </div>
      <nav className="wc-nav" aria-label={t('common.navigate')}>
        {sections.map(section => (
          <div className="wc-group" key={section.en}>
            {!collapsed && <h2 className="wc-label">{fr ? section.fr : section.en}</h2>}
            {section.links.map(navLink)}
          </div>
        ))}
      </nav>
      <div className="wc-rail-footer">
        {healthScore !== null && (
          <Link className="wc-health" href="/dashboard/analytics" onClick={close}
            title={healthLabel + ' · ' + healthScore + '%'} aria-label={healthLabel + ' ' + healthScore + '%'}>
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
              <circle cx="16" cy="16" r="13" fill="none" stroke="var(--border-medium)" strokeWidth="3" />
              <circle cx="16" cy="16" r="13" pathLength="100" fill="none" stroke="currentColor"
                transform="rotate(-90 16 16)" strokeWidth="3" strokeDasharray={healthScore + ' 100'}
                strokeLinecap={healthScore ? 'round' : 'butt'} />
            </svg>
            {!collapsed && <><span>{healthLabel}</span><strong>{healthScore}%</strong></>}
          </Link>
        )}
        {navLink(settings)}
      </div>
    </>
  )
}

export default function Sidebar() {
  const { sidebarCollapsed, mobileOpen, setMobileOpen } = useShell()
  const { t } = useTranslation()
  const drawer = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const panel = drawer.current
    if (!panel) return
    if (!mobileOpen) { panel.close(); return }
    const desktop = window.matchMedia('(min-width: 1180px)')
    const sync = () => {
      if (desktop.matches) setMobileOpen(false)
      else if (!panel.open) panel.showModal()
    }
    sync()
    desktop.addEventListener('change', sync)
    return () => desktop.removeEventListener('change', sync)
  }, [mobileOpen, setMobileOpen])

  return (
    <>
      <aside className="wc-rail" data-collapsed={sidebarCollapsed}>
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>
      <dialog ref={drawer} id="wc-drawer" className="wc-drawer" aria-label={t('common.navigate')}
        onCancel={() => setMobileOpen(false)}
        onClick={event => { if (event.target === event.currentTarget) setMobileOpen(false) }}>
        {mobileOpen && <div className="wc-rail wc-mobile-rail"><SidebarContent collapsed={false} mobile /></div>}
      </dialog>
    </>
  )
}
