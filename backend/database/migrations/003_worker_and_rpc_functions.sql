-- ============================================================================
-- Migration 003: Atomic Worker RPC Functions & Transactional Helpers
-- ============================================================================

-- Safely claim the next pending or stale-locked processing job
CREATE OR REPLACE FUNCTION public.claim_next_processing_job(
  p_worker_id TEXT,
  p_stale_lock_ms INTEGER DEFAULT 300000
)
RETURNS SETOF public.processing_jobs
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_job_id UUID;
BEGIN
  SELECT pj.id INTO v_job_id
  FROM public.processing_jobs pj
  WHERE (
    pj.status IN ('queued', 'uploaded')
    OR (pj.status = 'retry_waiting' AND (pj.next_retry_at IS NULL OR pj.next_retry_at <= NOW()))
    OR (
      pj.status IN (
        'inspecting', 'extracting_text', 'extracting_questions',
        'classifying_questions', 'validating', 'checking_duplicates', 'saving'
      )
      AND pj.locked_at IS NOT NULL
      AND pj.locked_at < NOW() - (p_stale_lock_ms || ' milliseconds')::interval
    )
  )
  AND pj.attempts < pj.max_attempts
  ORDER BY pj.created_at ASC
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF v_job_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  UPDATE public.processing_jobs
  SET
    worker_id = p_worker_id,
    locked_at = NOW(),
    heartbeat_at = NOW(),
    started_at = COALESCE(started_at, NOW()),
    attempts = attempts + 1,
    updated_at = NOW()
  WHERE id = v_job_id
  RETURNING *;
END;
$$;

-- Transactional helper: upsert unique question & record source occurrence
CREATE OR REPLACE FUNCTION public.save_question_with_source(
  p_user_id UUID,
  p_subject_id UUID,
  p_chapter_id UUID,
  p_question_number TEXT,
  p_question_text TEXT,
  p_normalized_text TEXT,
  p_subquestions JSONB,
  p_has_figure BOOLEAN,
  p_review_status TEXT,
  p_ai_confidence NUMERIC,
  p_file_id UUID,
  p_original_question_number TEXT,
  p_original_page_number INTEGER,
  p_original_wording TEXT,
  p_occurrence_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  question_id UUID,
  was_duplicate BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_question_id UUID;
  v_was_duplicate BOOLEAN := FALSE;
BEGIN
  SELECT q.id INTO v_question_id
  FROM public.questions q
  WHERE q.user_id = p_user_id
    AND q.subject_id = p_subject_id
    AND q.normalized_text = p_normalized_text
  LIMIT 1;

  IF v_question_id IS NOT NULL THEN
    v_was_duplicate := TRUE;
  ELSE
    INSERT INTO public.questions (
      user_id, subject_id, chapter_id, question_number,
      question_text, normalized_text, subquestions, has_figure,
      review_status, ai_confidence
    )
    VALUES (
      p_user_id, p_subject_id, p_chapter_id, p_question_number,
      p_question_text, p_normalized_text, COALESCE(p_subquestions, '[]'::jsonb), p_has_figure,
      p_review_status, p_ai_confidence
    )
    RETURNING id INTO v_question_id;
  END IF;

  INSERT INTO public.question_sources (
    user_id, question_id, file_id, original_question_number,
    original_page_number, original_wording, occurrence_metadata
  )
  VALUES (
    p_user_id, v_question_id, p_file_id, COALESCE(p_original_question_number, ''),
    p_original_page_number, p_original_wording, COALESCE(p_occurrence_metadata, '{}'::jsonb)
  )
  ON CONFLICT ON CONSTRAINT uq_question_sources_occurrence DO NOTHING;

  RETURN QUERY SELECT v_question_id, v_was_duplicate;
END;
$$;
