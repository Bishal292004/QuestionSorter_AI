# AI-Powered Chapter-Wise Question Paper Sorter

A full-stack, multi-user web application that ingests digital, scanned, and mixed question-paper PDFs (including bilingual CBSE Hindi + English papers), extracts English examination questions, classifies them into subject chapters via a provider-neutral AI gateway, deduplicates repeated questions while preserving every source-paper occurrence, and exports chapter-wise `.txt` question banks.

---

## 1. Key Features

- **Public Landing Page (`/`):** Responsive SaaS-style homepage introducing the platform, features, 4-step workflow, student benefits, and support contact (`VITE_CONTACT_EMAIL`), with dedicated `/login`, `/register`, and protected `/dashboard` routes.
- **Smooth SPA / AJAX Experience:** All CRUD operations, Review Queue actions (approve, merge, dismiss, inline edit), Question Bank filtering/pagination, and job controls update in-place without full-page reloads or losing scroll position.
- **Bilingual PDF Support (CBSE Hindi + English):** PyMuPDF font-and-script filtering strips Unicode Devanagari and legacy Hindi fonts (e.g., Kruti Dev, DevLys, Chanakya) while preserving English questions, math, and chemical symbols (`UTF-8` safe on Windows).
- **Replaceable Multi-Provider AI Gateway:** Supports **OpenRouter**, **Google Gemini** (`gemini-3.5-flash-lite`), and **Groq** with independent model routing for extraction and classification, automatic retries, fallback handling, and strict JSON validation.
- **Deduplication & Provenance:** Exact normalized deduplication + RapidFuzz near-duplicate detection, preserving every source PDF, page number, and original question number.

---

## 2. Technology Stack

- **Frontend:** React 18, Vite, JavaScript, CSS3 (mobile-responsive), React Router, Axios, Lucide Icons, Supabase Auth SDK
- **Backend:** Node.js, Express.js (ES Modules), Supabase JS SDK, Zod, Multer
- **PDF & OCR Worker:** Python 3.12, PyMuPDF (`fitz`), Tesseract OCR (`pytesseract`), OpenCV, Pillow, RapidFuzz
- **Database & Storage:** Supabase PostgreSQL (11 tables + RLS + explicit role grants + atomic RPC functions) & Private Supabase Storage
- **AI Gateway:** Replaceable provider adapters for OpenRouter, Google Gemini, and Groq

---

## 3. Project Directory Structure

```text
question-sorter/
├── frontend/
│   └── src/
│       ├── components/landing/ # Modular responsive homepage sections
│       ├── components/common/  # ProtectedRoute, ConfirmDialog, EmptyState, badges
│       ├── pages/              # HomePage, Dashboard, Subjects, Chapters, Upload, Jobs, QuestionBank, ReviewQueue, Settings
│       └── styles/theme.css    # Light SaaS theme + responsive mobile styles
├── backend/
│   ├── src/                    # Express API, AI gateway (Gemini/Groq/OpenRouter), repositories, workers
│   ├── python-worker/          # Python 3.12 PDF inspection, English-only digital extraction, OCR & RapidFuzz
│   ├── database/migrations/    # Ordered PostgreSQL SQL migrations (001–004)
│   ├── tests/                  # Node (5 tests) & Python (3 tests) suites
│   └── docs/                   # Architecture, API, troubleshooting & progress docs
├── .gitignore
└── README.md
```

---

## 4. Prerequisites (Windows)

- **Node.js** 20+ LTS (`node -v`)
- **Python** 3.12 (`python --version`)
- **Git** (`git --version`)
- **Tesseract OCR** (required for scanned PDFs)
- **Supabase** project (free tier works; data persists across localhost and deployment when sharing the same project)
- **AI API Key(s):** OpenRouter (`OPENROUTER_API_KEY`), Google Gemini (`GEMINI_API_KEY`), and/or Groq (`GROQ_API_KEY`)

### Installing Tesseract OCR on Windows
1. Download the Windows installer from UB Mannheim: https://github.com/UB-Mannheim/tesseract/wiki
2. Install to `C:\Program Files\Tesseract-OCR\`.
3. Add `C:\Program Files\Tesseract-OCR` to your Windows `PATH`, or set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `backend/python-worker/.env`.
4. Verify in a new PowerShell window:
```powershell
tesseract --version
```

---

## 5. Supabase Configuration & SQL Migrations

1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and run all 4 migration files in order:
   - `backend/database/migrations/001_initial_schema.sql`
   - `backend/database/migrations/002_rls_and_storage.sql`
   - `backend/database/migrations/003_worker_and_rpc_functions.sql`
   - `backend/database/migrations/004_table_grants.sql`
3. Verify that:
   - All 11 tables exist in `public` with RLS enabled and `authenticated`/`service_role` grants applied.
   - The private storage bucket `question-papers` was created in **Storage**.

---

## 6. Environment Setup

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in your credentials:
```powershell
Copy-Item backend\.env.example backend\.env
```
Key variables:
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (use the `service_role` secret key, not the `anon` key)
- `DATABASE_URL` (optional if using Supabase REST/RPC only)
- `OPENROUTER_API_KEY`, `GEMINI_API_KEY`, and/or `GROQ_API_KEY`
- `AI_EXTRACTION_PROVIDER`, `AI_EXTRACTION_MODEL`, `AI_CLASSIFICATION_PROVIDER`, `AI_CLASSIFICATION_MODEL`, `AI_FALLBACK_PROVIDER`, `AI_FALLBACK_MODEL` *(ensure each `AI_*` key appears only once in `backend/.env`)*
- `APP_SECRET` (any random 32+ char string)

### Python Worker (`backend/python-worker/.env`)
```powershell
Copy-Item backend\python-worker\.env.example backend\python-worker\.env
```

### Frontend (`frontend/.env`)
```powershell
Copy-Item frontend\.env.example frontend\.env
```
Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, and `VITE_CONTACT_EMAIL` (never put `SUPABASE_SERVICE_ROLE_KEY` or AI keys in `frontend/.env`).

---

## 7. Installation & Running Locally (PowerShell)

```powershell
# 1. Install backend dependencies
cd backend
npm install

# 2. Setup Python 3.12 virtual environment
cd python-worker
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..\..

# 3. Install frontend dependencies
cd frontend
npm install
cd ..
```

Run the backend API (includes in-process job worker in dev) and frontend in two PowerShell terminals:

```powershell
# Terminal 1: Backend API + Worker
cd backend
npm run dev

# Terminal 2: Frontend
cd frontend
npm run dev
```

To run the background job worker as a separate process:
```powershell
cd backend
npm run worker
```

---

## 8. Running Tests

```powershell
# Backend Node tests (5 tests)
cd backend
npm test

# Python PDF, bilingual filtering & RapidFuzz tests (3 tests)
cd backend
.\python-worker\venv\Scripts\python.exe -m unittest tests/test_python_worker.py -v

# Frontend production build check
cd frontend
npm run build
```

---

## 9. Deployment Notes

- **Shared Supabase Data:** Pointing your deployed frontend and backend to the same Supabase project preserves all users, subjects, chapters, PDFs, and questions created on `localhost`.
- **Auth Redirects:** In Supabase **Authentication → URL Configuration**, add your deployed frontend URL to **Site URL** and **Redirect URLs**.
- **CORS:** Set `FRONTEND_URL` in the deployed backend environment to your live frontend URL, and `VITE_API_BASE_URL` in the deployed frontend environment to your live backend `/api/v1` URL.

---

## 10. Documentation Index

- [Architecture](backend/docs/architecture.md)
- [API Documentation](backend/docs/api-documentation.md)
- [Troubleshooting](backend/docs/troubleshooting.md)
- [Development Progress](backend/docs/development-progress.md)
