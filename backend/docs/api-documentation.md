# API Documentation (`/api/v1`)

All protected endpoints require `Authorization: Bearer <supabase_access_token>`.

## Health & Configuration
- `GET /api/v1/health` — Public health & setup status check.
- `GET /api/v1/config/ai` — Returns configured AI provider/model routing (no secrets).

## Profile
- `GET /api/v1/profile` — Get authenticated user's profile.
- `PATCH /api/v1/profile` — Update `full_name` or `preferences`.

## Subjects & Chapters
- `GET /api/v1/subjects` — List user's subjects with chapter, file, and question counts.
- `POST /api/v1/subjects` — Create a subject (auto-creates `Uncategorised` fallback chapter).
- `GET /api/v1/subjects/:id` — Get subject details.
- `PATCH /api/v1/subjects/:id` — Update subject.
- `DELETE /api/v1/subjects/:id` — Delete subject and cascade owned records.
- `GET /api/v1/subjects/:subjectId/chapters` — List chapters for a subject.
- `POST /api/v1/subjects/:subjectId/chapters` — Create a chapter.
- `PUT /api/v1/subjects/:subjectId/chapters/reorder` — Reorder chapters (`{ chapterIds: [...] }`).
- `PATCH /api/v1/chapters/:id` — Rename or renumber a chapter.
- `DELETE /api/v1/chapters/:id` — Delete chapter (reassigns questions to `Uncategorised`).

## File Upload & Signed URLs
- `GET /api/v1/files` — List uploaded PDFs (optional `?subjectId=`).
- `POST /api/v1/files/upload` — Multipart upload (`subjectId` + `files[]` PDFs); validates PDF header, hashes file, stores in private Supabase bucket, and creates `processing_jobs`.
- `GET /api/v1/files/:id/signed-url` — Generate 1-hour signed URL for viewing the original PDF.

## Processing Jobs
- `GET /api/v1/jobs` — List jobs (optional `?status=&subjectId=&limit=`).
- `GET /api/v1/jobs/:id` — Get job details.
- `POST /api/v1/jobs/:id/cancel` — Cancel an active/queued job.
- `POST /api/v1/jobs/:id/retry` — Re-queue a failed/cancelled job (resumes from last checkpoint).

## Question Bank & Export
- `GET /api/v1/questions/stats` — Dashboard metrics (subjects, papers, unique questions, source occurrences, raw extracted, awaiting review).
- `GET /api/v1/questions` — Search & filter (`subjectId`, `chapterId`, `fileId`, `reviewStatus`, `search`, `page`, `limit`, `sortBy`, `sortOrder`).
- `GET /api/v1/questions/:id` — Get question details with `question_sources`.
- `PATCH /api/v1/questions/:id` — Edit question text, chapter, number, subquestions, or figure flag.
- `GET /api/v1/export` — Download UTF-8 chapter-wise `.txt` (`?subjectId=&chapterIds=&fileId=&reviewStatus=&includeSources=true`).

## Review Queue
- `GET /api/v1/reviews` — List review items (`?status=pending&subjectId=&reviewType=`).
- `POST /api/v1/reviews/:id/approve` — Approve/reassign chapter and mark question approved.
- `POST /api/v1/reviews/:id/merge` — Merge duplicate into `target_question_id` while preserving all `question_sources`.
- `POST /api/v1/reviews/:id/reject` — Dismiss review item.
