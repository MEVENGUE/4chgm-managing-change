'use client'

import Link from 'next/link'
import Image from 'next/image'
import { Moon, Sun } from 'lucide-react'
import LogoFull from '@/components/brand/LogoFull'
import Footer from '@/components/layout/Footer'
import LanguageSwitcher from '@/components/layout/LanguageSwitcher'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import { useTheme } from '@/providers/ThemeProvider'

type Props = { children: React.ReactNode; title: string; subtitle: string }

export default function AuthLayout({ children, title, subtitle }: Props) {
  const { t, locale } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const { home, auth } = publicCopy[locale]
  return (
    <div className="auth-screen">
      <div className="auth-grid">
        <aside className="auth-visual" aria-hidden="true">
          <Image src="/ascent-team.webp" width={1536} height={1024} priority unoptimized alt="" />
          <div>
            <span>4CHGM &nbsp; / &nbsp; {home.category}</span>
            <p>{auth.vision[0]}<br/><em>{auth.vision[1]}</em></p>
          </div>
        </aside>
        <main className="auth-form">
          <header>
            <Link href="/"><LogoFull /></Link>
            <div className="auth-tools">
              <LanguageSwitcher />
              <button onClick={toggleTheme} type="button" aria-label={t('topbar.toggleTheme')}>
                {theme === 'light' ? <Moon size={16}/> : <Sun size={16}/>}
              </button>
            </div>
          </header>
          <div className="auth-content">
            <h1>{title}</h1>
            <p>{subtitle}</p>
            {children}
          </div>
        </main>
      </div>
      <Footer compact />
    </div>
  )
}
