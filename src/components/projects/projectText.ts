import { useTranslation } from '@/i18n/I18nProvider'
import { STATUS_META, type InitiativeStatus } from '@/types/projects'

const labels: Record<InitiativeStatus, string> = {
  planning: 'Planifiée',
  'on-track': 'En bonne voie',
  'at-risk': 'À risque',
  completed: 'Terminée',
  'on-hold': 'En pause',
}

const phases = new Map([
  ['Discovery', 'Exploration'], ['Foundation', 'Fondations'], ['Build', 'Réalisation'],
  ['Optimization', 'Optimisation'], ['Scale', 'Déploiement'],
])
const phaseFr = (phase: string) => phases.get(phase) ?? phase
const phaseEn = (phase: string) => phase

export function useProjectText() {
  const { locale } = useTranslation()
  const t = (fr: string, en: string) => locale === 'fr' ? fr : en
  const statusLabel = (status: InitiativeStatus) => t(labels[status], STATUS_META[status].label)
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
  const saveError = (reason: unknown, local: boolean) => {
    switch ((reason as { status?: number } | null)?.status) {
      case 401: return t('Session expirée. Reconnectez-vous.', 'Session expired. Sign in again.')
      case 403: return t('Votre rôle ne permet pas cette action.', 'Your role does not allow this action.')
      case 404:
      case 409: return t('Une autre personne ou un autre onglet a modifié ces données. Fermez puis actualisez le portefeuille avant de réessayer.', 'This data changed elsewhere. Close and refresh the portfolio before retrying.')
      case 422: return t('Vérifiez les champs et les dépendances avant de réessayer.', 'Review fields and dependencies before retrying.')
      default: return local
        ? t('Enregistrement impossible. Vérifiez le stockage du navigateur.', 'Unable to save. Check your browser storage.')
        : t('Le serveur n’a pas confirmé cette opération. Actualisez le portefeuille avant de réessayer.', 'The server did not confirm the change. Refresh the portfolio before retrying.')
    }
  }
  return { t, money, date, statusLabel, saveError, phaseLabel: locale === 'fr' ? phaseFr : phaseEn }
}
