import { jobRepository } from '../repositories/jobRepository.js';

export const jobController = {
  async list(req, res, next) {
    try {
      const jobs = await jobRepository.listByUser(req.user.id, {
        status: req.query.status || undefined,
        subjectId: req.query.subjectId || undefined,
        limit: Number(req.query.limit || 50),
      });
      res.json({ success: true, data: jobs });
    } catch (err) {
      next(err);
    }
  },

  async getById(req, res, next) {
    try {
      const job = await jobRepository.getById(req.user.id, req.params.id);
      res.json({ success: true, data: job });
    } catch (err) {
      next(err);
    }
  },

  async cancel(req, res, next) {
    try {
      const job = await jobRepository.cancelJob(req.user.id, req.params.id);
      res.json({ success: true, data: job });
    } catch (err) {
      next(err);
    }
  },

  async retry(req, res, next) {
    try {
      const job = await jobRepository.retryJob(req.user.id, req.params.id);
      res.json({ success: true, data: job });
    } catch (err) {
      next(err);
    }
  },
};
