import type { Locale } from '../config'

type Privacy = {
  introduction: string
  collection: string
  collectionDetails: string
  use: string
  useDetails: string
  aiDetails: string
  purposes: string
  processed: string
  dataProcessed: [string, string, string]
  retention: string
  thirdParties: string
  rights: string
  rightsDetails: string
  actions: [string, string, string]
  security: string
  securityDetails: string
}

export const privacy: Record<Locale, Privacy> = {
  fr: {
    introduction: '4CHGM — Managing Change (« 4CHGM », « nous ») s’engage à protéger vos données personnelles conformément au RGPD et aux règles applicables en matière de protection de la vie privée.',
    collection: 'Données collectées',
    collectionDetails: 'Nous collectons les informations de votre compte (nom, adresse e-mail, entreprise), les statistiques d’utilisation, la configuration de votre espace de travail et les journaux d’interactions avec l’IA nécessaires à nos services d’aide à la décision.',
    use: 'Utilisation des données',
    useDetails: 'Nous utilisons ces données pour faire fonctionner la plateforme, personnaliser les tableaux de bord, alimenter le copilote IA, produire des analyses et améliorer la qualité du produit. Nous ne vendons pas vos données personnelles.',
    aiDetails: 'L’IA adapte ses réponses aux données que vous fournissez sur votre organisation, vos initiatives et vos documents. Votre consentement est requis avant tout import de fichier ou toute analyse par l’IA.',
    purposes: 'Finalités',
    processed: 'Données traitées',
    dataProcessed: [
      'Messages échangés avec le copilote et contexte de votre organisation (espace de travail, initiatives).',
      'Texte des documents et des requêtes, transmis à OpenAI si le service est activé.',
      'Métadonnées de session (horodatage, consentement).',
    ],
    retention: 'En entreprise, les documents et les conversations sont conservés sur le serveur de votre organisation. En démonstration, ils restent dans ce navigateur. Le retrait de votre consentement bloque les nouveaux traitements sans effacer les données déjà enregistrées.',
    thirdParties: 'OpenAI est le prestataire tiers utilisé uniquement si OPENAI_API_KEY est définie. Le modèle est configuré via OPENAI_MODEL.',
    rights: 'Vos droits',
    rightsDetails: 'Vous pouvez demander à accéder à vos données, à les rectifier, à les exporter ou à les supprimer. Adressez votre demande à l’administrateur de votre espace de travail.',
    actions: [
      'Vous pouvez refuser le traitement par l’IA. Ce refus bloque l’import de fichiers pour l’IA, mais vous pouvez continuer à naviguer.',
      'Vous pouvez supprimer les documents importés depuis le Centre de connaissances.',
      'Vous pouvez exporter vos initiatives depuis la rubrique Projets.',
    ],
    security: 'Sécurité',
    securityDetails: 'Dans les espaces de travail connectés, le navigateur utilise des cookies de session HttpOnly. Les propriétaires de ces espaces gèrent les autorisations des membres et peuvent consulter le journal d’activité.',
  },
  en: {
    introduction: '4CHGM — Managing Change (“4CHGM”, “we”, “us”) is committed to protecting your personal data in accordance with the GDPR and applicable privacy regulations.',
    collection: 'Data we collect',
    collectionDetails: 'We collect account information (name, email, company), usage analytics, workspace configuration, and AI interaction logs necessary to deliver enterprise intelligence services.',
    use: 'How we use data',
    useDetails: 'We use this data to provide the platform, personalize dashboards, power the AI copilot, generate insights, and improve product quality. We do not sell personal data.',
    aiDetails: 'AI responses are tailored to the data you provide about your organization, initiatives, and documents. Your consent is required before any file upload or AI analysis.',
    purposes: 'Purposes',
    processed: 'Data processed',
    dataProcessed: [
      'Copilot messages and organizational context (workspace, initiatives).',
      'Document and query text, sent to OpenAI if the service is enabled.',
      'Session metadata (timestamps, consent).',
    ],
    retention: 'In enterprise mode, documents and conversations are stored on your organization’s server. In demo mode, they stay in this browser. Withdrawing consent stops new processing without deleting data already stored.',
    thirdParties: 'We use OpenAI as a third-party provider only if OPENAI_API_KEY is set. The model is configured via OPENAI_MODEL.',
    rights: 'Your rights',
    rightsDetails: 'You may request access, correction, export, or deletion of your data. Contact your workspace administrator to make a request.',
    actions: [
      'You can decline AI processing. This blocks uploads for AI analysis but still lets you browse the platform.',
      'You can delete imported documents from the Knowledge Center.',
      'You can export your initiatives from Projects.',
    ],
    security: 'Security',
    securityDetails: 'In connected workspaces, the browser uses HttpOnly session cookies. Workspace owners manage member permissions and can review the activity log.',
  },
  de: {
    introduction: '4CHGM — Managing Change („4CHGM“, „wir“, „uns“) verpflichtet sich, Ihre personenbezogenen Daten gemäß der Datenschutz-Grundverordnung (DSGVO) und den geltenden Datenschutzvorschriften zu schützen.',
    collection: 'Welche Daten wir erheben',
    collectionDetails: 'Wir erheben die für unsere Unternehmensanalysen erforderlichen Kontodaten (Name, E-Mail-Adresse, Unternehmen), Nutzungsstatistiken, Einstellungen des Arbeitsbereichs und Protokolle der Interaktionen mit der KI.',
    use: 'Wie wir Daten verwenden',
    useDetails: 'Wir verwenden diese Daten, um die Plattform bereitzustellen, Dashboards anzupassen, den KI-Copiloten zu betreiben, Analysen zu erstellen und die Produktqualität zu verbessern. Wir verkaufen keine personenbezogenen Daten.',
    aiDetails: 'Die KI passt ihre Antworten an Ihre Angaben zu Organisation, Initiativen und Dokumenten an. Vor jedem Hochladen von Dateien und jeder KI-Analyse ist Ihre Einwilligung erforderlich.',
    purposes: 'Zwecke der Verarbeitung',
    processed: 'Verarbeitete Daten',
    dataProcessed: [
      'Nachrichten im Copiloten und Angaben zu Ihrer Organisation (Arbeitsbereich, Initiativen).',
      'Texte von Dokumenten und Anfragen, die bei aktiviertem Dienst an OpenAI übermittelt werden.',
      'Metadaten der Sitzung (Zeitstempel, Einwilligung).',
    ],
    retention: 'Im Unternehmensmodus werden Dokumente und Unterhaltungen auf dem Server Ihrer Organisation gespeichert. Im Demomodus bleiben sie in diesem Browser. Wenn Sie Ihre Einwilligung widerrufen, werden weitere Verarbeitungsvorgänge blockiert. Bereits gespeicherte Daten bleiben erhalten.',
    thirdParties: 'Wir nutzen den Drittanbieter OpenAI nur, wenn OPENAI_API_KEY gesetzt ist. Das Modell wird über OPENAI_MODEL konfiguriert.',
    rights: 'Ihre Rechte',
    rightsDetails: 'Sie können Auskunft über Ihre Daten sowie deren Berichtigung, Export oder Löschung beantragen. Wenden Sie sich dazu an die Person, die Ihren Arbeitsbereich verwaltet.',
    actions: [
      'Sie können die Einwilligung zur KI-Verarbeitung verweigern. Dadurch werden Uploads für die KI-Analyse gesperrt. Sie können weiterhin auf der Plattform navigieren.',
      'Im Wissenszentrum können Sie importierte Dokumente löschen.',
      'Unter „Projekte“ können Sie Ihre Initiativen exportieren.',
    ],
    security: 'Sicherheit',
    securityDetails: 'In verbundenen Arbeitsbereichen verwendet der Browser Sitzungscookies mit dem Attribut HttpOnly. Die Inhaber der Arbeitsbereiche verwalten die Berechtigungen der Mitglieder und können das Aktivitätsprotokoll einsehen.',
  },
  zh: {
    introduction: '4CHGM — Managing Change（以下简称“4CHGM”或“我们”）承诺按照《通用数据保护条例》（GDPR）和适用的隐私法规保护您的个人数据。',
    collection: '我们收集的数据',
    collectionDetails: '我们收集提供企业智能分析服务所需的账户信息（姓名、电子邮件地址、公司）、使用情况统计数据、工作区配置和 AI 交互日志。',
    use: '我们如何使用数据',
    useDetails: '我们使用这些数据来提供平台服务、个性化设置仪表板、支持 AI 副驾驶运行、生成分析结果并提高产品质量。我们不会出售个人数据。',
    aiDetails: 'AI 会根据您提供的组织、举措和文档等信息调整回复。上传任何文件或使用 AI 分析前，均须获得您的同意。',
    purposes: '处理目的',
    processed: '处理的数据',
    dataProcessed: [
      '与 AI 副驾驶之间的消息及组织背景信息（工作区、举措）。',
      '文档和查询的文本。如果启用了 OpenAI 服务，这些文本将发送给 OpenAI。',
      '会话元数据（时间戳、同意记录）。',
    ],
    retention: '在企业模式下，文档和对话保存在您所在组织的服务器上。在演示模式下，文档和对话保存在此浏览器中。撤回同意后，系统将停止新的处理活动，已保存的数据仍会保留。',
    thirdParties: '只有设置了 OPENAI_API_KEY 时，我们才会使用第三方服务提供商 OpenAI。所用模型通过 OPENAI_MODEL 配置。',
    rights: '您的权利',
    rightsDetails: '您可以请求访问、更正、导出或删除您的数据。如需提出请求，请联系工作区管理员。',
    actions: [
      '您可以拒绝使用 AI 处理数据。拒绝后，您将无法上传文件供 AI 分析，但仍可浏览平台。',
      '您可以在“知识中心”删除已导入的文档。',
      '您可以在“项目”中导出您的举措。',
    ],
    security: '安全措施',
    securityDetails: '在已连接的工作区中，浏览器使用带有 HttpOnly 属性的会话 Cookie。工作区所有者负责管理成员权限，并可查看活动日志。',
  },
  ja: {
    introduction: '4CHGM — Managing Change（以下「4CHGM」または「当社」）は、一般データ保護規則（GDPR）および適用されるプライバシー関連法令に従い、お客様の個人データを保護します。',
    collection: '収集するデータ',
    collectionDetails: '企業向けの分析サービスを提供するために必要なアカウント情報（氏名、メールアドレス、会社名）、利用統計、ワークスペースの設定、AI とのやり取りのログを収集します。',
    use: 'データの利用方法',
    useDetails: 'これらのデータは、プラットフォームの提供、ダッシュボードの個別設定、AI コパイロットの動作、分析結果の生成、製品の品質向上に利用します。当社は個人データを販売しません。',
    aiDetails: 'AI は、お客様が提供した組織、取り組み、文書に関するデータに合わせて回答します。ファイルのアップロードや AI による分析を行う前に、お客様の同意が必要です。',
    purposes: '処理の目的',
    processed: '処理するデータ',
    dataProcessed: [
      'コパイロットとのメッセージおよび組織に関する情報（ワークスペース、取り組み）。',
      '文書や問い合わせのテキスト。OpenAI のサービスが有効な場合に OpenAI に送信されます。',
      'セッションのメタデータ（タイムスタンプ、同意の記録）。',
    ],
    retention: '企業向けモードでは、文書と会話はお客様の組織のサーバーに保存されます。デモモードでは、このブラウザー内に保存されます。同意を撤回すると、新たな処理は停止します。すでに保存されたデータは削除されません。',
    thirdParties: '外部サービスの OpenAI は、OPENAI_API_KEY が設定されている場合に限り利用します。使用するモデルは OPENAI_MODEL で指定します。',
    rights: 'お客様の権利',
    rightsDetails: 'ご自身のデータへのアクセス、訂正、エクスポート、削除を請求できます。ご希望の場合は、ワークスペースの管理者にお問い合わせください。',
    actions: [
      'AI による処理への同意を拒否できます。その場合、AI 分析用のファイルはアップロードできませんが、引き続きプラットフォームを閲覧できます。',
      '「ナレッジセンター」で取り込んだ文書を削除できます。',
      '「プロジェクト」から取り組みをエクスポートできます。',
    ],
    security: 'セキュリティ',
    securityDetails: '接続済みのワークスペースでは、ブラウザーは HttpOnly 属性付きのセッション Cookie を使用します。ワークスペースの所有者はメンバーの権限を管理し、アクティビティログを確認できます。',
  },
  ru: {
    introduction: '4CHGM — Managing Change («4CHGM», «мы») обязуется защищать ваши персональные данные в соответствии с Общим регламентом по защите данных (GDPR) и применимыми нормами о конфиденциальности.',
    collection: 'Какие данные мы собираем',
    collectionDetails: 'Для предоставления услуг бизнес-аналитики мы собираем данные учётной записи (имя, адрес электронной почты, компания), статистику использования, настройки рабочего пространства и журналы взаимодействия с ИИ.',
    use: 'Как мы используем данные',
    useDetails: 'Мы используем эти данные для работы платформы и ИИ-помощника, персонализации панелей мониторинга, подготовки аналитических выводов и повышения качества продукта. Мы не продаём персональные данные.',
    aiDetails: 'ИИ адаптирует ответы с учётом предоставленных вами сведений об организации, инициативах и документах. Перед загрузкой любого файла или анализом с помощью ИИ необходимо ваше согласие.',
    purposes: 'Цели обработки',
    processed: 'Обрабатываемые данные',
    dataProcessed: [
      'Сообщения в переписке с ИИ-помощником и сведения об организации (рабочее пространство, инициативы).',
      'Текст документов и запросов, который передаётся в OpenAI, если этот сервис подключён.',
      'Метаданные сеанса (отметки времени, сведения о согласии).',
    ],
    retention: 'В корпоративном режиме документы и беседы хранятся на сервере вашей организации. В демонстрационном режиме они остаются в этом браузере. Если вы отзовёте согласие, новая обработка будет заблокирована. Ранее сохранённые данные останутся на месте.',
    thirdParties: 'Мы используем услуги стороннего поставщика OpenAI, только если задана переменная OPENAI_API_KEY. Модель настраивается с помощью OPENAI_MODEL.',
    rights: 'Ваши права',
    rightsDetails: 'Вы можете запросить доступ к своим данным, их исправление, экспорт или удаление. Для этого обратитесь к администратору рабочего пространства.',
    actions: [
      'Вы можете отказаться от обработки данных с помощью ИИ. Загрузка файлов для анализа с помощью ИИ станет недоступна, но вы сможете продолжить просмотр платформы.',
      'Загруженные документы можно удалить в разделе «Центр знаний».',
      'Инициативы можно экспортировать в разделе «Проекты».',
    ],
    security: 'Безопасность',
    securityDetails: 'В подключённых рабочих пространствах браузер использует сеансовые файлы cookie с атрибутом HttpOnly. Владельцы рабочих пространств управляют правами участников и могут просматривать журнал действий.',
  },
}
