import { z } from 'zod';
import { BadRequestError } from '../utils/errors.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new BadRequestError(
          result.error.issues[0]?.message || 'Invalid request payload',
          result.error.issues
        )
      );
    }
    req.body = result.data;
    next();
  };
}

export const subjectCreateSchema = z.object({
  name: z.string().trim().min(1, 'Subject name is required').max(120),
  code: z.string().trim().max(40).optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
});

export const subjectUpdateSchema = subjectCreateSchema.partial();

export const chapterCreateSchema = z.object({
  name: z.string().trim().min(1, 'Chapter name is required').max(180),
  chapter_number: z.number().int().min(1).optional(),
});

export const chapterUpdateSchema = z.object({
  name: z.string().trim().min(1).max(180).optional(),
  chapter_number: z.number().int().min(1).optional(),
});

export const chapterReorderSchema = z.object({
  chapterIds: z.array(z.string().uuid()).min(1),
});

export const questionUpdateSchema = z.object({
  question_text: z.string().trim().min(1).optional(),
  chapter_id: z.string().uuid().optional(),
  question_number: z.string().max(40).optional().nullable(),
  has_figure: z.boolean().optional(),
  review_status: z.enum(['approved', 'review_required', 'edited', 'rejected']).optional(),
  subquestions: z
    .array(
      z.object({
        number: z.string().default(''),
        text: z.string().min(1),
      })
    )
    .optional(),
});

export const reviewApproveSchema = z.object({
  chapter_id: z.string().uuid().optional(),
  question_text: z.string().trim().min(1).optional(),
  question_number: z.string().max(40).optional().nullable(),
  has_figure: z.boolean().optional(),
  resolution_notes: z.string().max(500).optional(),
});

export const reviewMergeSchema = z.object({
  target_question_id: z.string().uuid(),
});
