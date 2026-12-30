import { z } from 'zod';

const subquestionSchema = z.object({
  number: z.string().nullable().optional().default(''),
  text: z.string().nullable().optional().default(''),
});

const extractedQuestionSchema = z.object({
  question_number: z.string().nullable().optional().default(''),
  question_text: z.string().nullable().optional().default(''),
  subquestions: z.array(subquestionSchema).nullable().optional().default([]),
  page_number: z.coerce.number().int().min(1).optional().default(1),
  has_figure: z.boolean().nullable().optional().default(false),
});

export const extractionResponseSchema = z.object({
  questions: z.array(extractedQuestionSchema),
});

const classificationItemSchema = z.object({
  question_id: z.string().min(1),
  chapter_id: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1),
  status: z.enum(['classified', 'review_required']),
  review_reason: z.string().nullable().optional(),
});

export const classificationResponseSchema = z.object({
  results: z.array(classificationItemSchema),
});

export function parseAndValidateJson(rawText, schema) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const parseErr = new Error(`AI returned invalid JSON: ${err.message}`);
    parseErr.retryable = true;
    parseErr.code = 'INVALID_AI_JSON';
    throw parseErr;
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    const valErr = new Error(`AI JSON failed schema validation: ${result.error.issues[0]?.message}`);
    valErr.retryable = true;
    valErr.code = 'INVALID_AI_SCHEMA';
    throw valErr;
  }

  return result.data;
}
