<div align="center">

# 4CHGM — Managing Change

**AI-Powered Enterprise Operating System for Organizational Transformation**

[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?style=flat-square&logo=vercel)](https://vercel.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

*Cinematic enterprise UX · Role-based workspaces · Live portfolio intelligence · AI copilot*

[Live Demo](https://4chgm-managing-change.vercel.app/) · [Guide de mise en service](docs/exploitation.md) · [Report Bug](https://github.com/MEVENGUE/4chgm-managing-change/issues)

</div>

---

## Vision

4CHGM centralise les initiatives d’une organisation, leurs budgets, leurs dépendances et leurs risques. Les responsables disposent de vues par métier et d’un rapport exportable. Les droits d’accès sont attribués séparément des vues métier.

**[Guide de mise en service et de vérification](docs/exploitation.md)** · La démonstration fonctionne dans le navigateur. Les comptes partagés nécessitent FastAPI et une base de données.

> Built by [Franck Mevengue](https://www.linkedin.com/in/franck-mevengue-839028207/) — Cloud Architecture & DevOps student at SUPINFO Paris.

---

## Highlights

| Capability | Description |
|---|---|
| **Cinematic login** | Neural globe (R3F), floating AI insight cards, ambient engine, glassmorphism |
| **Role workspaces** | Executive · Engineering · Transformation · Finance — RBAC-aware navigation |
| **Live intelligence** | Portfolio changes propagate to analytics, risks, roadmap, notifications |
| **AI Copilot** | Chat OpenAI, upload de documents (.txt/.md/.csv/.json), accord explicite, citations Knowledge |
| **Knowledge Center** | Ingestion de documents, recherche sémantique, alimente Copilot + Analytics en temps réel |
| **Mermaid Studio** | Édition live, génération IA OpenAI, export PNG haute résolution |
| **Executive reports** | Portfolio summaries, text export and print to PDF |
| **Dashboard personalization** | Drag-and-drop widgets per workspace (`dnd-kit`) |
| **i18n** | EN · FR · DE · ZH · JA · RU |
| **Product pages** | About · Contact · Privacy · Terms · Cookies |

---

## Architecture

```mermaid
flowchart TB
  subgraph Client["Browser (Next.js 14 App Router)"]
    UI[Dashboard & Marketing UI]
    LS[(Préférences et projets de démo)]
    UI --> LS
  end

  subgraph Edge["Vercel Edge"]
    MW[Middleware — auth routes]
    API["/api/contact — Serverless"]
  end

  subgraph Optional["Optional backend"]
    FAST[FastAPI — backend/]
  end

  subgraph External["External services"]
    RESEND[Resend — contact emails]
  end

  UI --> MW
  UI --> API
  API --> RESEND
  UI --> GW["Next.js /api/gateway"]
  GW --> FAST
  FAST --> DB[(PostgreSQL)]
```

**Vercel previews** use a browser sandbox unless a dedicated `NEXT_PUBLIC_PREVIEW_API_URL` is configured. No external database required. The FastAPI scaffold in `backend/` is optional and deploys separately (Railway, Render, Fly.io…).

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Framework | Next.js 14 · App Router · Middleware |
| Language | TypeScript |
| Styling | Tailwind CSS · CSS design tokens · glass panels |
| Motion | Framer Motion · ambient CSS engine |
| 3D | React Three Fiber · Drei · Three.js |
| Charts | Recharts |
| DnD | dnd-kit |
| Diagrams | Mermaid |
| Email API | Resend (optional) |
| Backend (optional) | FastAPI · Python |

---

## Quick Start

### Prerequisites

- **Node.js** ≥ 18.17
- **npm** ≥ 9

### Local development

```bash
git clone https://github.com/MEVENGUE/4chgm-managing-change.git
cd 4chgm-managing-change
npm ci
cp .env.example .env.local   # optional
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) → redirects to `/login`.

**Demo:** use the dedicated sandbox button. It never asks for an email or password. See [the operating guide](docs/exploitation.md) before connecting a shared backend.

### Production build

```bash
npm run build
npm run start
```

---

## Déploiement Vercel

### Option A — Dashboard (recommandé)

1. Va sur [vercel.com/new](https://vercel.com/new)
2. **Import Git Repository** → sélectionne [`MEVENGUE/4chgm-managing-change`](https://github.com/MEVENGUE/4chgm-managing-change)
3. Vercel détecte **Next.js** automatiquement — ne change rien :
   - **Framework Preset:** Next.js
   - **Build Command:** `npm run build`
   - **Output Directory:** *(laisser vide — auto)*
   - **Install Command:** `npm install`
   - **Node.js Version:** 22.x
4. Ajoute les variables d'environnement (voir tableau ci-dessous)
5. Clique **Deploy**

### Option B — Vercel CLI

```bash
npm i -g vercel
vercel login
vercel link
vercel env pull .env.local   # sync env from Vercel
vercel --prod
```

### Option C — One-click

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/MEVENGUE/4chgm-managing-change&env=CONTACT_TO_EMAIL&envDescription=Email%20de%20r%C3%A9ception%20du%20formulaire%20contact&project-name=4chgm-managing-change)

---

## Configuration des variables d'environnement

Configure dans **Vercel → Project → Settings → Environment Variables** (Production + Preview + Development).

| Variable | Requis | Description |
|---|---|---|
| `CONTACT_TO_EMAIL` | Recommandé | Email qui reçoit les messages du formulaire contact |
| `RESEND_API_KEY` | Optionnel | Clé API [Resend](https://resend.com) — sans clé, le formulaire signale son indisponibilité |
| `CONTACT_FROM_EMAIL` | Optionnel | Expéditeur Resend (ex. `4CHGM <noreply@ton-domaine.com>`) — domaine vérifié requis en prod |
| `CHGM_API_URL` | Optionnel | Origine de FastAPI pour la passerelle. Prioritaire sur `NEXT_PUBLIC_API_URL`. Sans ces deux variables, le site propose la démonstration locale. |
| `NEXT_PUBLIC_APP_URL` | Optionnel | URL publique de l'app (ex. `https://4chgm.vercel.app`) |

Copie locale : `.env.example` → `.env.local`

### Resend — étapes rapides

1. Crée un compte sur [resend.com](https://resend.com)
2. Ajoute et vérifie ton domaine (ou utilise `onboarding@resend.dev` pour les tests)
3. Génère une API key → `RESEND_API_KEY`
4. Redéploie sur Vercel

---

## Déploiement Railway

Consulter le [guide de mise en service](docs/exploitation.md) et le [README du serveur](backend/README.md). Déployer le serveur et vérifier `/health/ready` avant de reconstruire le frontend avec `CHGM_API_URL`.

## Structure du projet

```
4chgm-managing-change/
├── src/
│   ├── app/                  # Routes App Router (dashboard, auth, marketing, api)
│   ├── components/
│   │   ├── ambient/          # Cinematic background engine
│   │   ├── 3d/               # NeuralGlobe (R3F)
│   │   ├── cinematic/        # Hero scene, floating cards, parallax
│   │   ├── dashboard/        # Widgets, role-based views
│   │   └── ...
│   ├── lib/                  # Intelligence engine, insights, RBAC, reports
│   ├── providers/            # Auth, theme, i18n, copilot, projects
│   ├── services/             # Mock + API-ready services
│   └── styles/               # Design tokens, theme, ambient CSS
├── backend/                  # FastAPI — Railway (root dir: backend/)
│   ├── railway.toml
│   └── Procfile
├── public/                   # favicon, static assets
├── vercel.json               # Region CDG1 (Paris) + security headers
├── .env.example
└── next.config.js
```

---

## Routes principales

| Route | Accès | Description |
|---|---|---|
| `/login` | Public | Cinematic auth + neural globe |
| `/dashboard` | Auth | Role-based executive dashboard |
| `/dashboard/ai` | Auth | AI Copilot |
| `/dashboard/projects` | Auth | Initiatives partagées ou démonstration locale |
| `/dashboard/team` | Auth | Invitations, droits et journal |
| `/dashboard/settings` | Auth | Profil et préférences |
| `/dashboard/knowledge` | Auth | Knowledge center |
| `/about` | Public | Product & founder story |
| `/contact` | Public | Enterprise contact form |
| `/api/contact` | API | Resend integration |

---

## Scripts

| Command | Action |
|---|---|
| `npm run dev` | Dev server (port 3000) |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint |

---

## Troubleshooting

Le [guide de mise en service](docs/exploitation.md) détaille les erreurs de déploiement, les tests et les fonctionnalités qui nécessitent un fournisseur externe.

## Author

**Franck Mevengue**  
Master Architecture Cloud, Systèmes & Réseaux — SUPINFO Paris

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Franck_Mevengue-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/franck-mevengue-839028207/)
[![GitHub](https://img.shields.io/badge/GitHub-MEVENGUE-181717?style=flat-square&logo=github)](https://github.com/MEVENGUE)
[![Email](https://img.shields.io/badge/Email-mevengueengofranck@gmail.com-EA4335?style=flat-square&logo=gmail&logoColor=white)](mailto:mevengueengofranck@gmail.com)

---

<div align="center">

**4CHGM — Managing Change** · v0.1.0

*Transform organizations. Ship change. Decide with intelligence.*

</div>
