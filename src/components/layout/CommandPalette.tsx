'use client'

import { useEffect, useRef, useState } from 'react'
import { useProjects } from '@/providers/ProjectsProvider'
import { useRouter } from 'next/navigation'
import {
  Search, CornerDownLeft, Sun, Moon, Sparkles, FolderPlus, Layers, FolderKanban,
  Workflow, Info, Mail, ArrowUp, ArrowDown, X, type LucideIcon,
} from 'lucide-react'
import { NAV_ITEMS } from '@/lib/navigation'
import { useShell } from '@/providers/ShellProvider'
import { useTheme } from '@/providers/ThemeProvider'
import { useOrganization } from '@/providers/OrganizationProvider'
import { useTranslation } from '@/i18n/I18nProvider'

type Command = {
  label: string
  icon: LucideIcon
  run: () => void
}

function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
}

export default function CommandPalette() {
  const { commandPaletteOpen, setCommandPaletteOpen, setMobileOpen } = useShell()
  const { theme, toggleTheme } = useTheme()
  const { workspaces, activeWorkspace, setActiveWorkspace } = useOrganization()
  const { t, locale } = useTranslation()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const { canEdit, ready, initiatives } = useProjects()
  const fr = locale === 'fr'

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.isComposing && !e.repeat) {
        e.preventDefault()
        setMobileOpen(false)
        setCommandPaletteOpen(!commandPaletteOpen)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [commandPaletteOpen, setCommandPaletteOpen, setMobileOpen])

  useEffect(() => {
    if (commandPaletteOpen) {
      dialog.current?.showModal()
      input.current?.focus()
    } else {
      dialog.current?.close()
      setQuery('')
      setIndex(0)
    }
  }, [commandPaletteOpen])

  const close = () => setCommandPaletteOpen(false)
  const go = (href: string) => () => router.push(href)
  const needle = normalize(query)
  const matches = (label: string) => normalize(label).includes(needle)
  const actions: Command[] = [
    ...(canEdit ? [{ label: t('commandPalette.newInitiative'), icon: FolderPlus, run: go('/dashboard/projects?new=1') }] : []),
    { label: t('commandPalette.openCopilot'), icon: Sparkles, run: go('/dashboard/ai') },
    { label: t('commandPalette.generateDiagram'), icon: Workflow, run: go('/dashboard/mermaid') },
    { label: theme === 'dark' ? t('commandPalette.switchLight') : t('commandPalette.switchDark'), icon: theme === 'dark' ? Sun : Moon, run: toggleTheme },
    { label: fr ? 'À propos de 4CHGM' : 'About 4CHGM', icon: Info, run: go('/about') },
    { label: 'Contact', icon: Mail, run: go('/contact') },
  ]
  const groups = [
    { title: t('nav.projects'), items: ready && needle ? initiatives
      .filter(project => matches(project.name)).slice(0, 8)
      .map(project => ({ label: project.name, icon: FolderKanban, run: go('/dashboard/projects?project=' + encodeURIComponent(project.id)) })) : [] },
    { title: t('common.actions'), items: actions.filter(action => matches(action.label)) },
    { title: t('common.navigate'), items: NAV_ITEMS
      .map(item => ({ label: t(item.key), icon: item.icon, run: go(item.href) }))
      .filter(item => matches(item.label)) },
    { title: t('common.workspaces'), items: workspaces
      .filter(ws => ws.id !== activeWorkspace.id)
      .map(ws => ({ label: t('commandPalette.switchWorkspace', { name: ws.name }), icon: Layers, run: () => setActiveWorkspace(ws.id) }))
      .filter(ws => matches(ws.label)) },
  ]
  const results = groups.flatMap(({ title, items }) => items.map((item, i) => ({ ...item, title: i === 0 ? title : '' })))
  const selected = Math.min(index, results.length - 1)
  const choose = (item: Command) => { close(); item.run() }

  useEffect(() => {
    if (commandPaletteOpen) dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [commandPaletteOpen, selected, query])

  const placeholder = fr ? 'Rechercher un projet, une page ou une action…' : t('commandPalette.placeholder')
  return (
    <dialog
      className="wc-command"
      aria-label={t('common.search')}
      ref={dialog}
      onCancel={close}
      onClick={e => { if (e.target === e.currentTarget) close() }}
    >
      {commandPaletteOpen && (
        <div className="wc-command-body">
          <div className="wc-command-input">
            <Search size={19} aria-hidden />
            <input ref={input} placeholder={placeholder} value={query} aria-label={placeholder} autoComplete="off"
              role="combobox" aria-expanded="true" aria-controls="wc-results" aria-autocomplete="list"
              aria-activedescendant={selected >= 0 ? 'wc-item-' + selected : undefined}
              onChange={event => { setQuery(event.target.value); setIndex(0) }}
              onKeyDown={event => {
                if (event.nativeEvent.isComposing || !results.length) return
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  event.preventDefault()
                  setIndex((selected + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length)
                } else if (event.key === 'Enter') {
                  event.preventDefault()
                  choose(results[selected])
                }
              }}
            />
            <button type="button" className="wc-icon" aria-label={t('common.cancel')} onClick={close}>
              <X size={17} aria-hidden />
            </button>
          </div>
          <div id="wc-results" className="wc-results" role="listbox" aria-label={t('common.search')}>
            {!results.length && <p className="px-4 py-8 text-center text-sm text-[var(--text-muted)]" role="status">{t('common.noResults')}</p>}
            {results.map((item, i) => (
              <div key={i} role="presentation">
                {item.title && <p className="wc-label" aria-hidden>{item.title}</p>}
                <button role="option" aria-selected={selected === i} id={'wc-item-' + i}
                  className="wc-option" tabIndex={-1} onMouseDown={event => event.preventDefault()}
                  onClick={() => choose(item)}>
                  <item.icon size={16} aria-hidden />
                  <span className="flex-1">{item.label}</span>
                  {selected === i && <CornerDownLeft size={14} aria-hidden />}
                </button>
              </div>
            ))}
          </div>
          <div className="wc-command-hints" aria-hidden>
            <ArrowUp size={13} /><ArrowDown size={13} /> {fr ? 'Parcourir' : 'Navigate'}
            <CornerDownLeft size={13} className="ml-3" /> {fr ? 'Ouvrir' : 'Open'}
            <span className="ml-auto">Esc</span> {fr ? 'Fermer' : 'Close'}
          </div>
        </div>
      )}
    </dialog>
  )
}
