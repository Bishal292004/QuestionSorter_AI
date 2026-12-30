import { subjectRepository } from '../repositories/subjectRepository.js';
import { chapterRepository } from '../repositories/chapterRepository.js';

export const chapterController = {
  async list(req, res, next) {
    try {
      await subjectRepository.getById(req.user.id, req.params.subjectId);
      const chapters = await chapterRepository.listBySubject(req.user.id, req.params.subjectId);
      res.json({ success: true, data: chapters });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      await subjectRepository.getById(req.user.id, req.params.subjectId);
      const chapter = await chapterRepository.create(req.user.id, req.params.subjectId, req.body);
      res.status(201).json({ success: true, data: chapter });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const chapter = await chapterRepository.update(req.user.id, req.params.id, req.body);
      res.json({ success: true, data: chapter });
    } catch (err) {
      next(err);
    }
  },

  async reorder(req, res, next) {
    try {
      await subjectRepository.getById(req.user.id, req.params.subjectId);
      const chapters = await chapterRepository.reorder(
        req.user.id,
        req.params.subjectId,
        req.body.chapterIds
      );
      res.json({ success: true, data: chapters });
    } catch (err) {
      next(err);
    }
  },

  async remove(req, res, next) {
    try {
      const deleted = await chapterRepository.remove(req.user.id, req.params.id);
      res.json({ success: true, data: deleted });
    } catch (err) {
      next(err);
    }
  },
};
