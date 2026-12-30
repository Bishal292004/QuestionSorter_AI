import { subjectRepository } from '../repositories/subjectRepository.js';

export const subjectController = {
  async list(req, res, next) {
    try {
      const subjects = await subjectRepository.listByUser(req.user.id);
      res.json({ success: true, data: subjects });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const subject = await subjectRepository.getById(req.user.id, req.params.id);
      res.json({ success: true, data: subject });
    } catch (err) {
      next(err);
    }
  },

  async create(req, res, next) {
    try {
      const subject = await subjectRepository.create(req.user.id, req.body);
      res.status(201).json({ success: true, data: subject });
    } catch (err) {
      next(err);
    }
  },

  async update(req, res, next) {
    try {
      const subject = await subjectRepository.update(req.user.id, req.params.id, req.body);
      res.json({ success: true, data: subject });
    } catch (err) {
      next(err);
    }
  },

  async remove(req, res, next) {
    try {
      const deleted = await subjectRepository.remove(req.user.id, req.params.id);
      res.json({ success: true, data: deleted });
    } catch (err) {
      next(err);
    }
  },
};
