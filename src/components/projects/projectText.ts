import { useTranslation } from '@/i18n/I18nProvider'
import { phaseText } from '@/lib/portfolioDerived'
import type { InitiativeStatus } from '@/types/projects'

const labels: Record<InitiativeStatus, string> = {
  planning: 'Planifiée',
  'on-track': 'En bonne voie',
  'at-risk': 'À risque',
  completed: 'Terminée',
  'on-hold': 'En pause',
}

export function useProjectText() {
  const { locale, copy: t } = useTranslation()
  const statusLabel = (status: InitiativeStatus) => t(labels[status])
  const phaseLabel = (phase: string) => phaseText(phase, locale)
  const money = (value: number, compact = false) => new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: compact ? 1 : 2,
    minimumFractionDigits: 0,
  }).format(value)
  const date = (value: string) => {
    const d = new Date(value + 'T00:00:00')
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  }
  const budgetWarning = (spent: number, planned: number) => {
    if (spent <= planned) return null
    return planned > 0
      ? t('Dépassement de {amount} sur {budget} prévus.', { amount: money(spent - planned), budget: money(planned) })
      : t('{amount} dépensés sans budget prévu.', { amount: money(spent) })
  }
  const saveError = (reason: unknown, local: boolean) => {
    switch ((reason as { status?: number } | null)?.status) {
      case 401: return t('Session expirée. Reconnectez-vous.')
      case 403: return t('Votre rôle ne permet pas cette action.')
      case 404:
      case 409: return t('Une autre personne ou un autre onglet a modifié ces données. Fermez puis actualisez le portefeuille avant de réessayer.')
      case 422: return t('Vérifiez les champs et les dépendances avant de réessayer.')
      default: return local
        ? t('Enregistrement impossible. Vérifiez le stockage du navigateur.')
        : t('Le serveur n’a pas confirmé cette opération. Actualisez le portefeuille avant de réessayer.')
    }
  }
  return { t, locale, money, date, statusLabel, saveError, phaseLabel, budgetWarning }
}
