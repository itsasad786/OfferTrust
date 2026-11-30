import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve(`${salt}:${derived.toString('hex')}`);
    });
  });
}

export function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const [salt, hexKey] = storedHash.split(':');
    if (!salt || !hexKey) return resolve(false);
    const keyBuf = Buffer.from(hexKey, 'hex');
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) return reject(err);
      if (derived.length !== keyBuf.length) return resolve(false);
      resolve(crypto.timingSafeEqual(derived, keyBuf));
    });
  });
}

export function sha256Buffer(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function sha256String(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export interface PassportSignaturePayload {
  passportToken: string;
  offerCode: string;
  sha256Hash: string;
  issuedAt: string;
}

export function signPassportPayload(payload: PassportSignaturePayload): string {
  const canonical = JSON.stringify({
    passportToken: payload.passportToken,
    offerCode: payload.offerCode,
    sha256Hash: payload.sha256Hash,
    issuedAt: payload.issuedAt,
  });
  return crypto
    .createHmac('sha256', env.passportSigningSecret)
    .update(canonical)
    .digest('hex');
}

export function verifyPassportSignature(
  payload: PassportSignaturePayload,
  signatureHex: string
): boolean {
  const expected = signPassportPayload(payload);
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(signatureHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateCode(prefix: string): string {
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${random}`;
}
