'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Bell, Search, Sun, Moon, FolderKanban, CalendarDays, ChevronDown, ChevronsUpDown,
  Check, Layers, User, Settings, LogOut, Menu, RefreshCw, Globe, BellOff,
} from 'lucide-react'
import { loadPreferences } from '@/services/preferences/preferencesService'
import { useProjects } from '@/providers/ProjectsProvider'
import { useTheme } from '@/providers/ThemeProvider'
import { useShell } from '@/providers/ShellProvider'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useAuth } from '@/providers/AuthProvider'
import { useTranslation } from '@/i18n/I18nProvider'
import { LOCALES, LOCALE_LABELS } from '@/i18n/config'
import { displayName } from '@/services/user/userService'
import { useIntelligence } from '@/providers/IntelligenceProvider'

type Popover = 'workspace' | 'profile' | 'language' | 'notifications'

export default function Topbar() {
  const { theme, toggleTheme } = useTheme()
  const { setCommandPaletteOpen, commandPaletteOpen, mobileOpen, setMobileOpen } = useShell()
  const { organization, workspaces, activeWorkspace, setActiveWorkspace } = useOrganization()
  const { user, session, logout } = useAuth()
  const { ready, canEdit, reload, loading, mode } = useProjects()
  const { t, locale, setLocale } = useTranslation()
  const fr = locale === 'fr'
  const intel = useIntelligence()
  const [prefs, setPrefs] = useState(loadPreferences)
  const [open, setOpen] = useState<Popover | null>(null)
  const [shortcut, setShortcut] = useState('Ctrl K')
  const header = useRef<HTMLElement>(null)
  const path = usePathname()

  useEffect(() => {
    if (/Mac|iPad|iPhone/.test(navigator.platform)) setShortcut('⌘ K')
    const apply = () => setPrefs(loadPreferences())
    window.addEventListener('4chgm:preferences', apply)
    return () => window.removeEventListener('4chgm:preferences', apply)
  }, [])

  useEffect(() => { setOpen(null) }, [path, commandPaletteOpen, mobileOpen])

  useEffect(() => {
    if (!open) return
    const scope = header.current?.querySelector('[data-popover="' + open + '"]')
    const outside = (event: Event) => {
      if (!scope?.contains(event.target as Node)) setOpen(null)
    }
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(null)
        scope?.querySelector('button')?.focus()
      }
      if (!scope || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
      const options = Array.from(scope.querySelectorAll<HTMLElement>('.wc-popover a, .wc-popover button'))
      if (!options.length) return
      event.preventDefault()
      const current = options.indexOf(document.activeElement as HTMLElement)
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1
        : event.key === 'ArrowDown' ? (current + 1) % options.length
        : current <= 0 ? options.length - 1 : current - 1
      options[next]?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', keys)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', keys)
    }
  }, [open])

  const trigger = (menu: Popover) => ({
    type: 'button' as const,
    'aria-expanded': open === menu,
    'aria-controls': open === menu ? 'wc-' + menu : undefined,
    onClick: () => setOpen(current => current === menu ? null : menu),
  })
  const close = () => setOpen(null)
  const notifications = ready
    ? intel.notifications.filter(n => n.source === 'risk' ? prefs.notifications.riskAlerts : prefs.notifications.projectAlerts).slice(0, 5)
    : []
  const urgent = notifications.filter(n => n.severity !== 'low').length
  const orgName = organization.name || session?.organizationName || t('common.personalWorkspace')
  const name = user ? displayName(user) : (fr ? 'Invité' : 'Guest')
  const initials = ((user?.firstName[0] ?? '') + (user?.lastName[0] ?? '')).toUpperCase() || name[0]
  const access = !canEdit ? (fr ? 'Lecture seule' : 'Read only')
    : user?.accessRole === 'owner' ? (fr ? 'Propriétaire' : 'Owner') : (fr ? 'Éditeur' : 'Editor')
  const refresh = fr ? 'Actualiser le portefeuille' : 'Refresh portfolio'

  return (
    <header className="wc-topbar" ref={header}>
      <button className="wc-icon wc-hamburger" aria-label={fr ? 'Ouvrir le menu' : 'Open menu'}
        aria-controls="wc-drawer" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>
        <Menu size={20} aria-hidden />
      </button>
      <div className="wc-picker" data-popover="workspace">
        <button {...trigger('workspace')} className="wc-switch" title={t('common.workspaces')}>
          <span className="wc-box"><Layers size={17} aria-hidden /></span>
          <span className="min-w-0 text-left">
            <span className="block truncate text-[11px] font-medium text-[var(--text-muted)]">{orgName}</span>
            <span className="block truncate text-[13px] font-semibold">{activeWorkspace.name}</span>
          </span>
          <ChevronsUpDown className="shrink-0 text-[var(--text-muted)]" size={15} aria-hidden />
        </button>
        {open === 'workspace' && (
          <div className="wc-popover wc-workspaces" id="wc-workspace">
            <p className="wc-label">{t('common.workspaces')}</p>
            {workspaces.map(ws => (
              <button key={ws.id} className="wc-option" aria-pressed={ws.id === activeWorkspace.id}
                onClick={() => { setActiveWorkspace(ws.id); close() }}>
                <span className="wc-swatch" style={{ backgroundColor: ws.accent }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{ws.name}</span>
                  <span className="block truncate text-xs text-[var(--text-muted)]">{ws.department} · {ws.role}</span>
                </span>
                {ws.id === activeWorkspace.id && <Check size={16} aria-hidden />}
              </button>
            ))}
            {(!user?.accessRole || user.accessRole === 'owner') && (
              <div className="wc-rule">
                <Link href="/onboarding" onClick={close} className="wc-option">
                  <Settings size={16} aria-hidden />
                  {organization.onboarded ? t('common.reconfigureOrg') : t('common.completeSetup')}
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
      <button className="wc-search" aria-label={t('common.search')} aria-keyshortcuts="Control+k Meta+k"
        aria-haspopup="dialog" title={t('commandPalette.placeholder')} onClick={() => setCommandPaletteOpen(true)}>
        <Search size={17} aria-hidden />
        <span className="truncate">{t('commandPalette.placeholder')}</span>
        <kbd>{shortcut}</kbd>
      </button>

      <div className="wc-controls">
        <Link href="/dashboard/projects" className="wc-icon wc-shortcut" aria-label={t('nav.projects')} title={t('nav.projects')}>
          <FolderKanban size={18} aria-hidden />
        </Link>
        <Link href="/dashboard/roadmap" className="wc-icon wc-shortcut" aria-label={t('nav.roadmap')} title={t('nav.roadmap')}>
          <CalendarDays size={18} aria-hidden />
        </Link>
        {mode === 'api' && (
          <button onClick={reload} disabled={loading} className="wc-icon wc-refresh" title={refresh} aria-label={refresh}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden />
          </button>
        )}
        <div data-popover="language">
          <button {...trigger('language')} className="wc-icon wc-lang" aria-label={t('common.language')} title={t('common.language')}>
            <Globe size={16} aria-hidden /><span>{locale}</span>
          </button>
          {open === 'language' && (
            <div className="wc-popover wc-languages" id="wc-language">
              <p className="wc-label">{t('common.language')}</p>
              {LOCALES.map(language => (
                <button key={language} className="wc-option" aria-pressed={locale === language}
                  onClick={() => { setLocale(language); close() }}>
                  <span lang={language} className="flex-1">{LOCALE_LABELS[language]}</span>
                  {locale === language && <Check size={15} aria-hidden />}
                </button>
              ))}
            </div>
          )}
        </div>
        <button onClick={toggleTheme} className="wc-icon wc-theme" aria-label={t('topbar.toggleTheme')} title={t('topbar.toggleTheme')}>
          {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
        <div data-popover="notifications">
          <button {...trigger('notifications')} className="wc-icon relative"
            aria-label={t('common.notifications') + (urgent ? ' (' + urgent + ')' : '')} title={t('common.notifications')}>
            <Bell size={18} aria-hidden />
            {urgent > 0 && <span className="wc-count">{urgent}</span>}
          </button>
          {open === 'notifications' && (
            <div className="wc-popover wc-alerts" id="wc-notifications">
              <p className="wc-label">{t('common.notifications')}</p>
              {notifications.length === 0 && (
                <div className="px-3 py-5 text-center text-sm text-[var(--text-muted)]">
                  <BellOff size={20} className="mx-auto mb-2" aria-hidden />
                  {ready ? (fr ? 'Aucune alerte à afficher.' : 'No notifications.') : (fr ? 'Portefeuille indisponible.' : 'Portfolio unavailable.')}
                </div>
              )}
              {notifications.map(n => {
                const [route, label] = n.source === 'budget' ? ['cost', 'costForecast']
                  : n.source === 'risk' ? ['risks', 'risksImpact'] : ['projects', 'projects']
                return (
                  <Link href={'/dashboard/' + route} key={n.id} className="wc-option" onClick={close}>
                    <span className="wc-swatch" data-severity={n.severity} />
                    <span>
                      <span className="block font-medium">{n.title}</span>
                      <span className="mt-1 block text-xs text-[var(--text-muted)]">{n.time} · {t('nav.' + label)}</span>
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
        <div className="wc-account" data-popover="profile">
          <button {...trigger('profile')} aria-label={t('topbar.profile')} className="wc-user" title={name}>
            <span className="wc-avatar">{initials}</span>
            <ChevronDown size={14} aria-hidden />
          </button>
          {open === 'profile' && (
            <div className="wc-popover wc-profile" id="wc-profile">
              <div className="p-3">
                <p className="text-sm font-semibold">{name}</p>
                <p className="text-xs text-[var(--text-muted)]">{user?.email}</p>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  {[user?.role, mode === 'api' && access].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="wc-rule">
                <Link href="/dashboard/settings" onClick={close} className="wc-option"><User size={16} aria-hidden />{t('topbar.profile')}</Link>
                <Link href="/dashboard/settings" onClick={close} className="wc-option"><Settings size={16} aria-hidden />{t('topbar.settings')}</Link>
                {mode === 'api' && <button className="wc-option wc-pocket" onClick={() => { void reload(); close() }} disabled={loading}>
                  <RefreshCw size={16} aria-hidden />{refresh}
                </button>}
                <button className="wc-option wc-pocket" onClick={() => { toggleTheme(); close() }}>
                  {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
                  {theme === 'dark' ? t('commandPalette.switchLight') : t('commandPalette.switchDark')}
                </button>
              </div>
              <div className="wc-rule">
                <button onClick={() => { close(); void logout() }} className="wc-option wc-signout">
                  <LogOut size={16} aria-hidden />{t('topbar.logout')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
