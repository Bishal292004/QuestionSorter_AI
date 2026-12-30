import { reviewRepository } from '../repositories/reviewRepository.js';
import { questionRepository } from '../repositories/questionRepository.js';
import { chapterRepository } from '../repositories/chapterRepository.js';

export const reviewController = {
  async list(req, res, next) {
    try {
      const items = await reviewRepository.list(req.user.id, {
        status: req.query.status || 'pending',
        subjectId: req.query.subjectId || undefined,
        reviewType: req.query.reviewType || undefined,
      });
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  },

  async approve(req, res, next) {
    try {
      const item = await reviewRepository.getById(req.user.id, req.params.id);
      if (req.body.chapter_id) {
        await chapterRepository.getById(req.user.id, req.body.chapter_id);
      }

      if (item.question_id) {
        await questionRepository.update(req.user.id, item.question_id, {
          chapter_id: req.body.chapter_id,
          question_text: req.body.question_text,
          question_number: req.body.question_number,
          has_figure: req.body.has_figure,
          review_status: 'approved',
        });
      }

      const resolved = await reviewRepository.resolve(req.user.id, req.params.id, {
        status: 'approved',
        resolutionNotes: req.body.resolution_notes || 'Approved by user',
      });

      res.json({ success: true, data: resolved });
    } catch (err) {
      next(err);
    }
  },

  async merge(req, res, next) {
    try {
      const result = await reviewRepository.mergeDuplicate(
        req.user.id,
        req.params.id,
        req.body.target_question_id
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async reject(req, res, next) {
    try {
      const resolved = await reviewRepository.resolve(req.user.id, req.params.id, {
        status: 'rejected',
        resolutionNotes: req.body?.resolution_notes || 'Rejected by user',
      });
      res.json({ success: true, data: resolved });
    } catch (err) {
      next(err);
    }
  },
};
