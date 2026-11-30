import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { HttpError } from '../middleware/errorHandler.js';
import { publicPassportRateLimiter } from '../middleware/rateLimit.js';
import { recordAudit } from '../services/auditService.js';
import { verifyPassportSignature } from '../utils/crypto.js';
import { isOfferExpired } from '../utils/serializers.js';

export const passportRouter = Router();
passportRouter.use(publicPassportRateLimiter);

async function buildConsentFilteredPassportResponse(
  passportToken: string,
  verifierEmail?: string,
  signatureParam?: string
) {
  const offer = await prisma.offer.findFirst({
    where: {
      OR: [{ passportToken }, { offerCode: passportToken }],
    },
  });

  if (!offer) {
    throw new HttpError(404, 'Offer Passport not found.');
  }

  const consent = await prisma.consentSetting.findUnique({
    where: { candidateId: offer.candidateId },
  });

  const signatureValid = verifyPassportSignature(
    {
      passportToken: offer.passportToken,
      offerCode: offer.offerCode,
      sha256Hash: offer.sha256Hash,
      issuedAt: offer.issuedAt.toISOString(),
    },
    signatureParam ?? offer.passportSignature
  );

  const expired = isOfferExpired(offer);
  const effectiveStatus =
    expired && offer.verificationStatus === 'Pending Verification'
      ? 'Expired'
      : offer.verificationStatus;

  // Enforce email gate server-side before returning confidential offer/identity fields
  if (consent?.requireEmailBeforeView && !verifierEmail) {
    return {
      emailRequired: true,
      passportToken: offer.passportToken,
      verificationStatus: effectiveStatus,
      signatureValid,
      linkExpiryDays: consent.linkExpiryDays,
    };
  }

  // If verifierEmail is supplied, check if an explicit grant was revoked
  if (verifierEmail) {
    const normalizedVerifier = verifierEmail.trim().toLowerCase();
    const grant = await prisma.accessGrant.findFirst({
      where: {
        candidateId: offer.candidateId,
        requesterEmail: normalizedVerifier,
      },
      orderBy: { grantedAt: 'desc' },
    });

    if (grant && grant.status === 'revoked') {
      throw new HttpError(403, 'Access for this verifier has been revoked by the candidate.');
    }
    if (grant && grant.expiresAt.getTime() < Date.now()) {
      throw new HttpError(403, 'Access grant for this verifier has expired.');
    }
  }

  const showEmployer = consent?.showEmployerAndRole ?? true;
  const showBase = consent?.showBaseSalary ?? true;
  const showBonusEquity = consent?.showBonusAndEquity ?? true;
  const showSigning = consent?.showSigningBonus ?? false;
  const showDates = consent?.showStartDates ?? true;

  const scopeAccessed = ['Passport Validity'];
  if (showEmployer) scopeAccessed.push('Employer & Role');
  if (showBase) scopeAccessed.push('Base Salary');
  if (showBonusEquity) scopeAccessed.push('Equity & Bonus');
  if (showSigning) scopeAccessed.push('Signing Bonus');
  if (showDates) scopeAccessed.push('Start Date');

  await prisma.verificationLog.create({
    data: {
      offerId: offer.id,
      passportToken: offer.passportToken,
      candidateId: offer.candidateId,
      candidateName: offer.candidateName,
      verifierOrg: verifierEmail ? verifierEmail.split('@')[1] || 'External Verifier' : 'Public QR Check',
      verifierName: verifierEmail || 'Anonymous QR Scanner',
      scopeAccessed: JSON.stringify(scopeAccessed),
      outcome:
        effectiveStatus === 'Verified'
          ? 'Verified Record'
          : effectiveStatus === 'Rejected'
            ? 'Discrepancy Noted'
            : effectiveStatus === 'Expired'
              ? 'Expired'
              : 'Pending Confirmation',
    },
  });

  await recordAudit({
    actorName: verifierEmail || 'Public QR Viewer',
    actorRole: 'system',
    action: 'PUBLIC_PASSPORT_VERIFIED',
    resourceType: 'Offer',
    resourceId: offer.offerCode,
    details: `Checked ${offer.passportToken} (signatureValid=${signatureValid}, status=${effectiveStatus}).`,
  });

  return {
    emailRequired: false,
    passportToken: offer.passportToken,
    offerCode: offer.offerCode,
    signatureValid,
    passportSignature: offer.passportSignature,
    sha256Hash: offer.sha256Hash,
    verificationStatus: effectiveStatus,
    lifecycleStatus: offer.lifecycleStatus,
    candidateName: offer.candidateName,
    companyName: showEmployer ? offer.companyName : null,
    roleTitle: showEmployer ? offer.roleTitle : null,
    baseSalary: showBase ? offer.baseSalary : null,
    annualBonus: showBonusEquity ? offer.annualBonus : null,
    equityTotal: showBonusEquity ? offer.equityTotal : null,
    equityVestingYears: offer.equityVestingYears,
    signingBonus: showSigning ? offer.signingBonus : null,
    startDate: showDates ? offer.startDate : null,
    expiresAt: showDates ? offer.expiresAt : null,
    linkExpiryDays: consent?.linkExpiryDays ?? 30,
    consent: {
      showEmployerAndRole: showEmployer,
      showBaseSalary: showBase,
      showBonusAndEquity: showBonusEquity,
      showSigningBonus: showSigning,
      showStartDates: showDates,
    },
  };
}

passportRouter.get('/:token/verify', async (req, res, next) => {
  try {
    const sig = typeof req.query.sig === 'string' ? req.query.sig : undefined;
    const payload = await buildConsentFilteredPassportResponse(req.params.token, undefined, sig);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

passportRouter.post('/:token/unlock', async (req, res, next) => {
  try {
    const { verifierEmail, sig } = z
      .object({
        verifierEmail: z.string().trim().email(),
        sig: z.string().optional(),
      })
      .parse(req.body);
    const payload = await buildConsentFilteredPassportResponse(req.params.token, verifierEmail, sig);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});
