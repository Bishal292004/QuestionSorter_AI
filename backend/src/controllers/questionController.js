import { questionRepository } from '../repositories/questionRepository.js';
import { chapterRepository } from '../repositories/chapterRepository.js';

export const questionController = {
  async list(req, res, next) {
    try {
      const result = await questionRepository.list(req.user.id, {
        subjectId: req.query.subjectId || undefined,
        chapterId: req.query.chapterId || undefined,
        fileId: req.query.fileId || undefined,
        reviewStatus: req.query.reviewStatus || undefined,
        search: req.query.search || undefined,
        page: req.query.page,
        limit: req.query.limit,
        sortBy: req.query.sortBy,
        sortOrder: req.query.sortOrder,
      });
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async getStats(req, res, next) {
    try {
      const stats = await questionRepository.getStats(req.user.id);
      res.json({ success: true, data: stats });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const question = await questionRepository.getById(req.user.id, req.params.id);
      res.json({ success: true, data: question });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      if (req.body.chapter_id) {
        await chapterRepository.getById(req.user.id, req.body.chapter_id);
      }
      const updated = await questionRepository.update(req.user.id, req.params.id, {
        ...req.body,
        review_status: req.body.review_status || 'edited',
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  },
};
