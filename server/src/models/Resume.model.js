import mongoose from 'mongoose';

const workExperienceSchema = new mongoose.Schema({
  company: String,
  title: String,
  location: String,
  startDate: String,
  endDate: String,
  isCurrent: { type: Boolean, default: false },
  description: String,
});

const educationSchema = new mongoose.Schema({
  institution: String,
  degree: String,
  field: String,
  graduationYear: String,
  gpa: String,
});

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originalFilename: String,
    filePath: String, // Temporary storage path (deleted after parsing)
    mimeType: String,

    // Parsed structured data
    parsedData: {
      firstName: { type: String, default: '' },
      lastName: { type: String, default: '' },
      fullName: { type: String, default: '' },
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      location: {
        city: { type: String, default: '' },
        state: { type: String, default: '' },
        country: { type: String, default: '' },
        zip: { type: String, default: '' },
        full: { type: String, default: '' },
      },
      links: {
        linkedin: { type: String, default: '' },
        github: { type: String, default: '' },
        portfolio: { type: String, default: '' },
        other: [String],
      },
      skills: [String],
      workExperience: [workExperienceSchema],
      education: [educationSchema],
      summary: { type: String, default: '' },
      rawText: { type: String, default: '' }, // Full extracted text
    },

    parsingStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    parsingError: String,
    isActive: { type: Boolean, default: true }, // Latest active resume
  },
  { timestamps: true }
);

// Ensure only one active resume per user
resumeSchema.pre('save', async function (next) {
  if (this.isNew && this.isActive) {
    await this.constructor.updateMany(
      { userId: this.userId, isActive: true },
      { isActive: false }
    );
  }
  next();
});

const Resume = mongoose.model('Resume', resumeSchema);
export default Resume;
