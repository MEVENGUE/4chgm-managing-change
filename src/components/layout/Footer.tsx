'use client'

import Link from 'next/link'
import { FOUNDER } from '@/data/founder'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import LogoFull from '@/components/brand/LogoFull'

export default function Footer({ compact = false }: { compact?: boolean }) {
  const { t, locale } = useTranslation()
  const { nav } = publicCopy[locale]
  return (
    <footer className="site-footer">
      <div className="site-bound">
        {!compact && <Link href="/"><LogoFull /></Link>}
        <span>© {new Date().getFullYear()} 4CHGM · Franck Mevengue</span>
        <nav>
          <Link href="/about">{nav.about}</Link>
          <Link href="/contact">{nav.contact}</Link>
          <Link href="/privacy">{t('legal.privacy')}</Link>
          <Link href="/terms">{t('legal.terms')}</Link>
          <Link href="/cookies">{t('legal.cookies')}</Link>
          {!compact && <>
            <a href={FOUNDER.links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href={FOUNDER.links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a href={'mailto:' + FOUNDER.links.email}>{nav.email}</a>
          </>}
        </nav>
      </div>
    </footer>
  )
}
