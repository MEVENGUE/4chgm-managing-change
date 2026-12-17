'use client'

import { useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { publicCopy } from '@/i18n/public'
import { ApiError } from '@/lib/apiClient'

export default function useAuthError() {
  const { locale, t } = useTranslation()
  const messages = {
    ...publicCopy[locale].auth.errors,
    invalidCredentials: t('auth.invalidCredentials'),
    passwordMismatch: t('auth.passwordMismatch'),
  }
  // Keep the reason, so even an existing alert follows a language change.
  const [reason, setError] = useState<keyof typeof messages | null>(null)

  function report(error: unknown, action: 'login' | 'register' | 'forgot' | 'reset') {
    if (error instanceof ApiError) {
      if (error.status === 0) return setError('offline')
      if (error.status === 429) return setError('rateLimit')
      if (action === 'login' && error.status === 401) return setError('invalidCredentials')
      if (action === 'register' && error.status === 409) return setError('emailTaken')
      if (action === 'register' && error.status === 400) return setError('invalidInvitation')
      if (error.status === 422 && action !== 'reset') return setError('invalidFields')
    }
    setError(action)
  }

  return { error: reason ? messages[reason] : undefined, setError, report }
}
