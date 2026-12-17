import '../styles/globals.css'
import '../styles/site.css'
import '../styles/workspace.css'
import '../styles/portfolio.css'
import '../styles/initiatives.css'
import { cookies, headers } from 'next/headers'
import { preferredLocale, LOCALE_COOKIE } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import type { Metadata } from 'next'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { OrganizationProvider } from '@/providers/OrganizationProvider'
import { I18nProvider } from '@/i18n/I18nProvider'
import { AuthProvider } from '@/providers/AuthProvider'
import CookieConsent from '@/components/legal/CookieConsent'

function requestLocale() {
  return preferredLocale(headers().get('accept-language'), cookies().get(LOCALE_COOKIE)?.value)
}

export function generateMetadata(): Metadata {
  return {
    title: '4CHGM — Managing Change',
    description: getDictionary(requestLocale()).brand.description,
    icons: { icon: '/favicon.svg' },
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = requestLocale()
  return (
    <html lang={locale} data-theme="light" suppressHydrationWarning>
      <body className="antialiased">
        <I18nProvider initialLocale={locale}>
          <ThemeProvider>
            <AuthProvider>
              <OrganizationProvider>
                {children}
                <CookieConsent />
              </OrganizationProvider>
            </AuthProvider>
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  )
}
