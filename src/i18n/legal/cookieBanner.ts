import type { Locale } from '../config'

type CookieBanner = { notice: string; essentialOnly: string; storageError: string }

export const cookieBanner: Record<Locale, CookieBanner> = {
  fr: {
    notice: 'Les cookies essentiels assurent le fonctionnement de 4CHGM. Les cookies de mesure d’audience sont facultatifs.',
    essentialOnly: 'Essentiels uniquement',
    storageError: 'Votre choix n’a pas pu être enregistré dans ce navigateur.',
  },
  en: {
    notice: 'Essential cookies keep 4CHGM running. Analytics cookies are optional.',
    essentialOnly: 'Essential only',
    storageError: 'Your choice could not be saved in this browser.',
  },
  de: {
    notice: 'Erforderliche Cookies sichern den Betrieb von 4CHGM. Analyse-Cookies sind optional.',
    essentialOnly: 'Nur erforderliche',
    storageError: 'Ihre Auswahl konnte in diesem Browser nicht gespeichert werden.',
  },
  zh: {
    notice: '必要的 Cookie 用于确保 4CHGM 正常运行。分析型 Cookie 为可选项。',
    essentialOnly: '仅允许必要项',
    storageError: '无法在此浏览器中保存您的选择。',
  },
  ja: {
    notice: '4CHGM の動作には必須の Cookie を使用します。分析用 Cookie の使用は任意です。',
    essentialOnly: '必須のみ許可',
    storageError: 'このブラウザーに選択内容を保存できませんでした。',
  },
  ru: {
    notice: 'Для работы 4CHGM нужны основные файлы cookie. Аналитические файлы cookie необязательны.',
    essentialOnly: 'Только необходимые',
    storageError: 'Не удалось сохранить ваш выбор в этом браузере.',
  },
}
