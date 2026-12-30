# System Architecture

## Overview
`question-sorter` uses a modular PERN-style architecture paired with an isolated Python 3.12 document-processing worker and Supabase for PostgreSQL, Auth, and private Storage.

```text
React (Vite) ──▶ Express REST API (/api/v1) ──▶ Supabase Auth / PostgreSQL / Storage
                        │
                        ▼
               PostgreSQL Job Queue (claim_next_processing_job)
                        │
                        ▼
             Background Job Worker (jobWorker.js)
               ├── Stage 1: Python Worker (PyMuPDF + OpenCV + Tesseract)
               ├── Stage 2: AI Extraction (Model A via aiGateway)
               ├── Stage 3: AI Classification (Model B via aiGateway)
               └── Stage 4: Conservative Normalization + RapidFuzz + Transactional Save
```

## Key Design Decisions
1. **Stage Checkpointing & Idempotency:** Every stage (`page_extractions`, `extracted_questions`, `questions`, `question_sources`) is persisted before advancing. If classification fails, PDF extraction and question extraction are not repeated on retry.
2. **Provider-Neutral AI Gateway:** `aiGateway.js` routes `extraction` and `classification` tasks independently to configured providers (`gemini`, `groq`) with exponential backoff and compatible fallback.
3. **Provenance Preservation:** `questions` enforces `UNIQUE(user_id, subject_id, normalized_text)`. Exact duplicates insert only into `question_sources` via `save_question_with_source`. Near-duplicates detected by RapidFuzz are routed to `review_queue` for human verification.
4. **Multi-User Isolation:** Express verifies Supabase JWTs on every protected route (`requireAuth`) and scopes all queries to `req.user.id`, reinforced by PostgreSQL RLS policies.
