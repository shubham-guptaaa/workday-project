import 'dotenv/config';
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGO_URI);

const result = await mongoose.connection.db
  .collection('resumes')
  .updateMany(
    { parsingStatus: 'processing' },
    { $set: { parsingStatus: 'failed', parsingError: 'Cleared — please re-upload your resume' } }
  );

console.log(`Fixed ${result.modifiedCount} stuck resume(s) → status set to "failed"`);
await mongoose.disconnect();
process.exit(0);
