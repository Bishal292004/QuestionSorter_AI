import { aiGateway } from './aiGateway.js';
import { extractionResponseSchema } from './responseValidator.js';
import {
  buildQuestionExtractionPrompt,
  QUESTION_EXTRACTION_PROMPT_VERSION,
} from './prompts/questionExtractionPrompt.js';

const PAGES_PER_BATCH = 4;

export const questionExtractionService = {
  async extractFromPages({ pages, userId, jobId }) {
    const nonEmptyPages = (pages || []).filter(
      (p) => p.extracted_text && p.extracted_text.trim().length > 0
    );

    if (nonEmptyPages.length === 0) {
      return [];
    }

    const allQuestions = [];
    let counter = 1;

    for (let i = 0; i < nonEmptyPages.length; i += PAGES_PER_BATCH) {
      const batch = nonEmptyPages.slice(i, i + PAGES_PER_BATCH).map((p) => ({
        page_number: p.page_number,
        has_figure: Boolean(p.has_figure),
        text: p.extracted_text,
      }));

      const { systemPrompt, userPrompt } = buildQuestionExtractionPrompt(batch);
      const { data } = await aiGateway.runStructuredTask({
        task: 'extraction',
        systemPrompt,
        userPrompt,
        responseSchema: extractionResponseSchema,
        promptVersion: QUESTION_EXTRACTION_PROMPT_VERSION,
        userId,
        jobId,
      });

      const validPageNumbers = new Set(batch.map((b) => b.page_number));

      for (const q of data.questions || []) {
        const cleanSubs = (q.subquestions || [])
          .filter((s) => s && s.text && s.text.trim().length > 0)
          .map((s) => ({ number: s.number || '', text: s.text.trim() }));

        let qText = (q.question_text || '').trim();
        if (!qText && cleanSubs.length > 0) {
          qText = 'Answer the following:';
        }
        if (!qText) continue;

        const pageNum = validPageNumbers.has(q.page_number)
          ? q.page_number
          : batch[0].page_number;

        allQuestions.push({
          stable_temp_id: `EXT${String(counter).padStart(4, '0')}`,
          question_number: q.question_number || '',
          question_text: qText,
          subquestions: cleanSubs,
          page_number: pageNum,
          has_figure: Boolean(q.has_figure),
        });
        counter += 1;
      }
    }

    return allQuestions;
  },
};
