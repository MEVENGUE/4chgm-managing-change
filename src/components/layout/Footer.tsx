'use client'

import Link from 'next/link'
import { FOUNDER } from '@/data/founder'
import { useTranslation } from '@/i18n/I18nProvider'
import LogoFull from '@/components/brand/LogoFull'

export default function Footer({ compact = false }: { compact?: boolean }) {
  const { t, locale } = useTranslation()
  return (
    <footer className="site-footer">
      <div className="site-bound">
        {!compact && <Link href="/"><LogoFull /></Link>}
        <span>© {new Date().getFullYear()} 4CHGM · Franck Mevengue</span>
        <nav>
          <Link href="/about">{locale === 'fr' ? 'À propos' : 'About'}</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">{t('legal.privacy')}</Link>
          <Link href="/terms">{t('legal.terms')}</Link>
          <Link href="/cookies">{t('legal.cookies')}</Link>
          {!compact && <>
            <a href={FOUNDER.links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
            <a href={FOUNDER.links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a href={'mailto:' + FOUNDER.links.email}>Email</a>
          </>}
        </nav>
      </div>
    </footer>
  )
}
