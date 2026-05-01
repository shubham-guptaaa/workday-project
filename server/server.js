import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';
import connectDB from './src/config/db.js';
import authRoutes from './src/routes/auth.routes.js';
import resumeRoutes from './src/routes/resume.routes.js';
import autofillRoutes from './src/routes/autofill.routes.js';
import { errorHandler } from './src/middleware/error.middleware.js';
import logger from './src/utils/logger.js';

const app = express();
const PORT = process.env.PORT || 5000;

// cors
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  // set ALLOWED_ORIGIN on Render to your Vercel URL e.g. https://job-autofill.vercel.app
  ...(process.env.ALLOWED_ORIGIN ? [process.env.ALLOWED_ORIGIN] : []),
];

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (
      allowedOrigins.includes(origin) ||
      origin.startsWith('chrome-extension://') ||
      origin.endsWith('.vercel.app')
    ) {
      return cb(null, true);
    }
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// security
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many AI requests, slow down.' },
});
app.use('/api/autofill/map', aiLimiter);

// routes
app.use('/api/auth', authRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/autofill', autofillRoutes);

// health check (Render uses this to verify the service is alive)
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use(errorHandler);

// boot
connectDB().then(() => {
  app.listen(PORT, () => {
    logger.info(`Server running on http://localhost:${PORT}`);
    logger.info(`Environment : ${process.env.NODE_ENV}`);
    logger.info(`MongoDB     : ${process.env.MONGO_URI?.slice(0, 50)}`);
    logger.info(`OpenAI      : ${process.env.OPENAI_API_KEY ? 'Configured' : 'Not configured'}`);
  });
});
