import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { upload } from '../middleware/upload.middleware.js';
import {
  uploadResume,
  getResume,
  getResumeStatus,
  updateResumeData,
} from '../controllers/resume.controller.js';

const router = express.Router();

router.use(protect); // All resume routes require auth

router.post('/upload', upload.single('resume'), uploadResume);
router.get('/', getResume);
router.get('/:id/status', getResumeStatus);
router.patch('/:id', updateResumeData);

export default router;
