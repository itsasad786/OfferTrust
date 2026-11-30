import { describe, expect, it } from 'vitest';
import { extractClaimsFromText } from '../src/services/pdfService.js';
import { validatePdfBuffer } from '../src/services/storageService.js';
import { buildTextShingles, jaccardSimilarity } from '../src/services/verificationService.js';
import {
  hashPassword,
  signPassportPayload,
  verifyPassportSignature,
  verifyPassword,
} from '../src/utils/crypto.js';

describe('OfferTrust Unit Tests — Crypto, PDF Claims, Duplicates & Validation', () => {
  it('hashes and verifies passwords securely with scrypt timingSafeEqual', async () => {
    const hash = await hashPassword('SuperSecure!2026');
    expect(hash).toContain(':');
    expect(await verifyPassword('SuperSecure!2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('signs and verifies QR Passport HMAC-SHA256 payloads and detects tampering', () => {
    const payload = {
      passportToken: 'OT-PASS-1234-VNT',
      offerCode: 'OFR-2026-1234',
      sha256Hash: 'a'.repeat(64),
      issuedAt: '2026-11-30T10:00:00.000Z',
    };
    const sig = signPassportPayload(payload);
    expect(verifyPassportSignature(payload, sig)).toBe(true);
    expect(verifyPassportSignature({ ...payload, offerCode: 'OFR-2026-9999' }, sig)).toBe(false);
    expect(verifyPassportSignature(payload, '0'.repeat(64))).toBe(false);
  });

  it('extracts structured offer compensation and dates from PDF text', () => {
    const sample = `
      Company: VantaScale Cloud
      Position: Staff Systems Engineer
      Base Salary: $235,000 USD / year
      Target Bonus: $35,250 USD
      Equity Grant: $420,000 USD over 4 years
      Signing Bonus: $30,000 USD
      Start Date: 2027-01-11
      Valid Until: 2026-12-20
    `;
    const claims = extractClaimsFromText(sample);
    expect(claims.companyName).toBe('VantaScale Cloud');
    expect(claims.roleTitle).toBe('Staff Systems Engineer');
    expect(claims.baseSalary).toBe(235000);
    expect(claims.annualBonus).toBe(35250);
    expect(claims.equityTotal).toBe(420000);
    expect(claims.signingBonus).toBe(30000);
    expect(claims.startDate).toBe('2027-01-11');
    expect(claims.expiresAt).toBe('2026-12-20');
  });

  it('computes high Jaccard similarity for near-duplicate offer letters', () => {
    const original =
      'VantaScale Cloud is pleased to offer Maya Lin the role of Staff Engineer with base salary 235000 and standard four year vesting schedule in San Francisco';
    const altered =
      'VantaScale Cloud is pleased to offer Maya Lin the role of Staff Engineer with base salary 295000 and standard four year vesting schedule in San Francisco';
    const sim = jaccardSimilarity(buildTextShingles(original), buildTextShingles(altered));
    expect(sim).toBeGreaterThan(0.7);
  });

  it('rejects empty or non-PDF buffers by magic bytes', () => {
    expect(() => validatePdfBuffer(Buffer.from(''))).toThrow();
    expect(() => validatePdfBuffer(Buffer.from('MZ\x90\x00executable'))).toThrow();
    expect(() => validatePdfBuffer(Buffer.from('%PDF-1.7 valid header bytes'))).not.toThrow();
  });
});
