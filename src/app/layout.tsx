import '../styles/globals.css'
import '../styles/site.css'
import '../styles/workspace.css'
import '../styles/portfolio.css'
import '../styles/initiatives.css'
import type { Metadata } from 'next'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { OrganizationProvider } from '@/providers/OrganizationProvider'
import { I18nProvider } from '@/i18n/I18nProvider'
import { AuthProvider } from '@/providers/AuthProvider'
import CookieConsent from '@/components/legal/CookieConsent'

export const metadata: Metadata = {
  title: '4CHGM — Managing Change',
  description: 'Suivez vos initiatives, leurs budgets et les risques de votre transformation dans un espace partagé avec vos équipes.',
  icons: { icon: '/favicon.svg' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="light" suppressHydrationWarning>
      <body className="antialiased">
        <I18nProvider>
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
