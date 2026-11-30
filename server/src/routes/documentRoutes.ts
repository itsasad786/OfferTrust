import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { recordAudit } from '../services/auditService.js';
import { readPrivatePdf } from '../services/storageService.js';

export const documentRouter = Router();
documentRouter.use(requireAuth);

// Strict RBAC + IDOR-safe document download
documentRouter.get('/:id/download', async (req, res, next) => {
  try {
    const doc = await prisma.offerDocument.findUnique({
      where: { id: req.params.id },
      include: { offer: true },
    });

    if (!doc) {
      throw new HttpError(404, 'Document not found.');
    }

    const user = req.user!;
    const isOwnerCandidate = user.role === 'candidate' && doc.offer.candidateId === user.id;
    const isIssuerCompany =
      user.role === 'company' &&
      Boolean(user.organizationId) &&
      doc.offer.companyId === user.organizationId;
    const isAdmin = user.role === 'admin';

    if (!isOwnerCandidate && !isIssuerCompany && !isAdmin) {
      throw new HttpError(403, 'Forbidden: you do not have permission to access this private document.');
    }

    const buffer = await readPrivatePdf(doc.storageKey);

    await recordAudit({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      organization: user.organizationName,
      action: 'DOWNLOADED_PRIVATE_DOCUMENT',
      resourceType: 'Offer',
      resourceId: doc.offer.offerCode,
      details: `Downloaded ${doc.originalFileName}.`,
    });

    const safeFileName = doc.originalFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});
