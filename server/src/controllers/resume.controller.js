import path from 'path';
import fs from 'fs';
import Resume from '../models/Resume.model.js';
import { extractTextFromPDF } from '../services/pdf.parser.js';
import { extractTextFromDOCX } from '../services/docx.parser.js';
import { extractResumeData } from '../services/resume.extractor.js';
import logger from '../utils/logger.js';

// upload
export const uploadResume = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const { originalname, mimetype, path: filePath } = req.file;
    logger.info(`Resume upload: ${originalname} (${mimetype})`);

    await Resume.updateMany({ userId: req.user._id }, { isActive: false });

    const resume = await Resume.create({
      userId: req.user._id,
      originalFilename: originalname,
      filePath,
      mimeType: mimetype,
      parsingStatus: 'processing',
      isActive: true,
    });

    parseAndSave(resume._id, filePath, mimetype);

    res.status(202).json({
      success: true,
      message: 'Resume uploaded. Parsing in progress.',
      resumeId: resume._id,
    });
  } catch (err) {
    next(err);
  }
};

// get active resume
export const getResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({
      userId: req.user._id,
      isActive: true,
    }).sort({ createdAt: -1 });

    if (!resume) {
      return res.status(404).json({ success: false, message: 'No resume found' });
    }

    res.json({ success: true, resume });
  } catch (err) {
    next(err);
  }
};

// poll status
export const getResumeStatus = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).select('parsingStatus parsedData parsingError');

    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    res.json({
      success: true,
      status: resume.parsingStatus,
      parsedData: resume.parsingStatus === 'completed' ? resume.parsedData : null,
      error: resume.parsingError || null,
    });
  } catch (err) {
    next(err);
  }
};

// update parsed data
export const updateResumeData = async (req, res, next) => {
  try {
    const parsedData = req.body.parsedData ?? req.body;

    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { $set: { parsedData } },
      { new: true, runValidators: false }
    );

    if (!resume) {
      return res.status(404).json({ success: false, message: 'Resume not found' });
    }

    res.json({ success: true, resume });
  } catch (err) {
    next(err);
  }
};

// parse and save
async function parseAndSave(resumeId, filePath, mimetype) {
  logger.info(`Parsing resume ${resumeId}`);

  try {
    let rawText = '';

    if (mimetype === 'application/pdf') {
      rawText = await extractTextFromPDF(filePath);
    } else if (
      mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimetype === 'application/msword'
    ) {
      rawText = await extractTextFromDOCX(filePath);
    } else {
      throw new Error(`Unsupported file type: ${mimetype}`);
    }

    const parsedData = extractResumeData(rawText);

    await Resume.findByIdAndUpdate(resumeId, {
      parsedData,
      parsingStatus: 'completed',
      parsingError: null,
    });

    logger.info(`Resume ${resumeId} parsed successfully`);

    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    logger.error(`Failed to parse resume ${resumeId}: ${err.message}`);

    await Resume.findByIdAndUpdate(resumeId, {
      parsingStatus: 'failed',
      parsingError: err.message,
    }).catch(e => logger.error(`DB update failed: ${e.message}`));

    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (_) {}
    }
  }
}
