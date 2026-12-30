import fs from 'fs';
import os from 'os';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env, getSetupStatus } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { logger } from '../utils/logger.js';
import { normalizeQuestionText } from '../utils/textNormalizer.js';
import { jobRepository } from '../repositories/jobRepository.js';
import { fileRepository } from '../repositories/fileRepository.js';
import { subjectRepository } from '../repositories/subjectRepository.js';
import { chapterRepository } from '../repositories/chapterRepository.js';
import { questionRepository } from '../repositories/questionRepository.js';
import { pythonBridge } from '../services/pythonBridge.js';
import { questionExtractionService } from '../services/ai/questionExtractionService.js';
import { chapterClassificationService } from '../services/ai/chapterClassificationService.js';
import { duplicateService } from '../services/duplicateService.js';

const WORKER_ID = `worker-${os.hostname()}-${process.pid}-${uuidv4().slice(0, 8)}`;

async function downloadPdfToTemp(fileRecord) {
  const { data, error } = await supabaseAdmin.storage
    .from(fileRecord.storage_bucket)
    .download(fileRecord.storage_path);

  if (error || !data) {
    throw new Error(`Failed to download PDF from storage: ${error?.message || 'Empty response'}`);
  }

  const buffer = Buffer.from(await data.arrayBuffer());
  const tmpPath = path.join(os.tmpdir(), `qs-${fileRecord.id}-${Date.now()}.pdf`);
  fs.writeFileSync(tmpPath, buffer);
  return tmpPath;
}

export async function processJob(job) {
  const checkpoints = { ...(job.stage_checkpoints || {}) };
  let tempPdfPath = null;

  try {
    const fileRecord = await fileRepository.getById(job.user_id, job.file_id);
    const subject = await subjectRepository.getById(job.user_id, job.subject_id);

    // ------------------------------------------------------------------------
    // STAGE 1: PDF Inspection & Page Text Extraction (Python Worker)
    // ------------------------------------------------------------------------
    let pages = [];
    if (!checkpoints.text_extracted) {
      await jobRepository.updateStage(job.id, {
        status: 'inspecting',
        currentStage: 'inspecting',
        progressPercent: 15,
        workerId: WORKER_ID,
      });

      tempPdfPath = await downloadPdfToTemp(fileRecord);

      await jobRepository.updateStage(job.id, {
        status: 'extracting_text',
        currentStage: 'extracting_text',
        progressPercent: 25,
        workerId: WORKER_ID,
      });

      const extraction = await pythonBridge.extractPdf(tempPdfPath);
      pages = extraction.pages || [];

      if (pages.length > 0) {
        const rows = pages.map((p) => ({
          user_id: job.user_id,
          file_id: job.file_id,
          page_number: p.page_number,
          extracted_text: p.extracted_text || '',
          extraction_method: p.extraction_method,
          char_count: p.char_count || 0,
          ocr_confidence: p.ocr_confidence,
          has_figure: Boolean(p.has_figure),
          quality_flags: p.quality_flags || [],
        }));

        const { error: pageErr } = await supabaseAdmin
          .from('page_extractions')
          .upsert(rows, { onConflict: 'file_id,page_number' });
        if (pageErr) throw pageErr;
      }

      await fileRepository.updateExtractionInfo(job.file_id, {
        page_count: extraction.page_count,
        pdf_type: extraction.pdf_type,
      });

      checkpoints.text_extracted = true;
      await jobRepository.updateStage(job.id, {
        status: 'extracting_text',
        currentStage: 'extracting_text',
        progressPercent: 40,
        stageCheckpoints: checkpoints,
        workerId: WORKER_ID,
      });
    } else {
      const { data: savedPages, error } = await supabaseAdmin
        .from('page_extractions')
        .select('*')
        .eq('file_id', job.file_id)
        .order('page_number', { ascending: true });
      if (error) throw error;
      pages = savedPages || [];
    }

    // ------------------------------------------------------------------------
    // STAGE 2: AI Question Extraction (Model A)
    // ------------------------------------------------------------------------
    let extractedQuestions = [];
    if (!checkpoints.questions_extracted) {
      await jobRepository.updateStage(job.id, {
        status: 'extracting_questions',
        currentStage: 'extracting_questions',
        progressPercent: 55,
        workerId: WORKER_ID,
      });

      const rawQuestions = await questionExtractionService.extractFromPages({
        pages,
        userId: job.user_id,
        jobId: job.id,
      });

      if (rawQuestions.length > 0) {
        const rows = rawQuestions.map((q) => ({
          user_id: job.user_id,
          file_id: job.file_id,
          job_id: job.id,
          stable_temp_id: q.stable_temp_id,
          question_number: q.question_number,
          question_text: q.question_text,
          subquestions: q.subquestions,
          page_number: q.page_number,
          has_figure: q.has_figure,
        }));

        const { data: upserted, error: extErr } = await supabaseAdmin
          .from('extracted_questions')
          .upsert(rows, { onConflict: 'file_id,stable_temp_id' })
          .select();
        if (extErr) throw extErr;
        extractedQuestions = upserted || [];
      }

      checkpoints.questions_extracted = true;
      await jobRepository.updateStage(job.id, {
        status: 'extracting_questions',
        currentStage: 'extracting_questions',
        progressPercent: 68,
        stageCheckpoints: checkpoints,
        workerId: WORKER_ID,
      });
    } else {
      const { data: savedExt, error } = await supabaseAdmin
        .from('extracted_questions')
        .select('*')
        .eq('file_id', job.file_id)
        .order('stable_temp_id', { ascending: true });
      if (error) throw error;
      extractedQuestions = savedExt || [];
    }

    // ------------------------------------------------------------------------
    // STAGE 3: AI Chapter Classification (Model B)
    // ------------------------------------------------------------------------
    const chapters = await chapterRepository.listBySubject(job.user_id, job.subject_id);
    const uncategorised = await chapterRepository.getUncategorised(job.user_id, job.subject_id);

    if (!checkpoints.questions_classified && extractedQuestions.length > 0) {
      await jobRepository.updateStage(job.id, {
        status: 'classifying_questions',
        currentStage: 'classifying_questions',
        progressPercent: 78,
        workerId: WORKER_ID,
      });

      const classifications = await chapterClassificationService.classifyQuestions({
        subjectName: subject.name,
        chapters,
        extractedQuestions,
        userId: job.user_id,
        jobId: job.id,
      });

      for (const cls of classifications) {
        await supabaseAdmin
          .from('extracted_questions')
          .update({
            predicted_chapter_id: cls.chapter_id || uncategorised.id,
            ai_confidence: cls.confidence,
            classification_status: cls.status,
            review_reason: cls.review_reason,
          })
          .eq('file_id', job.file_id)
          .eq('stable_temp_id', cls.question_id);
      }

      checkpoints.questions_classified = true;
      await jobRepository.updateStage(job.id, {
        status: 'validating',
        currentStage: 'validating',
        progressPercent: 85,
        stageCheckpoints: checkpoints,
        workerId: WORKER_ID,
      });

      const { data: refreshed } = await supabaseAdmin
        .from('extracted_questions')
        .select('*')
        .eq('file_id', job.file_id)
        .order('stable_temp_id', { ascending: true });
      extractedQuestions = refreshed || [];
    }

    // ------------------------------------------------------------------------
    // STAGE 4: Deduplication, Saving & Review Queue Creation
    // ------------------------------------------------------------------------
    await jobRepository.updateStage(job.id, {
      status: 'checking_duplicates',
      currentStage: 'checking_duplicates',
      progressPercent: 90,
      workerId: WORKER_ID,
    });

    const newlySaved = [];
    const poorOcrPages = new Set(
      pages
        .filter((p) => Array.isArray(p.quality_flags) && p.quality_flags.includes('poor_ocr_confidence'))
        .map((p) => p.page_number)
    );

    await jobRepository.updateStage(job.id, {
      status: 'saving',
      currentStage: 'saving',
      progressPercent: 95,
      workerId: WORKER_ID,
    });

    for (const eq of extractedQuestions) {
      if (eq.is_finalized) continue;

      const normText = normalizeQuestionText(eq.question_text, eq.subquestions);
      if (!normText) continue;

      const targetChapterId = eq.predicted_chapter_id || uncategorised.id;
      const needsReview =
        eq.classification_status === 'review_required' ||
        targetChapterId === uncategorised.id ||
        poorOcrPages.has(eq.page_number);

      const saved = await questionRepository.saveWithSource({
        userId: job.user_id,
        subjectId: job.subject_id,
        chapterId: targetChapterId,
        questionNumber: eq.question_number,
        questionText: eq.question_text,
        normalizedText: normText,
        subquestions: eq.subquestions,
        hasFigure: eq.has_figure,
        reviewStatus: needsReview ? 'review_required' : 'approved',
        aiConfidence: eq.ai_confidence,
        fileId: job.file_id,
        originalQuestionNumber: eq.question_number,
        originalPageNumber: eq.page_number,
        originalWording: eq.question_text,
        occurrenceMetadata: { job_id: job.id, stable_temp_id: eq.stable_temp_id },
      });

      if (saved && !saved.was_duplicate) {
        newlySaved.push({
          id: saved.question_id,
          normalized_text: normText,
          extracted_question_id: eq.id,
          chapter_id: targetChapterId,
        });

        if (needsReview) {
          let reviewType = 'uncertain_classification';
          let reason = eq.review_reason || 'Low AI classification confidence';
          if (poorOcrPages.has(eq.page_number)) {
            reviewType = 'poor_ocr';
            reason = `Page ${eq.page_number} had low OCR confidence; verify extracted wording.`;
          } else if (targetChapterId === uncategorised.id) {
            reviewType = 'uncategorised';
            reason = eq.review_reason || 'Assigned to Uncategorised chapter.';
          }

          await supabaseAdmin.from('review_queue').insert({
            user_id: job.user_id,
            subject_id: job.subject_id,
            file_id: job.file_id,
            question_id: saved.question_id,
            extracted_question_id: eq.id,
            review_type: reviewType,
            reason,
            ai_confidence: eq.ai_confidence,
            suggested_chapter_id: targetChapterId,
            status: 'pending',
          });
        }
      }

      await supabaseAdmin
        .from('extracted_questions')
        .update({ is_finalized: true })
        .eq('id', eq.id);
    }

    // Near-duplicate detection for newly saved questions
    const nearMatches = await duplicateService.detectNearDuplicates({
      userId: job.user_id,
      subjectId: job.subject_id,
      newlySavedQuestions: newlySaved,
    });

    for (const match of nearMatches) {
      await supabaseAdmin.from('review_queue').insert({
        user_id: job.user_id,
        subject_id: job.subject_id,
        file_id: job.file_id,
        question_id: match.candidate_id,
        candidate_duplicate_question_id: match.existing_question_id,
        review_type: 'near_duplicate',
        reason: `Potential near-duplicate (${match.similarity_score}% similarity) with existing question.`,
        similarity_score: match.similarity_score,
        status: 'pending',
      });
    }

    checkpoints.saved = true;
    await jobRepository.updateStage(job.id, {
      status: 'completed',
      currentStage: 'completed',
      progressPercent: 100,
      stageCheckpoints: checkpoints,
      workerId: WORKER_ID,
    });

    logger.info('job', 'Processing job completed', {
      jobId: job.id,
      fileId: job.file_id,
      extractedCount: extractedQuestions.length,
      newUniqueCount: newlySaved.length,
      nearDuplicatesFlagged: nearMatches.length,
    });
  } catch (err) {
    logger.error('job', 'Processing job failed', {
      jobId: job.id,
      attempt: job.attempts,
      message: err.message,
    });
    await jobRepository.markRetryOrFailed(job, err.message, { stack: err.stack?.slice(0, 500) });
  } finally {
    if (tempPdfPath && fs.existsSync(tempPdfPath)) {
      fs.unlinkSync(tempPdfPath);
    }
  }
}

let isPolling = false;
let pollTimer = null;

export function startBackgroundWorker() {
  const setup = getSetupStatus();
  if (!setup.supabaseConfigured) {
    logger.warn('job', 'Background worker paused: Supabase credentials are not configured yet.');
    return;
  }

  if (pollTimer) return;
  logger.info('job', `Background worker started (${WORKER_ID})`, {
    pollIntervalMs: env.workerPollIntervalMs,
  });

  pollTimer = setInterval(async () => {
    if (isPolling) return;
    isPolling = true;
    try {
      const job = await jobRepository.claimNextJob(WORKER_ID, env.workerStaleLockMs);
      if (job) {
        await processJob(job);
      }
    } catch (err) {
      logger.error('job', 'Worker poll cycle error', { message: err.message });
    } finally {
      isPolling = false;
    }
  }, env.workerPollIntervalMs);
}

export function stopBackgroundWorker() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
