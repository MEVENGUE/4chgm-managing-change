import type { Locale } from '../config'

type Terms = {
  introduction: string
  service: string
  serviceDetails: string
  use: string
  useDetails: string
  ai: string
  aiDetails: string
  liability: string
  liabilityDetails: string
}

export const terms: Record<Locale, Terms> = {
  fr: {
    introduction: 'En utilisant 4CHGM — Managing Change, vous acceptez les présentes conditions d’utilisation qui régissent l’accès à notre plateforme de conduite du changement assistée par l’IA.',
    service: 'Services proposés',
    serviceDetails: '4CHGM propose aux entreprises des tableaux de bord, un copilote IA et des outils d’analyse et de pilotage de la transformation, sur abonnement ou à l’essai.',
    use: 'Règles d’utilisation',
    useDetails: 'Vous vous engagez à ne pas faire un usage abusif de la plateforme, tenter d’y accéder sans autorisation ou y importer de contenu illicite. Les administrateurs de l’entreprise peuvent faire appliquer les règles de leur organisation.',
    ai: 'Résultats générés par l’IA',
    aiDetails: 'Les analyses générées par l’IA sont fournies à titre indicatif. Toute décision cruciale pour l’entreprise nécessite une validation humaine.',
    liability: 'Responsabilité',
    liabilityDetails: 'Dans les limites autorisées par la loi, le service est fourni en l’état. Consultez votre contrat d’entreprise pour connaître les engagements de niveau de service (SLA).',
  },
  en: {
    introduction: 'By using 4CHGM — Managing Change, you agree to these Terms of Service governing access to our AI-powered change management platform.',
    service: 'Service',
    serviceDetails: '4CHGM provides enterprise dashboards, an AI copilot, analytics, and transformation management tools on a subscription or trial basis.',
    use: 'Acceptable use',
    useDetails: 'You agree not to misuse the platform, attempt unauthorized access, or upload unlawful content. Enterprise administrators may enforce their organization’s policies.',
    ai: 'AI outputs',
    aiDetails: 'AI-generated insights are advisory. Critical business decisions require human validation.',
    liability: 'Liability',
    liabilityDetails: 'The service is provided as is to the extent permitted by law. See your enterprise agreement for service level agreement (SLA) terms.',
  },
  de: {
    introduction: 'Mit der Nutzung von 4CHGM — Managing Change stimmen Sie diesen Nutzungsbedingungen zu. Sie regeln den Zugang zu unserer KI-gestützten Plattform für Veränderungsmanagement.',
    service: 'Leistungsumfang',
    serviceDetails: '4CHGM bietet Unternehmen Dashboards, einen KI-Copiloten sowie Werkzeuge zur Analyse und Steuerung von Transformationsprozessen im Abonnement oder zur Probe an.',
    use: 'Zulässige Nutzung',
    useDetails: 'Sie verpflichten sich, die Plattform nicht zu missbrauchen, keine unbefugten Zugriffsversuche zu unternehmen und keine rechtswidrigen Inhalte hochzuladen. Unternehmensadministratoren können die Richtlinien ihrer Organisation durchsetzen.',
    ai: 'KI-generierte Ergebnisse',
    aiDetails: 'KI-generierte Analysen dienen der Orientierung. Kritische Geschäftsentscheidungen müssen von Menschen geprüft und bestätigt werden.',
    liability: 'Haftung',
    liabilityDetails: 'Soweit gesetzlich zulässig, wird der Dienst in der vorliegenden Form bereitgestellt. Die vereinbarten Serviceleistungen (SLA) finden Sie in Ihrem Unternehmensvertrag.',
  },
  zh: {
    introduction: '使用 4CHGM — Managing Change 即表示您同意本服务条款。本条款规定了访问我们由 AI 驱动的变革管理平台的条件。',
    service: '服务内容',
    serviceDetails: '4CHGM 以订阅或试用的形式提供企业仪表板、AI 副驾驶、数据分析和转型管理工具。',
    use: '使用规范',
    useDetails: '您同意不滥用平台、不尝试未经授权的访问，也不上传违法内容。企业管理员可执行其组织的相关规定。',
    ai: 'AI 生成的结果',
    aiDetails: 'AI 生成的分析结果仅供参考。重大业务决策必须经过人工审核确认。',
    liability: '责任',
    liabilityDetails: '在法律允许的范围内，本服务按现状提供。有关服务级别协议（SLA）的条款，请参阅您的企业合同。',
  },
  ja: {
    introduction: '4CHGM — Managing Change をご利用いただくことにより、AI を活用した当社の変革管理プラットフォームへのアクセスに関する本利用規約に同意したものとみなされます。',
    service: 'サービス内容',
    serviceDetails: '4CHGM は、企業向けダッシュボード、AI コパイロット、分析機能、変革管理ツールを、サブスクリプションまたは試用版で提供します。',
    use: '利用上のルール',
    useDetails: '利用者は、プラットフォームの悪用、不正アクセスの試み、違法なコンテンツのアップロードを行わないことに同意するものとします。企業の管理者は、所属組織のポリシーを適用できます。',
    ai: 'AI の出力結果',
    aiDetails: 'AI が生成する分析結果は参考情報です。経営上の重要な意思決定には、人による確認と承認が必要です。',
    liability: '責任',
    liabilityDetails: '本サービスは、法令で認められる範囲において現状のまま提供されます。サービスレベル契約（SLA）の条件については、法人契約をご確認ください。',
  },
  ru: {
    introduction: 'Используя 4CHGM — Managing Change, вы принимаете настоящие условия, которые регулируют доступ к нашей платформе управления изменениями на базе искусственного интеллекта.',
    service: 'Сервис',
    serviceDetails: '4CHGM предоставляет корпоративные панели мониторинга, ИИ-помощника, средства аналитики и инструменты управления трансформацией по подписке или в рамках пробного периода.',
    use: 'Правила использования',
    useDetails: 'Вы обязуетесь не злоупотреблять возможностями платформы, не пытаться получить несанкционированный доступ и не загружать незаконные материалы. Корпоративные администраторы могут обеспечивать соблюдение правил своей организации.',
    ai: 'Результаты работы ИИ',
    aiDetails: 'Выводы ИИ носят рекомендательный характер. Критически важные для бизнеса решения требуют проверки и подтверждения человеком.',
    liability: 'Ответственность',
    liabilityDetails: 'В пределах, допускаемых законом, сервис предоставляется «как есть». Условия соглашения об уровне обслуживания (SLA) указаны в вашем корпоративном договоре.',
  },
}
