import type { Locale } from '../config'

type Consent = {
  policyTitle: string
  purposes: [string, string, string]
  demoTitle: string
  connectedNotice: string
  demoNotice: string
  details: string
  acceptConnected: string
  acceptLocal: string
  acceptedConnected: string
  acceptedLocal: string
  manage: string
  failed: string
}

// The privacy page and the consent prompt must describe the same processing purposes.
export const consent: Record<Locale, Consent> = {
  fr: {
    policyTitle: 'Politique de traitement des données par l’IA',
    purposes: [
      'Personnaliser les réponses du copilote en fonction de votre organisation, de votre portefeuille et de vos documents.',
      'Analyser les fichiers importés pour en tirer des résumés et des recommandations.',
      'Améliorer les références aux sources du Centre de connaissances et les statistiques de transformation.',
    ],
    demoTitle: 'Documents de démonstration',
    connectedNotice: 'Les documents importés sont partagés avec les membres de votre espace. Le serveur conserve vos conversations. Si OpenAI est activé, vos messages, le contexte de votre portefeuille et des extraits de documents peuvent lui être transmis.',
    demoNotice: 'Le copilote simule ses réponses dans ce navigateur. Utilisez uniquement des documents fictifs. Toute personne utilisant ce profil de navigateur peut les retrouver.',
    details: 'Détails du traitement',
    acceptConnected: 'J’accepte le traitement de mes données par l’IA',
    acceptLocal: 'Autoriser le traitement local',
    acceptedConnected: 'Consentement au traitement par l’IA enregistré.',
    acceptedLocal: 'Traitement local autorisé.',
    manage: 'Gérer mon consentement',
    failed: 'Le consentement n’a pas été enregistré. Vérifiez les paramètres de stockage du navigateur.',
  },
  en: {
    policyTitle: 'AI data processing policy',
    purposes: [
      'Tailor the copilot’s responses to your organization, portfolio, and documents.',
      'Analyze uploaded files to produce summaries and recommendations.',
      'Improve citations from the Knowledge Center and transformation statistics.',
    ],
    demoTitle: 'Demo documents',
    connectedNotice: 'Uploaded documents are shared with members of your workspace. The server stores your conversations. If OpenAI is enabled, your messages, portfolio context, and document excerpts may be sent to OpenAI.',
    demoNotice: 'The copilot simulates responses in this browser. Use only fictional documents. Anyone using this browser profile can access them.',
    details: 'How your data is processed',
    acceptConnected: 'I consent to AI processing of my data',
    acceptLocal: 'Allow local processing',
    acceptedConnected: 'Consent to AI processing recorded.',
    acceptedLocal: 'Local processing allowed.',
    manage: 'Manage my consent',
    failed: 'Your consent could not be saved. Check your browser’s storage settings.',
  },
  de: {
    policyTitle: 'Richtlinie zur Datenverarbeitung durch KI',
    purposes: [
      'Die Antworten des Copiloten auf Ihre Organisation, Ihr Portfolio und Ihre Dokumente abstimmen.',
      'Hochgeladene Dateien analysieren, um Zusammenfassungen und Empfehlungen zu erstellen.',
      'Quellenangaben aus dem Wissenszentrum und Statistiken zur Transformation verbessern.',
    ],
    demoTitle: 'Demodokumente',
    connectedNotice: 'Hochgeladene Dokumente werden mit den Mitgliedern Ihres Arbeitsbereichs geteilt. Der Server speichert Ihre Unterhaltungen. Wenn OpenAI aktiviert ist, können Ihre Nachrichten, Kontextinformationen zu Ihrem Portfolio und Dokumentauszüge an OpenAI übermittelt werden.',
    demoNotice: 'Der Copilot simuliert seine Antworten in diesem Browser. Verwenden Sie ausschließlich fiktive Dokumente. Alle Personen, die dieses Browserprofil nutzen, können darauf zugreifen.',
    details: 'Details zur Datenverarbeitung',
    acceptConnected: 'Ich willige in die Verarbeitung meiner Daten durch KI ein',
    acceptLocal: 'Lokale Verarbeitung erlauben',
    acceptedConnected: 'Einwilligung zur KI-Verarbeitung gespeichert.',
    acceptedLocal: 'Lokale Verarbeitung erlaubt.',
    manage: 'Einwilligung verwalten',
    failed: 'Ihre Einwilligung konnte nicht gespeichert werden. Prüfen Sie die Speichereinstellungen Ihres Browsers.',
  },
  zh: {
    policyTitle: 'AI 数据处理政策',
    purposes: [
      '根据您的组织、项目组合和文档，为您定制 AI 副驾驶的回复。',
      '分析您上传的文件，生成摘要和建议。',
      '改进知识中心的来源引用和转型统计数据。',
    ],
    demoTitle: '演示文档',
    connectedNotice: '您上传的文档会与工作区成员共享。服务器会保存您的对话。如果启用了 OpenAI，您的消息、项目组合的背景信息和文档摘录可能会发送给 OpenAI。',
    demoNotice: 'AI 副驾驶在此浏览器中模拟生成回复。请仅使用虚构文档。任何使用此浏览器配置文件的人都可以访问这些文档。',
    details: '查看数据处理详情',
    acceptConnected: '我同意使用 AI 处理我的数据',
    acceptLocal: '允许在本地处理',
    acceptedConnected: '已记录您对 AI 数据处理的同意。',
    acceptedLocal: '已允许在本地处理。',
    manage: '管理同意设置',
    failed: '无法保存您的同意记录。请检查浏览器的存储设置。',
  },
  ja: {
    policyTitle: 'AI によるデータ処理に関するポリシー',
    purposes: [
      '組織、ポートフォリオ、文書に合わせてコパイロットの回答を調整するため。',
      'アップロードされたファイルを分析し、要約や提案を作成するため。',
      'ナレッジセンターの出典表示と変革に関する統計を改善するため。',
    ],
    demoTitle: 'デモ用の文書',
    connectedNotice: 'アップロードした文書は、ワークスペースのメンバーと共有されます。会話はサーバーに保存されます。OpenAI が有効な場合、メッセージ、ポートフォリオの背景情報、文書の抜粋が OpenAI に送信されることがあります。',
    demoNotice: 'コパイロットは、このブラウザー内で回答をシミュレートします。架空の文書のみを使用してください。このブラウザープロファイルを使う人は誰でも文書を閲覧できます。',
    details: 'データ処理の詳細',
    acceptConnected: 'AI によるデータ処理に同意する',
    acceptLocal: 'ローカルでの処理を許可する',
    acceptedConnected: 'AI によるデータ処理への同意を記録しました。',
    acceptedLocal: 'ローカルでの処理を許可しました。',
    manage: '同意設定を管理する',
    failed: '同意を保存できませんでした。ブラウザーのストレージ設定を確認してください。',
  },
  ru: {
    policyTitle: 'Политика обработки данных с помощью ИИ',
    purposes: [
      'Адаптировать ответы ИИ-помощника с учётом особенностей вашей организации, портфеля проектов и документов.',
      'Анализировать загруженные файлы для подготовки кратких обзоров и рекомендаций.',
      'Улучшать ссылки на источники в Центре знаний и статистику трансформации.',
    ],
    demoTitle: 'Демонстрационные документы',
    connectedNotice: 'Загруженные документы доступны участникам вашего рабочего пространства. Сервер хранит ваши беседы. Если подключён OpenAI, ваши сообщения, сведения о портфеле проектов и фрагменты документов могут передаваться в OpenAI.',
    demoNotice: 'ИИ-помощник имитирует ответы в этом браузере. Используйте только вымышленные документы. Они доступны всем, кто пользуется этим профилем браузера.',
    details: 'Подробнее об обработке данных',
    acceptConnected: 'Я даю согласие на обработку моих данных с помощью ИИ',
    acceptLocal: 'Разрешить локальную обработку',
    acceptedConnected: 'Согласие на обработку данных с помощью ИИ сохранено.',
    acceptedLocal: 'Локальная обработка разрешена.',
    manage: 'Управление согласием',
    failed: 'Не удалось сохранить согласие. Проверьте настройки хранения данных в браузере.',
  },
}
