'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import LogoFull from '@/components/brand/LogoFull'
import Footer from './Footer'
import LanguageSwitcher from './LanguageSwitcher'
import { useTranslation } from '@/i18n/I18nProvider'
import { useAuth } from '@/providers/AuthProvider'

export default function MarketingShell({ children }: { children: React.ReactNode }) {
  const { locale } = useTranslation()
  const { session } = useAuth()
  const fr = locale === 'fr'
  const path = usePathname()
  const [menu, open] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const links = [
    ['/#platform', fr ? 'Plateforme' : 'Platform'],
    ['/#roles', fr ? 'Espaces métier' : 'Workspaces'],
    ['/about', fr ? 'À propos' : 'About'],
    ['/contact', 'Contact'],
  ]
  useEffect(() => {
    if (!menu) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { open(false); trigger.current?.focus() }
    }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [menu])
  return (
    <div className="public-site">
      <a className="skip-content" href="#content">{fr ? 'Aller au contenu' : 'Skip to content'}</a>
      <header className="site-bar">
        <div className="site-bound">
          <Link href="/" onClick={() => open(false)}><LogoFull /></Link>
          <nav className="site-links" aria-label={fr ? 'Navigation' : 'Menu'}>
            {links.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>)}
          </nav>
          <div className="site-actions">
            <LanguageSwitcher />
            {!session && <Link href="/login" className="site-sign">{fr ? 'Connexion' : 'Sign in'}</Link>}
            <Link href={session ? '/dashboard' : '/register'} className="site-btn site-btn-ink">
              {session ? (fr ? 'Mon espace' : 'Dashboard') : (fr ? 'Créer un espace' : 'Get started')}
              <ArrowUpRight size={16} />
            </Link>
            <button type="button" className="nav-toggle" aria-label="Menu" aria-expanded={menu} aria-controls="site-menu" ref={trigger} onClick={() => open(!menu)}>
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          {menu && <nav className="site-mobile" id="site-menu">
            {links.concat(session ? [] : [['/login', fr ? 'Connexion' : 'Sign in']]).map(([href, label]) =>
              <Link key={href} href={href} onClick={() => open(false)}>{label}<ArrowUpRight size={17} /></Link>)}
          </nav>}
        </div>
      </header>
      <main id="content" onClick={() => open(false)}>{children}</main>
      <Footer />
    </div>
  )
}
