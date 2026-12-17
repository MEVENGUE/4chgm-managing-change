type Feature = { title: string; detail: string; copy: string }
type Role = { name: string; title: string; copy: string }
type Degree = { degree: string; detail: string }

export type PublicCopy = {
  nav: {
    skip: string
    menu: string
    platform: string
    workspaces: string
    about: string
    contact: string
    email: string
    dashboard: string
    create: string
    start: string
    explore: string
  }
  home: {
    category: string
    title: [string, string]
    intro: string
    viewDemo: string
    features: [Feature, Feature, Feature, Feature]
    rolesTitle: [string, string]
    roles: [Role, Role, Role, Role]
    demo: {
      title: string
      close: string
      previous: string
      next: string
      projects: [string, string, string]
      labels: [string, string, string]
      question: string
      answer: string
    }
  }
  about: {
    label: string
    title: [string, string]
    intro: string
    topics: [string, string][]
    founder: string
    headline: string
    bio: string
    specializations: string[]
    education: [Degree, Degree]
  }
  contact: {
    title: [string, string]
    intro: string
    name: string
    subject: string
    subjects: [string, string, string, string, string]
    message: string
    placeholder: string
    send: string
    sent: string
    thanks: string
    unavailable: string
    failed: string
  }
  auth: {
    vision: [string, string]
    sandboxTitle: string
    sandboxLabel: string
    sandboxDetails: string
    sandboxEnter: string
    sandboxWarning: string
    showPassword: string
    required: string
    invalidEmail: string
    linked: string
    continueWith: string
    invitation: string
    minimum: string
    openLink: string
    passwordChanged: string
    errors: {
      oauth: string
      provider: string
      login: string
      register: string
      invalidInvitation: string
      emailTaken: string
      invalidFields: string
      offline: string
      rateLimit: string
      length: string
      forgot: string
      reset: string
    }
    insights: [string, string, string, string, string]
    progress: string
    alerts: string
  }
}
