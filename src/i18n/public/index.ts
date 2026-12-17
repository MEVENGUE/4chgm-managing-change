import type { Locale } from '../config'
import type { PublicCopy } from './types'
import de from './de'
import en from './en'
import fr from './fr'
import ja from './ja'
import ru from './ru'
import zh from './zh'

export const publicCopy: Record<Locale, PublicCopy> = { de, en, fr, ja, ru, zh }
