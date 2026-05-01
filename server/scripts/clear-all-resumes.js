/**
 * Clears ALL resumes from DB so users can re-upload with the fixed extractor.
 * Run once after deploying the improved resume.extractor.js
 */
import 'dotenv/config';
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGO_URI);

const result = await mongoose.connection.db
  .collection('resumes')
  .deleteMany({});

console.log(`Deleted ${result.deletedCount} resume(s). All users must re-upload their resume.`);
await mongoose.disconnect();
process.exit(0);
