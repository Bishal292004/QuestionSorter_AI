import { BadRequestError } from '../utils/errors.js';
import { subjectRepository } from '../repositories/subjectRepository.js';
import { questionRepository } from '../repositories/questionRepository.js';
import { exportService } from '../services/exportService.js';

export const exportController = {
  async exportTxt(req, res, next) {
    try {
      const { subjectId, chapterIds, fileId, reviewStatus, includeSources = 'true' } = req.query;
      if (!subjectId) {
        throw new BadRequestError('subjectId query parameter is required');
      }

      const subject = await subjectRepository.getById(req.user.id, subjectId);
      const parsedChapterIds = chapterIds
        ? String(chapterIds)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const questions = await questionRepository.getForExport(req.user.id, {
        subjectId,
        chapterIds: parsedChapterIds,
        fileId: fileId || undefined,
        reviewStatus: reviewStatus || undefined,
      });

      const txt = exportService.formatChapterWiseTxt({
        subject,
        questions,
        includeSources: includeSources !== 'false',
      });

      const safeName = subject.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}_questions.txt"`);
      res.send(txt);
    } catch (err) {
      next(err);
    }
  },
};
