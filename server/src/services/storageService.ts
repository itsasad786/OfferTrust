import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/errorHandler.js';

export function validatePdfBuffer(buffer: Buffer): void {
  if (!buffer || buffer.length < 5) {
    throw new HttpError(400, 'Uploaded file is empty or too small to be a valid PDF.');
  }
  if (buffer.length > env.maxUploadBytes) {
    throw new HttpError(
      400,
      `PDF exceeds maximum allowed size of ${Math.round(env.maxUploadBytes / (1024 * 1024))} MB.`
    );
  }
  // PDF magic bytes: %PDF-
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new HttpError(400, 'Invalid file signature: only genuine PDF documents (%PDF-) are accepted.');
  }
}

export async function savePrivatePdf(buffer: Buffer, _originalName: string): Promise<{
  storageKey: string;
  sizeBytes: number;
}> {
  validatePdfBuffer(buffer);
  await fs.mkdir(env.privateStorageDir, { recursive: true });
  const safeExt = '.pdf';
  const storageKey = `${Date.now()}_${crypto.randomBytes(12).toString('hex')}${safeExt}`;
  const fullPath = path.join(env.privateStorageDir, storageKey);
  await fs.writeFile(fullPath, buffer);
  return {
    storageKey,
    sizeBytes: buffer.length,
  };
}

export async function readPrivatePdf(storageKey: string): Promise<Buffer> {
  // Prevent path traversal
  const basename = path.basename(storageKey);
  if (basename !== storageKey || basename.includes('..')) {
    throw new HttpError(400, 'Invalid storage key');
  }
  const fullPath = path.join(env.privateStorageDir, basename);
  try {
    return await fs.readFile(fullPath);
  } catch {
    throw new HttpError(404, 'Document file not found in private storage');
  }
}

export function getStorageModeStatus(): { provider: 'local-private-disk' | 's3-configured'; details: string } {
  if (env.s3.bucket && env.s3.accessKeyId && env.s3.secretAccessKey) {
    return {
      provider: 's3-configured',
      details: `S3 bucket ${env.s3.bucket} configured (${env.s3.region || 'default'})`,
    };
  }
  return {
    provider: 'local-private-disk',
    details: `Private local storage at ${env.privateStorageDir} (set S3_* env vars for object storage)`,
  };
}
