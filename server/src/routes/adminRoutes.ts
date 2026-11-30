import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { createNotification, recordAudit } from '../services/auditService.js';
import { generateCode } from '../utils/crypto.js';
import { serializeOffer, serializeOrganization, serializeUser } from '../utils/serializers.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/overview', async (req, res, next) => {
  try {
    const [
      organizations,
      users,
      offers,
      fraudAlerts,
      cases,
      blacklist,
      appeals,
      auditLogs,
      notifications,
    ] = await Promise.all([
      prisma.organization.findMany({
        include: { _count: { select: { offers: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.findMany({
        include: { organization: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.offer.findMany({
        include: { documents: true, timeline: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.fraudAlert.findMany({ orderBy: { detectedAt: 'desc' } }),
      prisma.investigationCase.findMany({
        include: { notes: { orderBy: { createdAt: 'asc' } } },
        orderBy: { openedAt: 'desc' },
      }),
      prisma.blacklistEntry.findMany({ orderBy: { addedAt: 'desc' } }),
      prisma.appealRecord.findMany({ orderBy: { submittedAt: 'desc' } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }),
      prisma.notification.findMany({
        where: { OR: [{ userId: req.user!.id }, { targetRole: 'admin', userId: null }] },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    const monthCounts = new Map<string, number>();
    for (const o of offers) {
      const label = o.issuedAt.toLocaleDateString('en-US', { month: 'short' });
      monthCounts.set(label, (monthCounts.get(label) ?? 0) + 1);
    }
    const throughputTrend = Array.from(monthCounts.entries()).map(([label, value]) => ({
      label,
      value,
    }));

    res.json({
      organizations: organizations.map(serializeOrganization),
      users: users.map(serializeUser),
      offers: offers.map(serializeOffer),
      fraudAlerts: fraudAlerts.map((a) => ({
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
      investigationCases: cases.map((c) => ({
        id: c.id,
        caseCode: c.caseCode,
        fraudAlertId: c.fraudAlertId ?? undefined,
        offerId: c.offerId ?? undefined,
        subjectName: c.subjectName,
        subjectType: c.subjectType,
        severity: c.severity,
        assignedTo: c.assignedTo,
        openedAt: c.openedAt.toISOString(),
        status: c.status,
        summary: c.summary,
        notes: c.notes.map((n) => ({
          id: n.id,
          author: n.author,
          timestamp: n.createdAt.toISOString(),
          content: n.content,
        })),
      })),
      blacklist: blacklist.map((b) => ({
        id: b.id,
        entryCode: b.entryCode,
        entityValue: b.entityValue,
        entityType: b.entityType,
        reason: b.reason,
        severity: b.severity,
        addedBy: b.addedBy,
        addedAt: b.addedAt.toISOString(),
        status: b.status,
      })),
      appeals: appeals.map((a) => ({
        id: a.id,
        appealCode: a.appealCode,
        caseId: a.caseId,
        appellantName: a.appellantName,
        appellantRole: a.appellantRole,
        submittedAt: a.submittedAt.toISOString(),
        statement: a.statement,
        evidenceFile: a.evidenceFile ?? undefined,
        status: a.status,
        decisionNote: a.decisionNote ?? undefined,
      })),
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
      throughputTrend,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/organizations/:id/status', async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(['verified', 'pending_review', 'info_requested', 'suspended']),
        note: z.string().max(400).optional(),
      })
      .parse(req.body);

    const org = await prisma.organization.findUnique({ where: { id: req.params.id } });
    if (!org) throw new HttpError(404, 'Organization not found.');

    const updated = await prisma.organization.update({
      where: { id: org.id },
      data: {
        kybStatus: body.status,
        ...(body.status === 'verified'
          ? { domainDnsCheck: true, registryCheck: true, signatoryVerified: true }
          : {}),
      },
      include: { _count: { select: { offers: true } } },
    });

    await createNotification({
      targetRole: 'company',
      title: `Organization KYB status updated: ${body.status}`,
      message: body.note ?? `TrustOps updated ${org.name} KYB status to ${body.status}.`,
      category: 'verification',
      linkTo: '/company/org-verification',
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: `ORG_KYB_${body.status.toUpperCase()}`,
      resourceType: 'Organization',
      resourceId: org.id,
      details: body.note ?? `Updated ${org.name} KYB status to ${body.status}.`,
    });

    res.json({ organization: serializeOrganization(updated) });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/users/:id/toggle-status', async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw new HttpError(404, 'User not found.');
    if (target.id === req.user!.id) {
      throw new HttpError(400, 'Cannot suspend your own active admin session.');
    }

    const nextStatus = target.status === 'active' ? 'suspended' : 'active';
    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { status: nextStatus },
      include: { organization: true },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: `USER_${nextStatus.toUpperCase()}`,
      resourceType: 'User',
      resourceId: target.id,
      details: `Changed account status for ${target.name} (${target.email}) to ${nextStatus}.`,
    });

    res.json({ user: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/offers/:id/verification', async (req, res, next) => {
  try {
    const body = z
      .object({
        verificationStatus: z.enum(['Verified', 'Pending Verification', 'Rejected', 'Expired']),
        note: z.string().trim().min(3).max(500),
      })
      .parse(req.body);

    const offer = await prisma.offer.findUnique({ where: { id: req.params.id } });
    if (!offer) throw new HttpError(404, 'Offer not found.');

    const updated = await prisma.offer.update({
      where: { id: offer.id },
      data: {
        verificationStatus: body.verificationStatus,
        lifecycleStatus: body.verificationStatus === 'Rejected' ? 'under_review' : offer.lifecycleStatus,
        timeline: {
          create: {
            actorId: req.user!.id,
            actor: req.user!.name,
            actorRole: 'admin',
            action: `Admin updated verification status to ${body.verificationStatus}`,
            note: body.note,
          },
        },
      },
      include: { documents: true, timeline: true },
    });

    await createNotification({
      userId: offer.candidateId,
      targetRole: 'candidate',
      title: `Offer verification update (${offer.offerCode})`,
      message: body.note,
      category: 'verification',
      linkTo: '/candidate/offers',
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: 'UPDATED_OFFER_VERIFICATION',
      resourceType: 'Offer',
      resourceId: offer.offerCode,
      details: `${body.verificationStatus}: ${body.note}`,
    });

    res.json({ offer: serializeOffer(updated) });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/fraud-alerts/:id/escalate', async (req, res, next) => {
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
          assignedTo: req.user!.name,
          status: 'open',
          summary: `${alert.reason}. Claimed: ${alert.claimedSummary}. Reference: ${alert.referenceSummary}.`,
          notes: {
            create: {
              author: req.user!.name,
              content: `Opened case from Fraud Report ${alert.alertCode}.`,
            },
          },
        },
      });
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: 'OPENED_INVESTIGATION_CASE',
      resourceType: 'Case',
      resourceId: caseCode,
      details: `Escalated fraud report ${alert.alertCode}.`,
    });

    res.status(201).json({ investigationCase: createdCase });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/fraud-alerts/:id/dismiss', async (req, res, next) => {
  try {
    const alert = await prisma.fraudAlert.findUnique({ where: { id: req.params.id } });
    if (!alert) throw new HttpError(404, 'Fraud alert not found.');
    await prisma.fraudAlert.update({ where: { id: alert.id }, data: { status: 'dismissed' } });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: 'DISMISSED_FRAUD_ALERT',
      resourceType: 'FraudAlert',
      resourceId: alert.alertCode,
      details: 'Dismissed after admin review.',
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/investigations/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(['open', 'in_review', 'resolved_fraud', 'resolved_cleared']),
        note: z.string().trim().min(1).max(800).optional(),
      })
      .parse(req.body);

    const kase = await prisma.investigationCase.findUnique({ where: { id: req.params.id } });
    if (!kase) throw new HttpError(404, 'Investigation case not found.');

    const updated = await prisma.investigationCase.update({
      where: { id: kase.id },
      data: {
        status: body.status,
        ...(body.note
          ? {
              notes: {
                create: {
                  author: req.user!.name,
                  content: body.note,
                },
              },
            }
          : {}),
      },
      include: { notes: { orderBy: { createdAt: 'asc' } } },
    });

    if (kase.offerId && (body.status === 'resolved_fraud' || body.status === 'resolved_cleared')) {
      await prisma.offer.update({
        where: { id: kase.offerId },
        data: {
          verificationStatus: body.status === 'resolved_fraud' ? 'Rejected' : 'Verified',
          lifecycleStatus: body.status === 'resolved_fraud' ? 'revoked' : 'active',
        },
      });
    }

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: `CASE_${body.status.toUpperCase()}`,
      resourceType: 'Case',
      resourceId: kase.caseCode,
      details: body.note ?? `Updated case ${kase.caseCode} to ${body.status}.`,
    });

    res.json({ investigationCase: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/blacklist', async (req, res, next) => {
  try {
    const body = z
      .object({
        entityValue: z.string().trim().min(2).max(200),
        entityType: z.enum(['Domain', 'Document Hash', 'Organization', 'Account']),
        reason: z.string().trim().min(4).max(500),
        severity: z.enum(['High', 'Critical']).default('High'),
      })
      .parse(req.body);

    const entry = await prisma.blacklistEntry.create({
      data: {
        entryCode: generateCode('BL'),
        entityValue: body.entityValue,
        entityType: body.entityType,
        reason: body.reason,
        severity: body.severity,
        addedBy: req.user!.name,
        status: 'active',
      },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: 'ADDED_BLACKLIST_ENTRY',
      resourceType: 'Blacklist',
      resourceId: entry.entryCode,
      details: `Blacklisted ${body.entityType}: ${body.entityValue} (${body.reason}).`,
    });

    res.status(201).json({ entry });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/blacklist/:id/toggle', async (req, res, next) => {
  try {
    const entry = await prisma.blacklistEntry.findUnique({ where: { id: req.params.id } });
    if (!entry) throw new HttpError(404, 'Blacklist entry not found.');

    const nextStatus = entry.status === 'active' ? 'lifted' : 'active';
    const updated = await prisma.blacklistEntry.update({
      where: { id: entry.id },
      data: { status: nextStatus },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: `BLACKLIST_${nextStatus.toUpperCase()}`,
      resourceType: 'Blacklist',
      resourceId: entry.entryCode,
      details: `${entry.entityValue} marked as ${nextStatus}.`,
    });

    res.json({ entry: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/appeals/:id/resolve', async (req, res, next) => {
  try {
    const body = z
      .object({
        decision: z.enum(['upheld', 'overturned']),
        decisionNote: z.string().trim().min(3).max(600),
      })
      .parse(req.body);

    const appeal = await prisma.appealRecord.findUnique({ where: { id: req.params.id } });
    if (!appeal) throw new HttpError(404, 'Appeal not found.');

    const updated = await prisma.appealRecord.update({
      where: { id: appeal.id },
      data: { status: body.decision, decisionNote: body.decisionNote },
    });

    if (body.decision === 'overturned') {
      await prisma.investigationCase.update({
        where: { id: appeal.caseId },
        data: { status: 'resolved_cleared' },
      });
    }

    await recordAudit({
      actorId: req.user!.id,
      actorName: req.user!.name,
      actorRole: 'admin',
      action: `APPEAL_${body.decision.toUpperCase()}`,
      resourceType: 'Appeal',
      resourceId: appeal.appealCode,
      details: body.decisionNote,
    });

    res.json({ appeal: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/notifications/:id/read', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: {
        id: req.params.id,
        OR: [{ userId: req.user!.id }, { targetRole: 'admin', userId: null }],
      },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/notifications/read-all', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { OR: [{ userId: req.user!.id }, { targetRole: 'admin', userId: null }] },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
