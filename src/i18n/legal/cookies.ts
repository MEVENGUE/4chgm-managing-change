import type { Locale } from '../config'

type Cookies = {
  introduction: string
  essential: string
  essentialDetails: string
  language: string
  analytics: string
  analyticsDetails: string
  managing: string
  managingDetails: string
}

export const cookies: Record<Locale, Cookies> = {
  fr: {
    introduction: '4CHGM utilise des cookies et le stockage local du navigateur pour maintenir votre session et mémoriser vos préférences, notamment votre langue.',
    essential: 'Cookies et stockage essentiels',
    essentialDetails: 'La plateforme en a besoin pour vous authentifier, conserver votre session et retrouver votre thème et le contexte de votre espace de travail.',
    language: 'Lorsque vous choisissez une langue, 4CHGM enregistre votre choix dans le stockage local et dans le cookie 4chgm-locale, valable un an.',
    analytics: 'Cookies de mesure d’audience',
    analyticsDetails: 'Les cookies de mesure d’audience sont facultatifs. Ils permettent d’établir des statistiques anonymisées pour améliorer la plateforme. Pour les refuser, choisissez « Essentiels uniquement » dans le bandeau ou ci-dessous.',
    managing: 'Gérer les cookies',
    managingDetails: 'Vous pouvez modifier votre choix ici ou gérer les cookies dans les paramètres de votre navigateur. Supprimer les cookies de session vous déconnecte. Effacer le stockage local et les cookies réinitialise vos préférences.',
  },
  en: {
    introduction: '4CHGM uses cookies and browser local storage to maintain your session and remember your preferences, including your language.',
    essential: 'Essential cookies and storage',
    essentialDetails: 'The platform needs these to authenticate you, keep you signed in, and remember your theme and workspace context.',
    language: 'When you choose a language, 4CHGM saves your choice in local storage and in the 4chgm-locale cookie, which lasts for one year.',
    analytics: 'Analytics cookies',
    analyticsDetails: 'Analytics cookies are optional. They allow us to compile anonymized usage statistics to improve the platform. To decline them, select “Essential only” in the banner or below.',
    managing: 'Managing cookies',
    managingDetails: 'You can change your choice here or manage cookies in your browser settings. Clearing session cookies signs you out. Clearing both local storage and cookies resets your preferences.',
  },
  de: {
    introduction: '4CHGM verwendet Cookies und den lokalen Speicher Ihres Browsers, um Ihre Sitzung aufrechtzuerhalten und Ihre Einstellungen zu speichern, einschließlich der Sprachwahl.',
    essential: 'Erforderliche Cookies und lokaler Speicher',
    essentialDetails: 'Die Plattform benötigt diese Funktionen für die Authentifizierung, die Aufrechterhaltung Ihrer Sitzung sowie die Speicherung Ihres Designs und des Kontexts Ihres Arbeitsbereichs.',
    language: 'Wenn Sie eine Sprache auswählen, speichert 4CHGM Ihre Wahl im lokalen Speicher und für ein Jahr im Cookie 4chgm-locale.',
    analytics: 'Analyse-Cookies',
    analyticsDetails: 'Analyse-Cookies sind optional. Sie ermöglichen anonymisierte Nutzungsstatistiken zur Verbesserung der Plattform. Um sie abzulehnen, wählen Sie im Banner oder unten „Nur erforderliche“.',
    managing: 'Cookies verwalten',
    managingDetails: 'Sie können Ihre Auswahl hier ändern oder Cookies in den Browsereinstellungen verwalten. Wenn Sie Sitzungscookies löschen, werden Sie abgemeldet. Wenn Sie sowohl den lokalen Speicher als auch die Cookies löschen, werden Ihre Einstellungen zurückgesetzt.',
  },
  zh: {
    introduction: '4CHGM 使用 Cookie 和浏览器本地存储来维持您的会话，并记住您的偏好设置，包括语言选择。',
    essential: '必要的 Cookie 和本地存储',
    essentialDetails: '平台需要使用这些功能来验证您的身份、保持登录状态，并记住您的主题和工作区上下文。',
    language: '当您选择语言时，4CHGM 会将您的选择保存在本地存储和有效期为一年的 4chgm-locale Cookie 中。',
    analytics: '分析型 Cookie',
    analyticsDetails: '分析型 Cookie 为可选项，可用于生成匿名使用统计数据，帮助我们改进平台。如需拒绝，请在 Cookie 横幅中或下方选择“仅允许必要项”。',
    managing: '管理 Cookie',
    managingDetails: '您可以在此更改选择，也可以在浏览器设置中管理 Cookie。清除会话 Cookie 会使您退出登录。同时清除本地存储和 Cookie 会重置您的偏好设置。',
  },
  ja: {
    introduction: '4CHGM は、セッションの維持や言語などの設定の保存に、Cookie とブラウザーのローカルストレージを使用します。',
    essential: '必須の Cookie とローカルストレージ',
    essentialDetails: 'これらは、本人認証、ログイン状態の維持、テーマやワークスペースの利用状況の保存に必要です。',
    language: '言語を選択すると、4CHGM はその設定をローカルストレージと、有効期間が 1 年の Cookie「4chgm-locale」に保存します。',
    analytics: '分析用 Cookie',
    analyticsDetails: '分析用 Cookie の使用は任意です。匿名化した利用統計を作成し、プラットフォームの改善に役立てます。拒否するには、バナーまたは下のボタンで「必須のみ許可」を選択してください。',
    managing: 'Cookie の管理',
    managingDetails: 'ここで選択を変更するか、ブラウザーの設定で Cookie を管理できます。セッション Cookie を削除するとログアウトします。ローカルストレージと Cookie の両方を消去すると、設定がリセットされます。',
  },
  ru: {
    introduction: '4CHGM использует файлы cookie и локальное хранилище браузера для поддержания сеанса и сохранения ваших настроек, включая выбранный язык.',
    essential: 'Необходимые файлы cookie и локальное хранилище',
    essentialDetails: 'Они нужны для проверки вашей личности, поддержания сеанса и сохранения выбранной темы и контекста рабочего пространства.',
    language: 'Когда вы выбираете язык, 4CHGM сохраняет ваш выбор в локальном хранилище и в файле cookie 4chgm-locale со сроком действия один год.',
    analytics: 'Аналитические файлы cookie',
    analyticsDetails: 'Аналитические файлы cookie необязательны. Они позволяют собирать обезличенную статистику использования для улучшения платформы. Чтобы отказаться от них, выберите «Только необходимые» в баннере или ниже.',
    managing: 'Управление файлами cookie',
    managingDetails: 'Здесь можно изменить свой выбор. Управлять файлами cookie также можно в настройках браузера. Удаление сеансовых файлов cookie приведёт к выходу из учётной записи. Очистка локального хранилища и файлов cookie сбросит ваши настройки.',
  },
}
