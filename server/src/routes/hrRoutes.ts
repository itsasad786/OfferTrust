import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { createNotification, recordAudit } from '../services/auditService.js';
import { generateCode } from '../utils/crypto.js';
import { redactOfferForHr } from '../utils/serializers.js';

export const hrRouter = Router();
hrRouter.use(requireAuth, requireRole('hr'));

hrRouter.get('/overview', async (req, res, next) => {
  try {
    const [offers, consents, requests, alerts, logs, notifications] = await Promise.all([
      prisma.offer.findMany({
        include: { documents: true, timeline: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.consentSetting.findMany(),
      prisma.verificationRequest.findMany({ orderBy: { requestedAt: 'desc' } }),
      prisma.fraudAlert.findMany({ orderBy: { detectedAt: 'desc' } }),
      prisma.auditLog.findMany({
        where: {
          OR: [{ actorRole: 'hr' }, { resourceType: 'Offer' }, { resourceType: 'FraudAlert' }],
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.notification.findMany({
        where: { OR: [{ userId: req.user!.id }, { targetRole: 'hr', userId: null }] },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    const consentMap = new Map(consents.map((c) => [c.candidateId, c]));

    // Enforce directory search consent and field-level redaction server-side
    const visibleOffers = offers
      .filter((o) => {
        const c = consentMap.get(o.candidateId);
        return c?.allowHrDirectorySearch ?? true;
      })
      .map((o) => redactOfferForHr(o, consentMap.get(o.candidateId) ?? null));

    res.json({
      offers: visibleOffers,
      verificationRequests: requests.map((r) => ({
        id: r.id,
        requestCode: r.requestCode,
        offerId: r.offerId,
        passportToken: r.passportToken,
        candidateId: r.candidateId,
        candidateName: r.candidateName,
        companyName: r.companyName,
        roleTitle: r.roleTitle,
        requestedByOrg: r.requestedByOrg,
        requestedByHr: r.requestedByHr,
        requestedAt: r.requestedAt.toISOString(),
        priority: r.priority,
        status: r.status,
        notes: r.notes,
      })),
      fraudAlerts: alerts.map((a) => ({
        id: a.id,
        alertCode: a.alertCode,
        offerId: a.offerId,
        candidateName: a.candidateName,
        companyName: a.companyName,
        severity: a.severity,
        reason: a.reason,
        claimedSummary: a.claimedSummary,
        referenceSummary: a.referenceSummary,
        detectedAt: a.detectedAt.toISOString(),
        reportedBy: a.reportedBy,
        status: a.status,
      })),
      auditLogs: logs.map((l) => ({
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

// Log consented passport lookup by HR
hrRouter.post('/offers/:id/check', async (req, res, next) => {
  try {
    const offer = await prisma.offer.findUnique({
      where: { id: req.params.id },
      include: { documents: true, timeline: true },
    });
    if (!offer) throw new HttpError(404, 'Offer not found.');

    const consent = await prisma.consentSetting.findUnique({
      where: { candidateId: offer.candidateId },
    });

    const scopeAccessed = ['Employer & Role'];
    if (consent?.showBaseSalary) scopeAccessed.push('Base Salary');
    if (consent?.showBonusAndEquity) scopeAccessed.push('Equity & Bonus');
    if (consent?.showStartDates) scopeAccessed.push('Start Date');

    const outcome =
      offer.verificationStatus === 'Verified'
        ? 'Verified Record'
        : offer.verificationStatus === 'Rejected'
          ? 'Discrepancy Noted'
          : consent && !consent.showBaseSalary
            ? 'Consent Restricted'
            : 'Pending Confirmation';

    await prisma.verificationLog.create({
      data: {
        offerId: offer.id,
        passportToken: offer.passportToken,
        candidateId: offer.candidateId,
        candidateName: offer.candidateName,
        verifierOrg: req.user!.organizationName ?? 'HR Reviewer',
        verifierName: req.user!.name,
        scopeAccessed: JSON.stringify(scopeAccessed),
        outcome,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'hr',
      organization: req.user!.organizationName,
      action: 'PASSPORT_LOOKUP',
      resourceType: 'Offer',
      resourceId: offer.offerCode,
      details: `HR inspected ${offer.passportToken} (${outcome}).`,
    });

    res.json({ offer: redactOfferForHr(offer, consent) });
  } catch (err) {
    next(err);
  }
});

hrRouter.post('/requests', async (req, res, next) => {
  try {
    const body = z
      .object({
        offerId: z.string().min(1),
        priority: z.enum(['Standard', 'Urgent']).default('Standard'),
        notes: z.string().trim().min(2).max(600),
      })
      .parse(req.body);

    const offer = await prisma.offer.findUnique({ where: { id: body.offerId } });
    if (!offer) throw new HttpError(404, 'Offer not found.');

    const request = await prisma.verificationRequest.create({
      data: {
        requestCode: generateCode('VR'),
        offerId: offer.id,
        passportToken: offer.passportToken,
        candidateId: offer.candidateId,
        candidateName: offer.candidateName,
        companyName: offer.companyName,
        roleTitle: offer.roleTitle,
        requestedById: req.user!.id,
        requestedByOrg: req.user!.organizationName ?? 'HR Team',
        requestedByHr: req.user!.name,
        priority: body.priority,
        status: 'pending',
        notes: body.notes,
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'hr',
      organization: req.user!.organizationName,
      action: 'CREATED_VERIFICATION_REQUEST',
      resourceType: 'Offer',
      resourceId: offer.offerCode,
      details: body.notes,
    });

    res.status(201).json({ requestId: request.id });
  } catch (err) {
    next(err);
  }
});

hrRouter.patch('/requests/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(['pending', 'verified', 'clarification_needed', 'rejected']),
        notes: z.string().max(600).optional(),
      })
      .parse(req.body);

    const existing = await prisma.verificationRequest.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new HttpError(404, 'Verification request not found.');

    const updated = await prisma.verificationRequest.update({
      where: { id: existing.id },
      data: {
        status: body.status,
        ...(body.notes ? { notes: body.notes } : {}),
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'hr',
      organization: req.user!.organizationName,
      action: `VERIFICATION_REQUEST_${body.status.toUpperCase()}`,
      resourceType: 'Offer',
      resourceId: existing.requestCode,
      details: body.notes ?? `Updated verification request to ${body.status}.`,
    });

    res.json({ request: updated });
  } catch (err) {
    next(err);
  }
});

// Aggregated privacy-protected compensation insights from persisted database offers
hrRouter.get('/compensation-insights', async (req, res, next) => {
  try {
    const levelFilter = typeof req.query.level === 'string' ? req.query.level : 'all';
    const allOffers = await prisma.offer.findMany({
      where: {
        verificationStatus: { not: 'Rejected' },
      },
      select: {
        level: true,
        department: true,
        baseSalary: true,
        annualBonus: true,
        equityTotal: true,
        equityVestingYears: true,
      },
    });

    const filtered =
      levelFilter === 'all'
        ? allOffers
        : allOffers.filter((o) => o.level.toLowerCase().includes(levelFilter.toLowerCase()));

    const totals = filtered
      .map((o) => o.baseSalary + o.annualBonus + Math.round(o.equityTotal / Math.max(1, o.equityVestingYears)))
      .sort((a, b) => a - b);

    const percentile = (arr: number[], p: number) => {
      if (arr.length === 0) return 0;
      const idx = Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * p)));
      return arr[idx];
    };

    const avgBase =
      filtered.length > 0
        ? Math.round(filtered.reduce((acc, o) => acc + o.baseSalary, 0) / filtered.length)
        : 0;

    // Anonymized cohort breakdown (no candidate PII or company names exposed)
    const cohorts = new Map<string, { totals: number[]; bases: number[] }>();
    for (const o of filtered) {
      const key = `${o.level.split('/')[0].trim()} · ${o.department}`;
      const entry = cohorts.get(key) ?? { totals: [], bases: [] };
      entry.totals.push(
        o.baseSalary + o.annualBonus + Math.round(o.equityTotal / Math.max(1, o.equityVestingYears))
      );
      entry.bases.push(o.baseSalary);
      cohorts.set(key, entry);
    }

    const chartData = Array.from(cohorts.entries())
      .slice(0, 6)
      .map(([label, v]) => ({
        label,
        value: Math.round(v.totals.reduce((a, b) => a + b, 0) / v.totals.length / 1000),
        secondaryValue: Math.round(v.bases.reduce((a, b) => a + b, 0) / v.bases.length / 1000),
      }));

    res.json({
      count: filtered.length,
      avgBase,
      p25: percentile(totals, 0.25),
      median: percentile(totals, 0.5),
      p75: percentile(totals, 0.75),
      p90: percentile(totals, 0.9),
      chartData,
      privacyNote:
        'Aggregated anonymized compensation statistics only; individual candidate identifiers are excluded.',
    });
  } catch (err) {
    next(err);
  }
});

hrRouter.post('/fraud-alerts', async (req, res, next) => {
  try {
    const body = z
      .object({
        offerId: z.string().min(1),
        severity: z.enum(['Low', 'Medium', 'High', 'Critical']),
        reason: z.string().trim().min(5).max(500),
        claimedSummary: z.string().trim().min(2).max(300),
        referenceSummary: z.string().trim().min(2).max(300),
      })
      .parse(req.body);

    const offer = await prisma.offer.findUnique({ where: { id: body.offerId } });
    if (!offer) throw new HttpError(404, 'Offer not found.');

    const alert = await prisma.fraudAlert.create({
      data: {
        alertCode: generateCode('FA'),
        offerId: offer.id,
        candidateName: offer.candidateName,
        companyName: offer.companyName,
        severity: body.severity,
        reason: body.reason,
        claimedSummary: body.claimedSummary,
        referenceSummary: body.referenceSummary,
        reportedBy: `${req.user!.name} (${req.user!.organizationName ?? 'HR'})`,
        status: 'open',
      },
    });

    await prisma.offer.update({
      where: { id: offer.id },
      data: {
        lifecycleStatus: 'under_review',
        timeline: {
          create: {
            actorId: req.user!.id,
            actor: req.user!.name,
            actorRole: 'hr',
            action: `Raised fraud alert ${alert.alertCode}`,
            note: body.reason,
          },
        },
      },
    });

    await createNotification({
      targetRole: 'admin',
      title: `New ${body.severity} Fraud Alert (${alert.alertCode})`,
      message: `${body.reason} on ${offer.offerCode}.`,
      category: 'security',
      linkTo: '/admin/fraud-reports',
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'hr',
      organization: req.user!.organizationName,
      action: 'CREATED_FRAUD_ALERT',
      resourceType: 'FraudAlert',
      resourceId: alert.alertCode,
      details: body.reason,
    });

    res.status(201).json({ alert });
  } catch (err) {
    next(err);
  }
});

hrRouter.post('/fraud-alerts/:id/escalate', async (req, res, next) => {
  try {
    const alert = await prisma.fraudAlert.findUnique({ where: { id: req.params.id } });
    if (!alert) throw new HttpError(404, 'Fraud alert not found.');

    const caseCode = generateCode('CASE');
    const createdCase = await prisma.$transaction(async (tx) => {
      await tx.fraudAlert.update({
        where: { id: alert.id },
        data: { status: 'escalated' },
      });

      return tx.investigationCase.create({
        data: {
          caseCode,
          fraudAlertId: alert.id,
          offerId: alert.offerId,
          subjectName: `${alert.candidateName} — ${alert.companyName}`,
          subjectType: 'Offer Document',
          severity: alert.severity === 'Low' ? 'Medium' : alert.severity,
          assignedTo: 'TrustOps Review Team',
          status: 'open',
          summary: `${alert.reason}. Claimed: ${alert.claimedSummary}. Reference: ${alert.referenceSummary}.`,
          notes: {
            create: {
              author: req.user!.name,
              content: `Escalated from Fraud Alert ${alert.alertCode}.`,
            },
          },
        },
      });
    });

    await createNotification({
      targetRole: 'admin',
      title: `Escalated Investigation ${caseCode}`,
      message: `Fraud alert ${alert.alertCode} escalated for TrustOps investigation.`,
      category: 'security',
      linkTo: '/admin/investigations',
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'hr',
      organization: req.user!.organizationName,
      action: 'ESCALATED_TO_INVESTIGATION',
      resourceType: 'Case',
      resourceId: caseCode,
      details: `Escalated alert ${alert.alertCode}.`,
    });

    res.status(201).json({ investigationCase: createdCase });
  } catch (err) {
    next(err);
  }
});

hrRouter.post('/fraud-alerts/:id/dismiss', async (req, res, next) => {
  try {
    const alert = await prisma.fraudAlert.findUnique({ where: { id: req.params.id } });
    if (!alert) throw new HttpError(404, 'Fraud alert not found.');

    await prisma.fraudAlert.update({
      where: { id: alert.id },
      data: { status: 'dismissed' },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'hr',
      organization: req.user!.organizationName,
      action: 'DISMISSED_FRAUD_ALERT',
      resourceType: 'FraudAlert',
      resourceId: alert.alertCode,
      details: 'Dismissed alert after review.',
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

hrRouter.post('/notifications/:id/read', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, OR: [{ userId: req.user!.id }, { targetRole: 'hr', userId: null }] },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

hrRouter.post('/notifications/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { OR: [{ userId: req.user!.id }, { targetRole: 'hr', userId: null }] },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
