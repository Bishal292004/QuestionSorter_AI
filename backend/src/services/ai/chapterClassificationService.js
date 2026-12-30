import { aiGateway } from './aiGateway.js';
import { modelConfig } from './modelConfig.js';
import { classificationResponseSchema } from './responseValidator.js';
import {
  buildChapterClassificationPrompt,
  CHAPTER_CLASSIFICATION_PROMPT_VERSION,
} from './prompts/chapterClassificationPrompt.js';

const QUESTIONS_PER_BATCH = 15;

export const chapterClassificationService = {
  async classifyQuestions({ subjectName, chapters, extractedQuestions, userId, jobId }) {
    const assignableChapters = (chapters || []).filter((c) => !c.is_uncategorised);
    const uncategorisedChapter = (chapters || []).find((c) => c.is_uncategorised);
    const validChapterIds = new Set(assignableChapters.map((c) => c.id));

    if (assignableChapters.length === 0) {
      return extractedQuestions.map((q) => ({
        question_id: q.stable_temp_id,
        chapter_id: uncategorisedChapter?.id || null,
        confidence: 0,
        status: 'review_required',
        review_reason: 'No chapters defined for this subject yet.',
      }));
    }

    const resultById = new Map();

    for (let i = 0; i < extractedQuestions.length; i += QUESTIONS_PER_BATCH) {
      const batch = extractedQuestions.slice(i, i + QUESTIONS_PER_BATCH);
      const { systemPrompt, userPrompt } = buildChapterClassificationPrompt({
        subjectName,
        chapters: assignableChapters,
        questions: batch,
      });

      const { data } = await aiGateway.runStructuredTask({
        task: 'classification',
        systemPrompt,
        userPrompt,
        responseSchema: classificationResponseSchema,
        promptVersion: CHAPTER_CLASSIFICATION_PROMPT_VERSION,
        userId,
        jobId,
      });

      for (const item of data.results || []) {
        const isValidChapter = item.chapter_id && validChapterIds.has(item.chapter_id);
        const meetsThreshold = item.confidence >= modelConfig.confidenceThreshold;

        if (isValidChapter && item.status === 'classified' && meetsThreshold) {
          resultById.set(item.question_id, {
            question_id: item.question_id,
            chapter_id: item.chapter_id,
            confidence: item.confidence,
            status: 'classified',
            review_reason: null,
          });
        } else {
          resultById.set(item.question_id, {
            question_id: item.question_id,
            chapter_id: isValidChapter ? item.chapter_id : uncategorisedChapter?.id || null,
            confidence: item.confidence,
            status: 'review_required',
            review_reason:
              item.review_reason ||
              (!isValidChapter
                ? 'Model returned an invalid or null chapter ID.'
                : `Confidence (${item.confidence}) below threshold (${modelConfig.confidenceThreshold}).`),
          });
        }
      }

      // Ensure no input question is silently dropped
      for (const q of batch) {
        if (!resultById.has(q.stable_temp_id)) {
          resultById.set(q.stable_temp_id, {
            question_id: q.stable_temp_id,
            chapter_id: uncategorisedChapter?.id || null,
            confidence: 0,
            status: 'review_required',
            review_reason: 'Question was omitted from AI classification batch response.',
          });
        }
      }
    }

    return extractedQuestions.map((q) => resultById.get(q.stable_temp_id));
  },
};
