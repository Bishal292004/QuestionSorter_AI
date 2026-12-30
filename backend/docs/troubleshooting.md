# Troubleshooting Guide

## Common Errors & Solutions

| Error | First Place to Check | Resolution |
|---|---|---|
| `503 SERVICE_UNAVAILABLE` (`Supabase is not configured`) | `backend/.env` | Add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. |
| `TesseractNotFoundError` | Tesseract installation & `PATH` | Install Tesseract OCR for Windows and set `TESSERACT_CMD` in `backend/python-worker/.env`. |
| `401 Unauthorized` | Browser session / `Authorization` header | Sign in again; ensure `frontend/.env` and `backend/.env` point to the same Supabase project. |
| `429 Too Many Requests` (AI) | `ai_usage_logs` table | `retryManager.js` retries with backoff; configure a fallback provider (`AI_FALLBACK_PROVIDER`) in `backend/.env`. |
| `INVALID_AI_JSON` | `ai_usage_logs` & prompt version | Check model compatibility; ensure the selected model supports JSON output. |
| `Storage upload failed` | Supabase Storage policies | Run `002_rls_and_storage.sql` and verify the `question-papers` bucket exists. |
| Jobs stuck in `extracting_text` | Worker logs & `WORKER_STALE_LOCK_MS` | Restart worker; `claim_next_processing_job` automatically recovers stale locks after `WORKER_STALE_LOCK_MS`. |
