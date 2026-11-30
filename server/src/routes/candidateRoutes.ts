import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { uploadRateLimiter } from '../middleware/rateLimit.js';
import { createNotification, recordAudit } from '../services/auditService.js';
import { extractPdfInformation } from '../services/pdfService.js';
import { savePrivatePdf, validatePdfBuffer } from '../services/storageService.js';
import {
  analyzeOfferSubmission,
  runAdvisoryAiAnalysis,
} from '../services/verificationService.js';
import { generateCode, sha256Buffer, signPassportPayload } from '../utils/crypto.js';
import { serializeConsent, serializeOffer } from '../utils/serializers.js';

export const candidateRouter = Router();
candidateRouter.use(requireAuth, requireRole('candidate'));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf' && !file.originalname.toLowerCase().endsWith('.pdf')) {
      return cb(new Error('Only PDF files are accepted'));
    }
    cb(null, true);
  },
});

candidateRouter.get('/overview', async (req, res, next) => {
  try {
    const candidateId = req.user!.id;
    const [offers, consent, grants, logs, notifications] = await Promise.all([
      prisma.offer.findMany({
        where: { candidateId },
        include: { documents: true, timeline: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.consentSetting.findUnique({ where: { candidateId } }),
      prisma.accessGrant.findMany({ where: { candidateId }, orderBy: { grantedAt: 'desc' } }),
      prisma.verificationLog.findMany({
        where: { candidateId },
        orderBy: { checkedAt: 'desc' },
        take: 25,
      }),
      prisma.notification.findMany({
        where: { OR: [{ userId: candidateId }, { targetRole: 'candidate', userId: null }] },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    res.json({
      offers: offers.map(serializeOffer),
      consent: consent ? serializeConsent(consent, grants) : null,
      verificationLogs: logs.map((l) => ({
        id: l.id,
        offerId: l.offerId,
        passportToken: l.passportToken,
        candidateId: l.candidateId,
        candidateName: l.candidateName,
        verifierOrg: l.verifierOrg,
        verifierName: l.verifierName,
        checkedAt: l.checkedAt.toISOString(),
        scopeAccessed: JSON.parse(l.scopeAccessed || '[]'),
        outcome: l.outcome,
      })),
      notifications: notifications.map((n) => ({
        id: n.id,
        targetRole: n.targetRole,
        title: n.title,
        message: n.message,
        timestamp: n.createdAt.toISOString(),
        read: n.read,
        category: n.category,
        linkTo: n.linkTo,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Step 1 -> Step 2 real PDF extraction preview
candidateRouter.post(
  '/offers/extract',
  uploadRateLimiter,
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(400, 'Please upload a PDF offer letter.');
      }
      validatePdfBuffer(req.file.buffer);
      const sha256Hash = sha256Buffer(req.file.buffer);
      const extraction = await extractPdfInformation(req.file.buffer);

      const exactDuplicate = await prisma.offerDocument.findFirst({
        where: { sha256Hash },
        include: { offer: { select: { offerCode: true } } },
      });

      res.json({
        fileName: req.file.originalname,
        fileSizeKb: Math.max(1, Math.round(req.file.size / 1024)),
        sha256Hash,
        extractionMethod: extraction.extractionMethod,
        pageCount: extraction.pageCount,
        metadata: extraction.metadata,
        claims: extraction.claims,
        textPreview: extraction.text.slice(0, 1200),
        exactDuplicateOfferCode: exactDuplicate?.offer.offerCode ?? null,
      });
    } catch (err) {
      next(err);
    }
  }
);

const submitOfferSchema = z.object({
  companyId: z.string().min(1),
  roleTitle: z.string().trim().min(2).max(120),
  department: z.string().trim().min(1).max(100),
  level: z.string().trim().min(1).max(60),
  location: z.string().trim().min(2).max(120),
  workMode: z.enum(['Remote', 'Hybrid', 'On-site']),
  employmentType: z.enum(['Full-Time', 'Contract']).default('Full-Time'),
  baseSalary: z.coerce.number().int().min(1000).max(5000000),
  annualBonus: z.coerce.number().int().min(0).max(5000000).default(0),
  equityTotal: z.coerce.number().int().min(0).max(20000000).default(0),
  equityVestingYears: z.coerce.number().int().min(1).max(10).default(4),
  signingBonus: z.coerce.number().int().min(0).max(5000000).default(0),
  startDate: z.string().min(4),
  expiresAt: z.string().min(4),
  clauses: z.string().optional(),
});

candidateRouter.post(
  '/offers',
  uploadRateLimiter,
  upload.single('file'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        throw new HttpError(400, 'Offer letter PDF file is required.');
      }
      const body = submitOfferSchema.parse(req.body);
      const company = await prisma.organization.findUnique({ where: { id: body.companyId } });
      if (!company) {
        throw new HttpError(404, 'Selected issuing company not found.');
      }

      const { storageKey, sizeBytes } = await savePrivatePdf(req.file.buffer, req.file.originalname);
      const sha256Hash = sha256Buffer(req.file.buffer);
      const extraction = await extractPdfInformation(req.file.buffer);

      const analysis = await analyzeOfferSubmission({
        sha256Hash,
        extraction,
        claimed: {
          companyId: company.id,
          companyName: company.name,
          companyDomain: company.domain,
          baseSalary: body.baseSalary,
          annualBonus: body.annualBonus,
          equityTotal: body.equityTotal,
          signingBonus: body.signingBonus,
          roleTitle: body.roleTitle,
        },
      });

      const aiAdvisory = await runAdvisoryAiAnalysis({
        extractedText: extraction.text,
        claimedSummary: `${company.name} ${body.roleTitle}, base $${body.baseSalary}, equity $${body.equityTotal}`,
        findings: analysis.findings,
      });

      const offerCode = `OFR-${new Date().getUTCFullYear()}-${generateCode('').replace('-', '')}`;
      const prefix = company.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'ORG';
      const passportToken = `OT-PASS-${offerCode.slice(-4)}-${prefix}`;
      const issuedAt = new Date();
      const passportSignature = signPassportPayload({
        passportToken,
        offerCode,
        sha256Hash,
        issuedAt: issuedAt.toISOString(),
      });

      const parsedClauses = body.clauses
        ? body.clauses
            .split(';')
            .map((c) => c.trim())
            .filter(Boolean)
        : [`Uploaded PDF: ${req.file.originalname} (${extraction.extractionMethod})`];

      const offer = await prisma.offer.create({
        data: {
          offerCode,
          passportToken,
          passportSignature,
          candidateId: req.user!.id,
          candidateName: req.user!.name,
          candidateEmail: req.user!.email,
          companyId: company.id,
          companyName: company.name,
          companyDomain: company.domain,
          roleTitle: body.roleTitle,
          department: body.department,
          level: body.level,
          location: body.location,
          workMode: body.workMode,
          employmentType: body.employmentType,
          baseSalary: body.baseSalary,
          annualBonus: body.annualBonus,
          equityTotal: body.equityTotal,
          equityVestingYears: body.equityVestingYears,
          signingBonus: body.signingBonus,
          issuedAt,
          startDate: body.startDate,
          expiresAt: body.expiresAt,
          source: 'candidate_uploaded',
          verificationStatus: 'Pending Verification',
          lifecycleStatus: 'under_review',
          clausesJson: JSON.stringify(parsedClauses),
          extractedText: extraction.text.slice(0, 20000),
          extractedClaimsJson: JSON.stringify(extraction.claims),
          anomalyFindingsJson: JSON.stringify(analysis.findings),
          aiAdvisoryJson: JSON.stringify(aiAdvisory),
          sha256Hash,
          textShinglesJson: JSON.stringify(analysis.shingles),
          documents: {
            create: {
              storageKey,
              originalFileName: req.file.originalname,
              mimeType: 'application/pdf',
              sizeBytes,
              sha256Hash,
              extractionMethod: extraction.extractionMethod,
            },
          },
          timeline: {
            create: {
              actorId: req.user!.id,
              actor: req.user!.name,
              actorRole: 'candidate',
              action: 'Uploaded PDF offer — Pending Verification',
              note:
                analysis.findings.length > 0
                  ? `${analysis.findings.length} structural/duplicate check(s) flagged for reviewer attention.`
                  : 'SHA-256 fingerprint & PDF extraction completed.',
            },
          },
        },
        include: { documents: true, timeline: true },
      });

      // Automatically surface high/critical structural findings as FraudAlert for review (never auto-verifies or auto-blacklists)
      const highFindings = analysis.findings.filter(
        (f) => f.severity === 'High' || f.severity === 'Critical'
      );
      if (highFindings.length > 0) {
        const alertCode = generateCode('FA');
        await prisma.fraudAlert.create({
          data: {
            alertCode,
            offerId: offer.id,
            candidateName: req.user!.name,
            companyName: company.name,
            severity: highFindings.some((f) => f.severity === 'Critical') ? 'Critical' : 'High',
            reason: highFindings.map((f) => f.message).join(' | '),
            claimedSummary: `$${body.baseSalary.toLocaleString()} base / $${body.equityTotal.toLocaleString()} equity`,
            referenceSummary: `Automated extraction (${extraction.extractionMethod}) & duplicate check`,
            reportedBy: 'OfferTrust Document Analysis Engine',
            status: 'open',
          },
        });
      }

      await createNotification({
        targetRole: 'company',
        title: `Candidate uploaded offer awaiting confirmation (${offerCode})`,
        message: `${req.user!.name} uploaded ${req.file.originalname} naming ${company.name}.`,
        category: 'verification',
        linkTo: '/company/verify-submitted',
      });

      await recordAudit({
        actorId: req.user!.id,
        actorName: req.user!.name,
        actorRole: 'candidate',
        action: 'UPLOADED_OFFER_PDF',
        resourceType: 'Offer',
        resourceId: offer.offerCode,
        details: `Uploaded ${req.file.originalname} (${sha256Hash.slice(0, 12)}...), method=${extraction.extractionMethod}, findings=${analysis.findings.length}.`,
      });

      res.status(201).json({ offer: serializeOffer(offer) });
    } catch (err) {
      next(err);
    }
  }
);

candidateRouter.patch('/offers/:id/lifecycle', async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(['accepted', 'declined']),
        note: z.string().max(400).optional(),
      })
      .parse(req.body);

    const offer = await prisma.offer.findUnique({ where: { id: req.params.id } });
    if (!offer || offer.candidateId !== req.user!.id) {
      throw new HttpError(404, 'Offer not found.');
    }

    const updated = await prisma.offer.update({
      where: { id: offer.id },
      data: {
        lifecycleStatus: body.status,
        timeline: {
          create: {
            actorId: req.user!.id,
            actor: req.user!.name,
            actorRole: 'candidate',
            action: `Candidate marked offer as ${body.status.toUpperCase()}`,
            note: body.note,
          },
        },
      },
      include: { documents: true, timeline: true },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'candidate',
      action: `OFFER_LIFECYCLE_${body.status.toUpperCase()}`,
      resourceType: 'Offer',
      resourceId: offer.offerCode,
      details: body.note ?? `Updated offer ${offer.offerCode} to ${body.status}.`,
    });

    res.json({ offer: serializeOffer(updated) });
  } catch (err) {
    next(err);
  }
});

candidateRouter.patch('/consent', async (req, res, next) => {
  try {
    const body = z
      .object({
        showEmployerAndRole: z.boolean().optional(),
        showBaseSalary: z.boolean().optional(),
        showBonusAndEquity: z.boolean().optional(),
        showSigningBonus: z.boolean().optional(),
        showStartDates: z.boolean().optional(),
        allowHrDirectorySearch: z.boolean().optional(),
        linkExpiryDays: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional(),
        requireEmailBeforeView: z.boolean().optional(),
      })
      .parse(req.body);

    const setting = await prisma.consentSetting.upsert({
      where: { candidateId: req.user!.id },
      update: body,
      create: { candidateId: req.user!.id, ...body },
    });

    const grants = await prisma.accessGrant.findMany({
      where: { candidateId: req.user!.id },
      orderBy: { grantedAt: 'desc' },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'candidate',
      action: 'UPDATED_CONSENT_SETTINGS',
      resourceType: 'Consent',
      resourceId: req.user!.id,
      details: `Updated fields: ${Object.keys(body).join(', ')}`,
    });

    res.json({ consent: serializeConsent(setting, grants) });
  } catch (err) {
    next(err);
  }
});

candidateRouter.post('/consent/grants', async (req, res, next) => {
  try {
    const body = z
      .object({
        organizationName: z.string().trim().min(2).max(120),
        requesterName: z.string().trim().min(2).max(100),
        requesterEmail: z.string().trim().email().max(150),
        expiryDays: z.number().int().min(1).max(365).default(30),
        scope: z
          .array(z.enum(['identity', 'offer_validity', 'compensation', 'dates']))
          .default(['identity', 'offer_validity', 'compensation', 'dates']),
      })
      .parse(req.body);

    const expiresAt = new Date(Date.now() + body.expiryDays * 86400000);
    const grant = await prisma.accessGrant.create({
      data: {
        candidateId: req.user!.id,
        organizationName: body.organizationName,
        requesterName: body.requesterName,
        requesterEmail: body.requesterEmail.toLowerCase(),
        scopeJson: JSON.stringify(body.scope),
        status: 'active',
        expiresAt,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'candidate',
      action: 'GRANTED_ORGANIZATION_ACCESS',
      resourceType: 'Consent',
      resourceId: grant.id,
      details: `Granted ${body.expiryDays}-day passport access to ${body.organizationName} (${body.requesterEmail}).`,
    });

    res.status(201).json({ grantId: grant.id });
  } catch (err) {
    next(err);
  }
});

candidateRouter.post('/consent/grants/:grantId/revoke', async (req, res, next) => {
  try {
    const grant = await prisma.accessGrant.findUnique({ where: { id: req.params.grantId } });
    if (!grant || grant.candidateId !== req.user!.id) {
      throw new HttpError(404, 'Access grant not found.');
    }

    await prisma.accessGrant.update({
      where: { id: grant.id },
      data: { status: 'revoked' },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'candidate',
      action: 'REVOKED_ACCESS_GRANT',
      resourceType: 'Consent',
      resourceId: grant.id,
      details: `Revoked access for ${grant.organizationName} (${grant.requesterEmail}).`,
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

candidateRouter.post('/notifications/:id/read', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: {
        id: req.params.id,
        OR: [{ userId: req.user!.id }, { targetRole: 'candidate', userId: null }],
      },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

candidateRouter.post('/notifications/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { OR: [{ userId: req.user!.id }, { targetRole: 'candidate', userId: null }] },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
