import Resume from '../models/Resume.model.js';
import { mapFieldsWithAI, ruleBasedMapping } from '../services/ai.mapper.js';

// map fields
export const mapFields = async (req, res, next) => {
  try {
    const { formFields, resumeId } = req.body;

    let resumeData;

    if (resumeId) {
      const resume = await Resume.findOne({ _id: resumeId, userId: req.user._id });
      if (!resume) {
        return res.status(404).json({ success: false, message: 'Resume not found' });
      }
      resumeData = resume.parsedData;
    } else {
      const resume = await Resume.findOne({ userId: req.user._id, isActive: true }).sort({ createdAt: -1 });
      if (!resume) {
        return res.status(404).json({ success: false, message: 'No active resume found. Please upload a resume first.' });
      }
      resumeData = resume.parsedData;
    }

    const mapping = await mapFieldsWithAI(resumeData, formFields);

    res.json({
      success: true,
      mapping,
      resumeSnapshot: {
        firstName: resumeData.firstName,
        lastName: resumeData.lastName,
        email: resumeData.email,
        phone: resumeData.phone,
      },
    });
  } catch (err) {
    next(err);
  }
};

// preview
export const getAutofillPreview = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ userId: req.user._id, isActive: true })
      .sort({ createdAt: -1 })
      .select('parsedData');

    if (!resume) {
      return res.status(404).json({ success: false, message: 'No resume found' });
    }

    res.json({ success: true, parsedData: resume.parsedData });
  } catch (err) {
    next(err);
  }
};
