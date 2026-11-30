import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';

function requireSecret(name: string, devFallback: string): string {
  const val = process.env[name]?.trim();
  if (val && val.length >= 16) return val;
  if (isProd) {
    throw new Error(`Missing or weak required production secret: ${name}`);
  }
  return devFallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd,
  isTest,
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL ?? 'file:./dev.db',
  jwtSecret: requireSecret('JWT_SECRET', 'offertrust-dev-jwt-secret-change-in-prod-928173'),
  passportSigningSecret: requireSecret(
    'PASSPORT_SIGNING_SECRET',
    'offertrust-dev-passport-hmac-change-in-prod-481920'
  ),
  privateStorageDir: process.env.VERCEL
    ? path.join(os.tmpdir(), 'offertrust-private')
    : path.resolve(process.cwd(), process.env.PRIVATE_STORAGE_DIR ?? './storage/private'),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB ?? 10) * 1024 * 1024,
  tesseractCmd: process.env.TESSERACT_CMD ?? 'tesseract',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || '',
  smtp: {
    host: process.env.SMTP_HOST?.trim() || '',
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER?.trim() || '',
    pass: process.env.SMTP_PASS?.trim() || '',
    from: process.env.SMTP_FROM?.trim() || 'no-reply@offertrust.local',
  },
  s3: {
    bucket: process.env.S3_BUCKET?.trim() || '',
    region: process.env.S3_REGION?.trim() || '',
    endpoint: process.env.S3_ENDPOINT?.trim() || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID?.trim() || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY?.trim() || '',
  },
  bootstrapAdminEmail: process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@offertrust.local',
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD ?? 'OfferTrustAdmin!2026',
};
