import express from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadLimiter } from '../middleware/rateLimiter.js';
import {
  validateBody,
  subjectCreateSchema,
  subjectUpdateSchema,
  chapterCreateSchema,
  chapterUpdateSchema,
  chapterReorderSchema,
  questionUpdateSchema,
  reviewApproveSchema,
  reviewMergeSchema,
} from '../validators/schemas.js';
import { healthController } from '../controllers/healthController.js';
import { profileController } from '../controllers/profileController.js';
import { subjectController } from '../controllers/subjectController.js';
import { chapterController } from '../controllers/chapterController.js';
import { fileController } from '../controllers/fileController.js';
import { jobController } from '../controllers/jobController.js';
import { questionController } from '../controllers/questionController.js';
import { reviewController } from '../controllers/reviewController.js';
import { exportController } from '../controllers/exportController.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.uploadMaxSizeMb * 1024 * 1024,
    files: 20,
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type for "${file.originalname}". Only PDF files are allowed.`));
    }
  },
});

// Public health & setup status endpoint
router.get('/health', healthController.getHealth);

// All routes below require verified Supabase JWT
router.use(requireAuth);

// AI & Config status
router.get('/config/ai', healthController.getAiStatus);

// Profile
router.get('/profile', profileController.getProfile);
router.patch('/profile', profileController.updateProfile);

// Subjects
router.get('/subjects', subjectController.list);
router.post('/subjects', validateBody(subjectCreateSchema), subjectController.create);
router.get('/subjects/:id', subjectController.getById);
router.patch('/subjects/:id', validateBody(subjectUpdateSchema), subjectController.update);
router.delete('/subjects/:id', subjectController.remove);

// Chapters
router.get('/subjects/:subjectId/chapters', chapterController.list);
router.post(
  '/subjects/:subjectId/chapters',
  validateBody(chapterCreateSchema),
  chapterController.create
);
router.put(
  '/subjects/:subjectId/chapters/reorder',
  validateBody(chapterReorderSchema),
  chapterController.reorder
);
router.patch('/chapters/:id', validateBody(chapterUpdateSchema), chapterController.update);
router.delete('/chapters/:id', chapterController.remove);

// Files & Upload
router.get('/files', fileController.list);
router.post('/files/upload', uploadLimiter, upload.array('files', 20), fileController.upload);
router.get('/files/:id/signed-url', fileController.getSignedUrl);

// Processing Jobs
router.get('/jobs', jobController.list);
router.get('/jobs/:id', jobController.getById);
router.post('/jobs/:id/cancel', jobController.cancel);
router.post('/jobs/:id/retry', jobController.retry);

// Questions & Stats
router.get('/questions/stats', questionController.getStats);
router.get('/questions', questionController.list);
router.get('/questions/:id', questionController.getById);
router.patch('/questions/:id', validateBody(questionUpdateSchema), questionController.update);

// Review Queue
router.get('/reviews', reviewController.list);
router.post('/reviews/:id/approve', validateBody(reviewApproveSchema), reviewController.approve);
router.post('/reviews/:id/merge', validateBody(reviewMergeSchema), reviewController.merge);
router.post('/reviews/:id/reject', reviewController.reject);

// TXT Export
router.get('/export', exportController.exportTxt);

export default router;
