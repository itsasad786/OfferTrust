import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/adminRoutes.js';
import { authRouter } from './routes/authRoutes.js';
import { candidateRouter } from './routes/candidateRoutes.js';
import { companyRouter } from './routes/companyRoutes.js';
import { documentRouter } from './routes/documentRoutes.js';
import { hrRouter } from './routes/hrRoutes.js';
import { passportRouter } from './routes/passportRoutes.js';
import { isSmtpConfigured } from './services/emailService.js';
import { getStorageModeStatus } from './services/storageService.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set(
    [
      env.clientOrigin,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '',
      process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : '',
    ].filter(Boolean)
  );

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.has(origin)) {
          cb(null, true);
        } else {
          cb(new Error('CORS origin not allowed'));
        }
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'offertrust-api',
      storage: getStorageModeStatus().provider,
      smtpConfigured: isSmtpConfigured(),
      aiAdvisoryConfigured: Boolean(env.geminiApiKey || env.openaiApiKey),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/candidate', candidateRouter);
  app.use('/api/hr', hrRouter);
  app.use('/api/company', companyRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/passports', passportRouter);
  app.use('/api/documents', documentRouter);

  app.use(errorHandler);
  return app;
}
