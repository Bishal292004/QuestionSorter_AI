import { BadRequestError } from '../utils/errors.js';
import { uploadService } from '../services/uploadService.js';
import { fileRepository } from '../repositories/fileRepository.js';

export const fileController = {
  async upload(req, res, next) {
    try {
      const { subjectId } = req.body;
      if (!subjectId) {
        throw new BadRequestError('subjectId is required');
      }

      const files = req.files && req.files.length > 0 ? req.files : req.file ? [req.file] : [];
      if (files.length === 0) {
        throw new BadRequestError('Please select at least one PDF file to upload');
      }

      const results = [];
      for (const file of files) {
        const result = await uploadService.handlePdfUpload({
          userId: req.user.id,
          subjectId,
          file,
        });
        results.push(result);
      }

      res.status(201).json({ success: true, data: results });
    } catch (err) {
      next(err);
    }
  },

  async list(req, res, next) {
    try {
      const files = await fileRepository.listByUser(req.user.id, req.query.subjectId || null);
      res.json({ success: true, data: files });
    } catch (err) {
      next(err);
    }
  },

  async getSignedUrl(req, res, next) {
    try {
      const result = await uploadService.getSignedPdfUrl(req.user.id, req.params.id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};
