'use client'

import Link from 'next/link'
import Image from 'next/image'
import { Moon, Sun } from 'lucide-react'
import LogoFull from '@/components/brand/LogoFull'
import Footer from '@/components/layout/Footer'
import LanguageSwitcher from '@/components/layout/LanguageSwitcher'
import { useTranslation } from '@/i18n/I18nProvider'
import { useTheme } from '@/providers/ThemeProvider'

type Props = { children: React.ReactNode; title: string; subtitle: string }

export default function AuthLayout({ children, title, subtitle }: Props) {
  const { locale } = useTranslation()
  const { theme, toggleTheme } = useTheme()
  const fr = locale === 'fr'
  return (
    <div className="auth-screen">
      <div className="auth-grid">
        <aside className="auth-visual" aria-hidden="true">
          <Image src="/ascent.webp" width={1536} height={1024} priority unoptimized alt="" />
          <div>
            <span>4CHGM &nbsp; / &nbsp; Managing Change</span>
            <p>{fr ? 'Une vision partagée.' : 'One shared vision.'}<br/><em>{fr ? 'Des actions concrètes.' : 'Clear next steps.'}</em></p>
          </div>
        </aside>
        <main className="auth-form">
          <header>
            <Link href="/"><LogoFull /></Link>
            <div className="auth-tools">
              <LanguageSwitcher />
              <button onClick={toggleTheme} type="button" aria-label={fr ? 'Changer de thème' : 'Switch color theme'}>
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
