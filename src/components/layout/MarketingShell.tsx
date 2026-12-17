'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import LogoFull from '@/components/brand/LogoFull'
import Footer from './Footer'
import LanguageSwitcher from './LanguageSwitcher'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import { useAuth } from '@/providers/AuthProvider'

export default function MarketingShell({ children }: { children: React.ReactNode }) {
  const { locale, t } = useTranslation()
  const { session } = useAuth()
  const { nav } = publicCopy[locale]
  const path = usePathname()
  const [menu, open] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const links = [
    ['/#platform', nav.platform],
    ['/#roles', nav.workspaces],
    ['/about', nav.about],
    ['/contact', nav.contact],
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
      <a className="skip-content" href="#content">{nav.skip}</a>
      <header className="site-bar">
        <div className="site-bound">
          <Link href="/" onClick={() => open(false)}><LogoFull /></Link>
          <nav className="site-links" aria-label={nav.menu}>
            {links.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>)}
          </nav>
          <div className="site-actions">
            <LanguageSwitcher />
            {!session && <Link href="/login" className="site-sign">{t('topbar.signIn')}</Link>}
            <Link href={session ? '/dashboard' : '/register'} className="site-btn site-btn-ink">
              {session ? nav.dashboard : nav.start}
              <ArrowUpRight size={16} />
            </Link>
            <button type="button" className="nav-toggle" aria-label={nav.menu} aria-expanded={menu} aria-controls="site-menu" ref={trigger} onClick={() => open(!menu)}>
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          {menu && <nav className="site-mobile" id="site-menu" aria-label={nav.menu}>
            {links.concat(session ? [] : [['/login', t('topbar.signIn')]]).map(([href, label]) =>
              <Link key={href} href={href} onClick={() => open(false)}>{label}<ArrowUpRight size={17} /></Link>)}
          </nav>}
        </div>
      </header>
      <main id="content" onClick={() => open(false)}>{children}</main>
      <Footer />
    </div>
  )
}
