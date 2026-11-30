import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { createNotification, recordAudit } from '../services/auditService.js';
import { extractPdfInformation, generateOfficialOfferPdf } from '../services/pdfService.js';
import { savePrivatePdf } from '../services/storageService.js';
import { buildTextShingles } from '../services/verificationService.js';
import { generateCode, hashPassword, sha256Buffer, signPassportPayload } from '../utils/crypto.js';
import { serializeOffer, serializeOrganization } from '../utils/serializers.js';

export const companyRouter = Router();
companyRouter.use(requireAuth, requireRole('company'));

async function getCompanyOrg(reqUserOrgId: string | null) {
  if (!reqUserOrgId) {
    throw new HttpError(400, 'Company account is not associated with an organization.');
  }
  const org = await prisma.organization.findUnique({
    where: { id: reqUserOrgId },
    include: { _count: { select: { offers: true } } },
  });
  if (!org) throw new HttpError(404, 'Organization not found.');
  return org;
}

companyRouter.get('/overview', async (req, res, next) => {
  try {
    const org = await getCompanyOrg(req.user!.organizationId);

    const [offers, auditLogs, notifications] = await Promise.all([
      prisma.offer.findMany({
        where: { companyId: org.id },
        include: { documents: true, timeline: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.findMany({
        where: {
          OR: [
            { organization: org.name },
            { actorRole: 'company', actorId: req.user!.id },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.notification.findMany({
        where: { OR: [{ userId: req.user!.id }, { targetRole: 'company', userId: null }] },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    // Real DB-derived analytics
    const acceptedCount = offers.filter((o) => o.lifecycleStatus === 'accepted').length;
    const decidedCount = offers.filter(
      (o) => o.lifecycleStatus === 'accepted' || o.lifecycleStatus === 'declined'
    ).length;
    const acceptanceRate = decidedCount > 0 ? Math.round((acceptedCount / decidedCount) * 100) : 0;

    const deptMap = new Map<string, { totals: number[]; bases: number[] }>();
    for (const o of offers) {
      const entry = deptMap.get(o.department) ?? { totals: [], bases: [] };
      entry.totals.push(
        o.baseSalary + o.annualBonus + Math.round(o.equityTotal / Math.max(1, o.equityVestingYears))
      );
      entry.bases.push(o.baseSalary);
      deptMap.set(o.department, entry);
    }

    const deptChartData = Array.from(deptMap.entries()).map(([label, vals]) => ({
      label,
      value: Math.round(vals.totals.reduce((a, b) => a + b, 0) / vals.totals.length / 1000),
      secondaryValue: Math.round(vals.bases.reduce((a, b) => a + b, 0) / vals.bases.length / 1000),
    }));

    const monthCounts = new Map<string, number>();
    for (const o of offers) {
      const label = o.issuedAt.toLocaleDateString('en-US', { month: 'short' });
      monthCounts.set(label, (monthCounts.get(label) ?? 0) + 1);
    }
    const monthlyTrend = Array.from(monthCounts.entries()).map(([label, value]) => ({
      label,
      value,
    }));

    res.json({
      organization: serializeOrganization(org),
      offers: offers.map(serializeOffer),
      analytics: {
        totalOffers: offers.length,
        acceptedCount,
        acceptanceRate,
        deptChartData,
        monthlyTrend,
      },
      auditLogs: auditLogs.map((l) => ({
        id: l.id,
        timestamp: l.createdAt.toISOString(),
        actorName: l.actorName,
        actorRole: l.actorRole,
        organization: l.organization ?? undefined,
        action: l.action,
        resourceType: l.resourceType,
        resourceId: l.resourceId,
        details: l.details,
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

const issueOfferSchema = z.object({
  candidateName: z.string().trim().min(2).max(120),
  candidateEmail: z.string().trim().email().max(150),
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
  clauses: z.array(z.string()).default([]),
});

companyRouter.post('/offers', async (req, res, next) => {
  try {
    const org = await getCompanyOrg(req.user!.organizationId);
    const body = issueOfferSchema.parse(req.body);
    const normalizedEmail = body.candidateEmail.toLowerCase();

    // Find existing candidate user or provision placeholder candidate account so offer belongs cleanly to candidateId
    let candidate = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!candidate) {
      const placeholderPass = await hashPassword(generateCode('TMP') + generateCode('PWD'));
      const initials =
        body.candidateName
          .split(/\s+/)
          .map((p) => p[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() || 'CD';

      candidate = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: placeholderPass,
          name: body.candidateName,
          role: 'candidate',
          title: body.roleTitle,
          location: body.location,
          avatarInitials: initials,
          consentSetting: {
            create: {
              showEmployerAndRole: true,
              showBaseSalary: true,
              showBonusAndEquity: true,
              showSigningBonus: false,
              showStartDates: true,
              allowHrDirectorySearch: true,
              linkExpiryDays: 30,
              requireEmailBeforeView: false,
            },
          },
        },
      });
    }

    const offerCode = `OFR-${new Date().getUTCFullYear()}-${generateCode('').replace('-', '')}`;
    const prefix = org.name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'ORG';
    const passportToken = `OT-PASS-${offerCode.slice(-4)}-${prefix}`;
    const issuedAt = new Date();

    const pdfBuffer = await generateOfficialOfferPdf({
      offerCode,
      passportToken,
      companyName: org.name,
      companyDomain: org.domain,
      candidateName: body.candidateName,
      candidateEmail: normalizedEmail,
      roleTitle: body.roleTitle,
      department: body.department,
      level: body.level,
      location: body.location,
      workMode: body.workMode,
      baseSalary: body.baseSalary,
      annualBonus: body.annualBonus,
      equityTotal: body.equityTotal,
      equityVestingYears: body.equityVestingYears,
      signingBonus: body.signingBonus,
      startDate: body.startDate,
      expiresAt: body.expiresAt,
      clauses: body.clauses,
    });

    const sha256Hash = sha256Buffer(pdfBuffer);
    const fileName = `${org.name.replace(/\s+/g, '')}_Offer_${body.candidateName.replace(/\s+/g, '')}_${offerCode}.pdf`;
    const { storageKey, sizeBytes } = await savePrivatePdf(pdfBuffer, fileName);
    const extraction = await extractPdfInformation(pdfBuffer);
    const shingles = buildTextShingles(extraction.text);

    const passportSignature = signPassportPayload({
      passportToken,
      offerCode,
      sha256Hash,
      issuedAt: issuedAt.toISOString(),
    });

    const offer = await prisma.offer.create({
      data: {
        offerCode,
        passportToken,
        passportSignature,
        candidateId: candidate.id,
        candidateName: body.candidateName,
        candidateEmail: normalizedEmail,
        companyId: org.id,
        companyName: org.name,
        companyDomain: org.domain,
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
        source: 'company_issued',
        verificationStatus: org.kybStatus === 'verified' ? 'Verified' : 'Pending Verification',
        lifecycleStatus: 'active',
        clausesJson: JSON.stringify(body.clauses),
        extractedText: extraction.text.slice(0, 20000),
        extractedClaimsJson: JSON.stringify(extraction.claims),
        anomalyFindingsJson: '[]',
        sha256Hash,
        textShinglesJson: JSON.stringify(shingles),
        documents: {
          create: {
            storageKey,
            originalFileName: fileName,
            mimeType: 'application/pdf',
            sizeBytes,
            sha256Hash,
            extractionMethod: 'generated',
          },
        },
        timeline: {
          create: {
            actorId: req.user!.id,
            actor: req.user!.name,
            actorRole: 'company',
            action:
              org.kybStatus === 'verified'
                ? 'Issued official offer PDF & signed Passport (Verified)'
                : 'Issued official offer PDF (Pending KYB verification)',
          },
        },
      },
      include: { documents: true, timeline: true },
    });

    await createNotification({
      userId: candidate.id,
      targetRole: 'candidate',
      title: `New offer issued by ${org.name}`,
      message: `${body.roleTitle} (${offerCode}) is ready in My Offers.`,
      category: 'offer',
      linkTo: '/candidate/offers',
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'company',
      organization: org.name,
      action: 'ISSUED_OFFER',
      resourceType: 'Offer',
      resourceId: offerCode,
      details: `Issued official PDF & signed Passport ${passportToken} for ${normalizedEmail}.`,
    });

    res.status(201).json({ offer: serializeOffer(offer) });
  } catch (err) {
    next(err);
  }
});

companyRouter.patch('/offers/:id/lifecycle', async (req, res, next) => {
  try {
    const org = await getCompanyOrg(req.user!.organizationId);
    const body = z
      .object({
        status: z.enum(['revoked', 'active']),
        note: z.string().max(400).optional(),
      })
      .parse(req.body);

    const offer = await prisma.offer.findUnique({ where: { id: req.params.id } });
    if (!offer || offer.companyId !== org.id) {
      throw new HttpError(404, 'Offer not found for your organization.');
    }

    const updated = await prisma.offer.update({
      where: { id: offer.id },
      data: {
        lifecycleStatus: body.status,
        verificationStatus: body.status === 'revoked' ? 'Rejected' : offer.verificationStatus,
        timeline: {
          create: {
            actorId: req.user!.id,
            actor: req.user!.name,
            actorRole: 'company',
            action: `Company updated lifecycle to ${body.status.toUpperCase()}`,
            note: body.note,
          },
        },
      },
      include: { documents: true, timeline: true },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'company',
      organization: org.name,
      action: `OFFER_${body.status.toUpperCase()}`,
      resourceType: 'Offer',
      resourceId: offer.offerCode,
      details: body.note ?? `Company updated ${offer.offerCode} to ${body.status}.`,
    });

    res.json({ offer: serializeOffer(updated) });
  } catch (err) {
    next(err);
  }
});

// Independent company/authorized HR issuer confirmation
companyRouter.post('/submitted-offers/:id/confirm', async (req, res, next) => {
  try {
    const org = await getCompanyOrg(req.user!.organizationId);
    const body = z
      .object({
        decision: z.enum(['verify', 'reject']),
        note: z.string().trim().min(3).max(500),
      })
      .parse(req.body);

    const offer = await prisma.offer.findUnique({ where: { id: req.params.id } });
    if (!offer || offer.companyId !== org.id) {
      throw new HttpError(404, 'Submitted offer not found for your organization.');
    }

    const nextVerif = body.decision === 'verify' ? 'Verified' : 'Rejected';
    const nextLife = body.decision === 'verify' ? 'active' : 'under_review';

    const updated = await prisma.offer.update({
      where: { id: offer.id },
      data: {
        verificationStatus: nextVerif,
        lifecycleStatus: nextLife,
        timeline: {
          create: {
            actorId: req.user!.id,
            actor: req.user!.name,
            actorRole: 'company',
            action:
              body.decision === 'verify'
                ? 'Issuer confirmed offer authenticity (Verified)'
                : 'Issuer rejected submission & flagged discrepancy',
            note: body.note,
          },
        },
      },
      include: { documents: true, timeline: true },
    });

    if (body.decision === 'reject') {
      await prisma.fraudAlert.create({
        data: {
          alertCode: generateCode('FA'),
          offerId: offer.id,
          candidateName: offer.candidateName,
          companyName: org.name,
          severity: 'High',
          reason: body.note,
          claimedSummary: `$${offer.baseSalary.toLocaleString()} base / ${offer.roleTitle}`,
          referenceSummary: `Rejected by issuing organization (${org.name})`,
          reportedBy: `${req.user!.name} (${org.name})`,
          status: 'open',
        },
      });
    }

    await createNotification({
      userId: offer.candidateId,
      targetRole: 'candidate',
      title: `Issuer review for ${offer.offerCode}: ${nextVerif}`,
      message: body.note,
      category: 'verification',
      linkTo: '/candidate/offers',
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'company',
      organization: org.name,
      action: body.decision === 'verify' ? 'ISSUER_CONFIRMED_OFFER' : 'ISSUER_REJECTED_OFFER',
      resourceType: 'Offer',
      resourceId: offer.offerCode,
      details: body.note,
    });

    res.json({ offer: serializeOffer(updated) });
  } catch (err) {
    next(err);
  }
});

companyRouter.post('/organization/verify-kyb', async (req, res, next) => {
  try {
    const org = await getCompanyOrg(req.user!.organizationId);
    const updated = await prisma.organization.update({
      where: { id: org.id },
      data: {
        domainDnsCheck: true,
        registryCheck: true,
        signatoryVerified: true,
        kybStatus: org.kybStatus === 'verified' ? 'verified' : 'pending_review',
      },
      include: { _count: { select: { offers: true } } },
    });

    await createNotification({
      targetRole: 'admin',
      title: `Organization KYB ready for review: ${org.name}`,
      message: `${org.name} (${org.domain}) submitted KYB verification evidence.`,
      category: 'verification',
      linkTo: '/admin/organizations',
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'company',
      organization: org.name,
      action: 'SUBMITTED_ORG_KYB',
      resourceType: 'Organization',
      resourceId: org.id,
      details: `Submitted DNS/registry/signatory KYB checklist for TrustOps approval.`,
    });

    res.json({ organization: serializeOrganization(updated) });
  } catch (err) {
    next(err);
  }
});

companyRouter.post('/notifications/:id/read', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: {
        id: req.params.id,
        OR: [{ userId: req.user!.id }, { targetRole: 'company', userId: null }],
      },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

companyRouter.post('/notifications/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { OR: [{ userId: req.user!.id }, { targetRole: 'company', userId: null }] },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
