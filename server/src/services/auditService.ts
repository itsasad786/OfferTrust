import { prisma } from '../db/prisma.js';
import { AppRole } from '../middleware/auth.js';

export async function recordAudit(input: {
  actorId?: string | null;
  actorName: string;
  actorRole: AppRole | 'system';
  organization?: string | null;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
}) {
  return prisma.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      actorName: input.actorName,
      actorRole: input.actorRole,
      organization: input.organization ?? null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      details: input.details,
    },
  });
}

export async function createNotification(input: {
  userId?: string | null;
  targetRole: AppRole;
  title: string;
  message: string;
  category: 'verification' | 'offer' | 'consent' | 'security';
  linkTo: string;
}) {
  return prisma.notification.create({
    data: {
      userId: input.userId ?? null,
      targetRole: input.targetRole,
      title: input.title,
      message: input.message,
      category: input.category,
      linkTo: input.linkTo,
    },
  });
}
