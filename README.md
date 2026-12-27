# Sahayak AI

**An Intelligent RAG-Based Chatbot for Startup Customer Support and Lead Management**

Sahayak AI is a full-stack, multi-tenant AI support platform built for startups and small businesses. It answers customer questions strictly from each company's own uploaded documents first (**RAG-first**), falls back to general AI when appropriate, captures qualified leads with consent, escalates urgent or uncovered queries to human support, and features an interactive 3D mascot with browser voice greetings.

![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7.3-646CFF?style=flat-square&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F-000000?style=flat-square&logo=three.js&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)

---

## Table of Contents

- [Key Features](#key-features)
- [System Architecture & RAG Pipeline](#system-architecture--rag-pipeline)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Demo Accounts & Public Company Pages](#demo-accounts--public-company-pages)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Database Collections](#database-collections)
- [Security & Multi-Tenant Isolation](#security--multi-tenant-isolation)
- [Testing](#testing)
- [Roadmap & Future Enhancements](#roadmap--future-enhancements)
- [License](#license)

---

## Key Features

- **RAG-First + AI Fallback Pipeline**
  - Searches the startup's uploaded knowledge base first and cites source documents (`COMPANY_KNOWLEDGE`).
  - Falls back to general AI knowledge for unrelated questions (`GENERAL_AI`).
  - Refuses to guess uncovered company-specific details (pricing, refunds, policies, secrets) and escalates to human support (`HUMAN_SUPPORT`).
- **Per-Company Multi-Tenant Workspaces & Public Pages (`/c/:slug`)**
  - Every registered email/company receives a strictly isolated workspace keyed by `startupId`.
  - Each startup gets a shareable public chatbot page at `/c/<company-slug>` with isolated session storage and branding.
- **Knowledge Base & Document Processing**
  - Drag-and-drop uploads for **PDF** (`unpdf`), **DOCX** (`mammoth`), **TXT**, **MD**, and **CSV** up to `10 MB`.
  - Automatic text cleaning, word-boundary chunking, embedding generation, hybrid semantic + lexical search, reprocessing, downloads, and cascading deletion of chunks/embeddings.
- **Automated Consent-First Lead CRM**
  - Detects purchase intent and politely *asks permission* before collecting contact details.
  - Classifies leads as `HOT`, `WARM`, or `COLD` with Grid/Table views, search, filters, sorting, status workflows, and activity timelines.
- **Sentiment Detection & Human Escalation**
  - Identifies `Positive`, `Neutral`, `Negative`, `Frustrated`, and `Angry` customer messages.
  - Automatically creates prioritized support tickets on angry sentiment, explicit human requests, or missing company facts, with agent assignment, replies, and resolution tracking.
- **Multilingual & Voice Experience**
  - Supports 8 languages (English, हिन्दी, मराठी, Español, Français, العربية, Deutsch, 日本語) with Devanagari Hindi/Marathi detection.
  - Browser Text-to-Speech (TTS) welcome greetings with voice selection, rate, volume, mute, replay, autoplay fallback, and Speech-to-Text (STT) mic input.
- **Interactive 3D AI Mascot & Dual Theme**
  - Rigged procedural GLTF 2.0 mascot (`sahayak-mascot.glb`) built with Three.js / React Three Fiber that tracks the cursor, blinks, breathes, animates during speech, and reacts to chatbot states.
  - Global Dark / Light theme toggle persisted in `localStorage`.
- **Real-Time Analytics Dashboard**
  - Live MongoDB aggregation charts for conversations, resolution rate, lead trends, sentiment distribution, AI source split, languages, top FAQs, and quality metrics with `today`, `7d`, `30d`, `90d`, and custom date filters.

---

## System Architecture & RAG Pipeline

```mermaid
flowchart TD
    User["Customer / Admin / Agent"] --> FE["React 18 + Vite SPA (port 5173)"]
    FE -->|"REST JSON / Multipart + JWT"| API["Express.js API (port 5000)"]
    API --> Auth["JWT, RBAC, Rate Limits, Zod & Multer"]
    Auth --> Doc["Document Pipeline (unpdf, mammoth, chunker)"]
    Auth --> Chat["Chat Orchestrator (language, sentiment, lead, ticket)"]
    Doc --> Disk[("server/uploads/<startupId>/")]
    Doc --> RAG["Hybrid RAG Search (cosine + lexical/phrase)"]
    Chat --> RAG
    Chat --> LLM["AI Provider (Gemini / OpenAI / Local Synthesizer)"]
    RAG --> DB[("MongoDB / Mongoose (11 collections)")]
    Chat --> DB
    Auth --> DB
```

### Message Processing Flow

1. Resolve the active startup workspace (`startupId` from verified JWT for `/api/chat`, or `startupSlug` for `/api/chat/public`).
2. Detect language, customer sentiment, and purchase intent; persist the user message.
3. Handle active human handoffs, voluntary lead-contact submissions, or angry/explicit escalation requests immediately (`HUMAN_SUPPORT`).
4. Run hybrid vector + lexical search over the startup's `documentchunks` collection.
5. If top score ≥ `RAG_SIMILARITY_THRESHOLD` (default `0.32`) → return cited **`COMPANY_KNOWLEDGE`** answer.
6. Else if the question requires company-specific facts → abstain safely and create a **`HUMAN_SUPPORT`** ticket.
7. Else → return a **`GENERAL_AI`** fallback response.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite 7, Tailwind CSS 3, React Router 7, Framer Motion, Recharts, Lucide React, `react-dropzone` |
| **3D & Voice** | Three.js, React Three Fiber, Drei, procedural GLB mascot, Web Speech API (`speechSynthesis` & `SpeechRecognition`) |
| **Backend** | Node.js (ESM), Express.js 4, TypeScript 5, `tsx`, Zod, Helmet, CORS, `express-rate-limit`, `cookie-parser`, Multer |
| **Database** | MongoDB, Mongoose 8, `mongodb-memory-server` (persistent local dev fallback at `server/.mongo-data`) |
| **Authentication** | JWT access tokens (`15m`), rotating HttpOnly refresh tokens (`7d`, SHA-256 hashed), `bcryptjs` |
| **Documents & RAG** | `unpdf` (PDF), `mammoth` (DOCX), custom word-boundary chunker, `local-semantic-v1` (256-dim embeddings) + optional Gemini / OpenAI / Atlas `$vectorSearch` |
| **Testing** | Node native test runner (`node:test`), Supertest, Postman collection |

---

## Getting Started

### Prerequisites

- **Node.js** `>= 18` LTS (tested on `v26.15.1`)
- **npm** `>= 9` (tested on `v11.21.3`)
- **WebGL-enabled browser** (Chrome or Edge recommended for 3D mascot and voice features)
- *Optional:* MongoDB local/Atlas URI and a Gemini or OpenAI API key

### 1. Install Frontend Dependencies

```bash
npm install
```

### 2. Install Backend Dependencies

```bash
cd server
npm install
cd ..
```

### 3. Start the Backend Server

```bash
cd server
npm run dev
```

- Runs at **`http://localhost:5000`**
- Health check: **`GET http://localhost:5000/api/health`**
- When `MONGODB_URI` is left blank and `USE_IN_MEMORY_DB=true`, the backend automatically persists local WiredTiger data in `server/.mongo-data` so accounts, PDFs, leads, and settings survive restarts.

### 4. Start the Frontend Dev Server

In a second terminal from the project root:

```bash
npm run dev
```

- Runs at **`http://localhost:5173`** (Vite proxies `/api` → `http://localhost:5000`).

### Production Build & Typecheck

```bash
# Frontend
npm run typecheck
npm run build

# Backend
cd server
npm run typecheck
npm run build
npm start
```

---

## Environment Configuration

Two `.env` files configure the project (both are excluded by `.gitignore`):

### Frontend (`.env`)

```env
VITE_API_URL=/api
```

### Backend (`server/.env`)

Copy `server/.env.example` to `server/.env` if setting up a fresh clone. Key variables:

| Variable | Default / Description |
| --- | --- |
| `PORT` | `5000` |
| `CORS_ORIGIN` | `http://localhost:5173` (comma-separated allowlist) |
| `MONGODB_URI` | Leave empty for persistent local dev DB (`server/.mongo-data`), or provide a MongoDB / Atlas URI |
| `USE_IN_MEMORY_DB` | `true` for local dev without external MongoDB; `false` when using `MONGODB_URI` |
| `SEED_DEMO_DATA` | `true` to seed the initial `sahayak-demo` startup and sample records |
| `JWT_ACCESS_SECRET` | Random secret (`>= 16` chars required in production) |
| `JWT_REFRESH_SECRET` | Random secret (`>= 16` chars required in production) |
| `LLM_PROVIDER` | `gemini` \| `openai` \| `local` |
| `GEMINI_API_KEY` | Optional — enables `gemini-2.5-flash` & `text-embedding-004` |
| `OPENAI_API_KEY` | Optional — enables `gpt-4o-mini` & `text-embedding-3-small` |
| `RAG_SIMILARITY_THRESHOLD` | `0.32` (minimum score to treat retrieved chunks as `COMPANY_KNOWLEDGE`) |
| `RAG_TOP_K` / `RAG_CHUNK_SIZE` / `RAG_CHUNK_OVERLAP` | `5` / `750` / `120` |
| `USE_ATLAS_VECTOR_SEARCH` | `false` (enable only when an Atlas vector index exists on `documentchunks.embedding`) |
| `MAX_FILE_SIZE_MB` | `10` |

> **Zero-Key Mode:** Without `GEMINI_API_KEY` or `OPENAI_API_KEY`, Sahayak AI still runs end-to-end using `local-semantic-v1` embeddings and the local RAG synthesizer (`rag-local-synthesizer-v1`). Adding a key upgrades responses to full generative LLM answers while preserving the same RAG-first source grounding.

---

## Demo Accounts & Public Company Pages

When `SEED_DEMO_DATA=true`, the backend seeds one demo workspace on first run:

| Role | Email | Password |
| --- | --- | --- |
| **Startup Admin** | `admin@sahayak.ai` | `Sahayak@123` |
| **Support Agent** | `agent@sahayak.ai` | `Sahayak@123` |

- **Public Demo Chatbot:** `http://localhost:5173/c/sahayak-demo`
- **Your Own Company Page:** Sign up at `/register` with your email and company name, upload your PDFs/FAQs under **Knowledge Base**, then click **Open Company Page** inside **Settings** or **AI Chatbot** (e.g., `/c/your-company-slug`).

---

## Project Structure

```text
project/
├── .env                          # Frontend Vite API configuration
├── index.html                    # Entry HTML & anti-flash theme loader
├── package.json                  # Frontend scripts & dependencies
├── vite.config.ts                # '@' alias & /api -> localhost:5000 proxy
├── tailwind.config.js            # Design system tokens & dark mode config
├── public/
│   ├── favicon.svg
│   ├── images/sahayak-hero-robot.jpg
│   └── models/sahayak-mascot.glb # Active rigged 3D mascot
├── scripts/
│   └── generate-mascot-glb.mjs   # Procedural GLTF 2.0 mascot generator
├── src/
│   ├── App.tsx                   # Routes (/, /c/:slug, /login, /register, /app/*)
│   ├── index.css                 # Theme CSS variables & glassmorphism utilities
│   ├── context/                  # AuthContext & ThemeContext
│   ├── layouts/                  # DashboardLayout (sidebar, topbar, helper widget)
│   ├── lib/                      # api.ts (JWT + refresh), tts.ts (SpeechSynthesis)
│   ├── components/               # ChatDemo, Robot3D, LazyRobot3D, AmbientBackground, ui
│   └── pages/
│       ├── LandingPage.tsx       # Hero 3D mascot, auto-greeting & live demo
│       ├── PublicCompanyChatPage.tsx # Shareable isolated /c/:slug chat page
│       ├── AuthPage.tsx          # Sign In, Sign Up, Forgot & Reset Password
│       └── dashboard/            # Overview, Chatbot, KnowledgeBase, Documents,
│                                 # Leads, Conversations, Support, Analytics, Settings
└── server/
    ├── .env / .env.example       # Backend configuration
    ├── package.json              # Backend scripts & dependencies
    ├── postman/                  # Ready-to-import Postman collection
    ├── tests/api.test.ts         # Automated 10-scenario integration test suite
    └── src/
        ├── index.ts / app.ts     # Bootstrap & Express middleware pipeline
        ├── config/               # db.ts (Atlas/local/WiredTiger) & env.ts
        ├── middleware/           # auth, errorHandler, rateLimiter, upload, validate
        ├── models/               # 11 multi-tenant Mongoose schemas
        ├── routes/               # 12 REST routers mounted under /api
        ├── controllers/          # Request handlers
        ├── services/             # aiProvider, chat, document, embedding, language,
        │                         # lead, rag, seed, sentiment, token
        └── utils/                # asyncHandler, logger, pagination, slug
```

---

## API Reference

| Prefix | Methods & Key Endpoints | Access |
| --- | --- | --- |
| `/api/health` | `GET /` (API, DB & AI provider status) | Public |
| `/api/auth` | `POST /register`, `/login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`; `GET /me`; `POST /change-password` | Public / Authenticated |
| `/api/users` | `GET/PATCH /me`; `GET /team`; `POST /team/invite`; `DELETE /team/:id` | Authenticated / `STARTUP_ADMIN` |
| `/api/startups` | `GET /public/:slug`; `GET/PATCH /me`; `POST /` | Public (`:slug`) / `STARTUP_ADMIN` |
| `/api/chat` | `GET /status`; `POST /public`; `GET /public/:conversationId/messages`; `POST /` | Public (session-scoped) / Authenticated |
| `/api/knowledge-base` | `GET /`; `GET/POST /search`; `POST /upload`; `GET /:id`; `PUT /:id`; `POST /:id/reprocess`; `DELETE /:id` | `ADMIN` (read/search also `AGENT`) |
| `/api/documents` | `GET /`; `POST /`, `/upload`; `GET /:id`, `/:id/download`; `PUT /:id`; `POST /:id/reprocess`; `DELETE /:id` | `ADMIN` (read/download also `AGENT`) |
| `/api/leads` | `GET/POST /`; `GET/PATCH/DELETE /:id` | `ADMIN` / `AGENT` (`DELETE` Admin only) |
| `/api/conversations` | `GET /`; `GET /:id`; `PATCH /:id/status`; `DELETE /:id` | `ADMIN` / `AGENT` (`DELETE` Admin only) |
| `/api/support` | `GET/POST /`; `POST /:id/assign`, `/:id/respond`; `PATCH /:id/status` | `ADMIN` / `AGENT` |
| `/api/analytics` | `GET /`, `/overview` (`?range=today\|7d\|30d\|90d\|custom&from=&to=`) | `ADMIN` / `AGENT` |
| `/api/settings` | `GET /`; `PATCH /`; `POST /reindex` | `ADMIN` (`GET` also `AGENT`) |

---

## Database Collections

All 11 active Mongoose models live in `server/src/models/`:

| Collection | Purpose |
| --- | --- |
| `users` | Accounts, `bcryptjs` password hashes (`select: false`), RBAC role, and `startupId` |
| `startups` | Company profiles, unique public `slug`, plan metadata, and owner reference |
| `documents` | Uploaded file metadata, disk path, status (`UPLOADED`/`PROCESSING`/`COMPLETED`/`FAILED`), and chunk count |
| `documentchunks` | Extracted text chunks with embedding vectors and unique `{ startupId, documentId, chunkIndex }` index |
| `conversations` | Chat threads, channel, detected language, sentiment, handoff status, and linked lead |
| `messages` | Full message log with `source`, cited `sourceDocuments`, `confidence`, `sentimentScore`, and `latencyMs` |
| `leads` | Consent-verified leads (`HOT`/`WARM`/`COLD`), status workflow, and activity timeline |
| `supporttickets` | Escalated tickets (`OPEN` → `ASSIGNED` → `IN_PROGRESS` → `RESOLVED` → `CLOSED`) and agent replies |
| `chatbotsettings` | Per-startup assistant name, welcome message, TTS voice settings, languages, and RAG threshold |
| `refreshtokens` | SHA-256 hashed refresh tokens with MongoDB TTL expiration for rotation and logout |
| `passwordresettokens` | One-time SHA-256 hashed reset tokens with TTL expiration |

---

## Security & Multi-Tenant Isolation

- **Strict tenant scoping:** Protected queries always derive `startupId` from the verified JWT (`req.auth.startupId`) — never from client payloads. Cross-tenant resource access returns `404 NOT_FOUND`.
- **Authentication:** Short-lived JWT access tokens (`15m`), rotating HttpOnly refresh cookies (`7d`), `bcryptjs` hashing, and role enforcement (`STARTUP_ADMIN` cannot be forged via `/api/auth/register`).
- **Hardening:** `helmet` headers, explicit CORS allowlist, `express-rate-limit` (global, auth, and chat limiters), `zod` schema validation, `escapeRegex()` search protection, and Multer file type/MIME/`10 MB` size restrictions.
- **Upload isolation:** Files are stored inside `server/uploads/<startupId>/` and public chat history fetches require matching `sessionId`.

---

## Testing

### Automated Integration Suite

Run the backend Supertest suite covering health, pricing RAG, general AI fallback, safe abstention, multi-doc retrieval, strict multi-tenant isolation, Hindi/Marathi support, consent-first lead capture, angry sentiment escalation, cascading doc deletion, and real analytics:

```bash
cd server
npm test
```

> **Tip:** To avoid locking `server/.mongo-data` while the dev server is running, run with `NODE_ENV=test` (in PowerShell: `$env:NODE_ENV='test'; npm.cmd test`).

### Manual API Testing

Import [`server/postman/Sahayak_AI.postman_collection.json`](server/postman/Sahayak_AI.postman_collection.json) into Postman.

---

## Roadmap & Future Enhancements

- [ ] OCR pipeline for scanned, image-only PDFs
- [ ] Real-time WebSocket / Socket.IO push updates for live human agent handoff
- [ ] Official WhatsApp Cloud API, Slack Bot, and SMTP email integrations
- [ ] Embeddable `<script>` chat widget generator for external websites
- [ ] Automated Playwright / Cypress end-to-end UI tests
- [ ] Dockerfiles and cloud deployment configs (Vercel + Render + MongoDB Atlas)

---


