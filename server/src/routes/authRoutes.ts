import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
} from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { authRateLimiter } from '../middleware/rateLimit.js';
import { recordAudit } from '../services/auditService.js';
import { isSmtpConfigured, sendTransactionalEmail } from '../services/emailService.js';
import { hashPassword, sha256String, verifyPassword } from '../utils/crypto.js';
import { serializeOrganization, serializeUser } from '../utils/serializers.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  password: z.string().min(8).max(128),
  role: z.enum(['candidate', 'hr', 'company']),
  title: z.string().trim().min(2).max(100).optional(),
  organizationName: z.string().trim().min(2).max(120).optional(),
  organizationDomain: z.string().trim().min(3).max(120).optional(),
  location: z.string().trim().min(2).max(100).default('Remote'),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

authRouter.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    let organizationId: string | null = null;
    if (body.role === 'hr' || body.role === 'company') {
      const orgName = body.organizationName?.trim() || `${body.name}'s Organization`;
      const emailDomain = normalizedEmail.split('@')[1] || 'company.local';
      const domain = (body.organizationDomain?.trim() || emailDomain).toLowerCase();

      const existingOrg = await prisma.organization.findUnique({ where: { domain } });
      if (existingOrg) {
        organizationId = existingOrg.id;
      } else {
        const createdOrg = await prisma.organization.create({
          data: {
            name: orgName,
            domain,
            hqLocation: body.location,
            kybStatus: 'pending_review',
            authorizedSignatory: body.name,
          },
        });
        organizationId = createdOrg.id;
      }
    }

    const initials =
      body.name
        .split(/\s+/)
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'OT';

    const passwordHash = await hashPassword(body.password);

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        name: body.name,
        role: body.role,
        title: body.title || `${body.role.toUpperCase()} Member`,
        location: body.location,
        workAuth: body.role === 'candidate' ? 'Not specified' : null,
        avatarInitials: initials,
        organizationId,
      },
      include: { organization: true },
    });

    if (body.role === 'candidate') {
      await prisma.consentSetting.create({
        data: {
          candidateId: user.id,
          showEmployerAndRole: true,
          showBaseSalary: true,
          showBonusAndEquity: true,
          showSigningBonus: false,
          showStartDates: true,
          allowHrDirectorySearch: true,
          linkExpiryDays: 30,
          requireEmailBeforeView: false,
        },
      });
    }

    await recordAudit({
      actorId: user.id,
      actorName: user.name,
      actorRole: body.role,
      organization: user.organization?.name ?? null,
      action: 'USER_REGISTERED',
      resourceType: 'User',
      resourceId: user.id,
      details: `Registered ${body.role} account (${user.email}).`,
    });

    const token = signSessionToken({ id: user.id, role: body.role });
    setSessionCookie(res, token);

    res.status(201).json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { organization: true },
    });

    if (!user) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const ok = await verifyPassword(body.password, user.passwordHash);
    if (!ok) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    if (user.status === 'suspended') {
      throw new HttpError(403, 'Account is suspended. Contact TrustOps administration.');
    }

    const token = signSessionToken({
      id: user.id,
      role: user.role as 'candidate' | 'hr' | 'company' | 'admin',
    });
    setSessionCookie(res, token);

    await recordAudit({
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role as 'candidate' | 'hr' | 'company' | 'admin',
      organization: user.organization?.name ?? null,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user.id,
      details: 'Authenticated via password login.',
    });

    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { organization: true },
    });
    if (!user) throw new HttpError(401, 'User not found');
    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const patchSchema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      title: z.string().trim().min(2).max(100).optional(),
      location: z.string().trim().min(2).max(100).optional(),
      workAuthDemo: z.string().trim().max(100).optional(),
    });
    const body = patchSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(body.name ? { name: body.name } : {}),
        ...(body.title ? { title: body.title } : {}),
        ...(body.location ? { location: body.location } : {}),
        ...(body.workAuthDemo !== undefined ? { workAuth: body.workAuthDemo } : {}),
      },
      include: { organization: true },
    });
    res.json({ user: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', authRateLimiter, async (req, res, next) => {
  try {
    const { email } = z.object({ email: z.string().trim().email() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    let emailDelivery = {
      delivered: false,
      configured: isSmtpConfigured(),
      message: isSmtpConfigured()
        ? 'If an account exists, reset instructions have been sent.'
        : 'SMTP delivery is unconfigured (set SMTP_HOST, SMTP_USER, SMTP_PASS in .env). Reset token was recorded in database.',
    };

    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: sha256String(rawToken),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      if (isSmtpConfigured()) {
        emailDelivery = await sendTransactionalEmail({
          to: user.email,
          subject: 'OfferTrust Password Reset Request',
          text: `Use this reset token within 60 minutes: ${rawToken}`,
        });
      }
    }

    res.json({
      ok: true,
      smtpConfigured: emailDelivery.configured,
      delivered: emailDelivery.delivered,
      message: emailDelivery.message,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', authRateLimiter, async (req, res, next) => {
  try {
    const body = z
      .object({
        token: z.string().min(10),
        newPassword: z.string().min(8).max(128),
      })
      .parse(req.body);

    const tokenHash = sha256String(body.token);
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new HttpError(400, 'Invalid or expired password reset token.');
    }

    const passwordHash = await hashPassword(body.newPassword);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/organizations', requireAuth, async (_req, res, next) => {
  try {
    const orgs = await prisma.organization.findMany({
      where: { kybStatus: { not: 'suspended' } },
      include: { _count: { select: { offers: true } } },
      orderBy: { name: 'asc' },
    });
    res.json({ organizations: orgs.map(serializeOrganization) });
  } catch (err) {
    next(err);
  }
});
