-- ============================================================================
-- Migration 001: Initial Schema for AI-Powered Chapter-Wise Question Paper Sorter
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper trigger function to auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. profiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. subjects
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_subjects_user_name UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_subjects_user_id ON public.subjects(user_id);

CREATE TRIGGER trg_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. chapters
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.chapters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  chapter_number INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  is_uncategorised BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_chapters_subject_name UNIQUE (subject_id, name)
);

CREATE INDEX IF NOT EXISTS idx_chapters_user_id ON public.chapters(user_id);
CREATE INDEX IF NOT EXISTS idx_chapters_subject_order ON public.chapters(subject_id, chapter_number);

CREATE TRIGGER trg_chapters_updated_at
  BEFORE UPDATE ON public.chapters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. uploaded_files
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.uploaded_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'question-papers',
  storage_path TEXT NOT NULL,
  file_hash TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  page_count INTEGER,
  pdf_type TEXT NOT NULL DEFAULT 'unknown' CHECK (pdf_type IN ('digital', 'scanned', 'mixed', 'unknown')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_uploaded_files_user_subject_hash UNIQUE (user_id, subject_id, file_hash)
);

CREATE INDEX IF NOT EXISTS idx_uploaded_files_user_id ON public.uploaded_files(user_id);
CREATE INDEX IF NOT EXISTS idx_uploaded_files_subject_id ON public.uploaded_files(subject_id);

-- ----------------------------------------------------------------------------
-- 5. processing_jobs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.uploaded_files(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (
    status IN (
      'uploaded', 'queued', 'inspecting', 'extracting_text',
      'extracting_questions', 'classifying_questions', 'validating',
      'checking_duplicates', 'saving', 'completed',
      'retry_waiting', 'failed', 'cancelled'
    )
  ),
  current_stage TEXT NOT NULL DEFAULT 'queued',
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  worker_id TEXT,
  locked_at TIMESTAMPTZ,
  heartbeat_at TIMESTAMPTZ,
  next_retry_at TIMESTAMPTZ,
  last_error TEXT,
  error_details JSONB,
  stage_checkpoints JSONB NOT NULL DEFAULT '{}'::jsonb,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_processing_jobs_user_id ON public.processing_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_file_id ON public.processing_jobs(file_id);
CREATE INDEX IF NOT EXISTS idx_processing_jobs_status_retry ON public.processing_jobs(status, next_retry_at);

CREATE TRIGGER trg_processing_jobs_updated_at
  BEFORE UPDATE ON public.processing_jobs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. page_extractions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.page_extractions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.uploaded_files(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL CHECK (page_number >= 1),
  extracted_text TEXT NOT NULL DEFAULT '',
  extraction_method TEXT NOT NULL CHECK (extraction_method IN ('digital', 'ocr', 'empty')),
  char_count INTEGER NOT NULL DEFAULT 0,
  ocr_confidence NUMERIC(5,2),
  has_figure BOOLEAN NOT NULL DEFAULT FALSE,
  quality_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_page_extractions_file_page UNIQUE (file_id, page_number)
);

CREATE INDEX IF NOT EXISTS idx_page_extractions_file_id ON public.page_extractions(file_id);

-- ----------------------------------------------------------------------------
-- 7. extracted_questions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.extracted_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.uploaded_files(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.processing_jobs(id) ON DELETE CASCADE,
  stable_temp_id TEXT NOT NULL,
  question_number TEXT,
  question_text TEXT NOT NULL,
  subquestions JSONB NOT NULL DEFAULT '[]'::jsonb,
  page_number INTEGER NOT NULL CHECK (page_number >= 1),
  has_figure BOOLEAN NOT NULL DEFAULT FALSE,
  predicted_chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL,
  ai_confidence NUMERIC(4,3),
  classification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    classification_status IN ('pending', 'classified', 'review_required', 'failed')
  ),
  review_reason TEXT,
  is_finalized BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_extracted_questions_file_temp UNIQUE (file_id, stable_temp_id)
);

CREATE INDEX IF NOT EXISTS idx_extracted_questions_job_id ON public.extracted_questions(job_id);
CREATE INDEX IF NOT EXISTS idx_extracted_questions_file_id ON public.extracted_questions(file_id);

-- ----------------------------------------------------------------------------
-- 8. questions (Final unique question bank)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  chapter_id UUID NOT NULL REFERENCES public.chapters(id) ON DELETE RESTRICT,
  question_number TEXT,
  question_text TEXT NOT NULL,
  normalized_text TEXT NOT NULL,
  subquestions JSONB NOT NULL DEFAULT '[]'::jsonb,
  has_figure BOOLEAN NOT NULL DEFAULT FALSE,
  review_status TEXT NOT NULL DEFAULT 'approved' CHECK (
    review_status IN ('approved', 'review_required', 'edited', 'rejected')
  ),
  ai_confidence NUMERIC(4,3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_questions_user_subject_norm UNIQUE (user_id, subject_id, normalized_text)
);

CREATE INDEX IF NOT EXISTS idx_questions_user_subject ON public.questions(user_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_questions_chapter_id ON public.questions(chapter_id);
CREATE INDEX IF NOT EXISTS idx_questions_review_status ON public.questions(review_status);

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. question_sources (Preserves every paper occurrence)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.question_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES public.uploaded_files(id) ON DELETE CASCADE,
  original_question_number TEXT NOT NULL DEFAULT '',
  original_page_number INTEGER NOT NULL CHECK (original_page_number >= 1),
  original_wording TEXT,
  occurrence_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_question_sources_occurrence UNIQUE (question_id, file_id, original_page_number, original_question_number)
);

CREATE INDEX IF NOT EXISTS idx_question_sources_question_id ON public.question_sources(question_id);
CREATE INDEX IF NOT EXISTS idx_question_sources_file_id ON public.question_sources(file_id);

-- ----------------------------------------------------------------------------
-- 10. ai_usage_logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  job_id UUID REFERENCES public.processing_jobs(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  task TEXT NOT NULL,
  prompt_version TEXT,
  status TEXT NOT NULL CHECK (status IN ('success', 'error', 'retried')),
  latency_ms INTEGER,
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  total_tokens INTEGER,
  error_code TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_job_id ON public.ai_usage_logs(job_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_logs_user_id ON public.ai_usage_logs(user_id);

-- ----------------------------------------------------------------------------
-- 11. review_queue
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.review_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  file_id UUID REFERENCES public.uploaded_files(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
  extracted_question_id UUID REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  candidate_duplicate_question_id UUID REFERENCES public.questions(id) ON DELETE SET NULL,
  review_type TEXT NOT NULL CHECK (
    review_type IN (
      'uncertain_classification',
      'poor_ocr',
      'extraction_anomaly',
      'near_duplicate',
      'uncategorised',
      'missing_reference'
    )
  ),
  reason TEXT NOT NULL,
  ai_confidence NUMERIC(4,3),
  similarity_score NUMERIC(5,2),
  suggested_chapter_id UUID REFERENCES public.chapters(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'merged', 'rejected', 'resolved')
  ),
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_queue_user_status ON public.review_queue(user_id, status);
CREATE INDEX IF NOT EXISTS idx_review_queue_subject_id ON public.review_queue(subject_id);

CREATE TRIGGER trg_review_queue_updated_at
  BEFORE UPDATE ON public.review_queue
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
