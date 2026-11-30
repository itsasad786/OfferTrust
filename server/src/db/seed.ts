import { env } from '../config/env.js';
import { prisma } from './prisma.js';
import { hashPassword } from '../utils/crypto.js';

/**
 * Production bootstrap script: provisions the initial Administrator account and
 * starter verified organization directory only if none exist yet.
 * Does NOT insert fake candidate offers or simulated fraud verdicts.
 */
async function main() {
  const existingAdmin = await prisma.user.findUnique({
    where: { email: env.bootstrapAdminEmail.toLowerCase() },
  });

  if (!existingAdmin) {
    const passwordHash = await hashPassword(env.bootstrapAdminPassword);
    await prisma.user.create({
      data: {
        email: env.bootstrapAdminEmail.toLowerCase(),
        passwordHash,
        name: 'Platform Administrator',
        role: 'admin',
        title: 'TrustOps Administrator',
        location: 'Remote',
        avatarInitials: 'PA',
      },
    });
    console.log(`[Seed] Created bootstrap administrator: ${env.bootstrapAdminEmail}`);
  } else {
    console.log(`[Seed] Bootstrap administrator already exists: ${env.bootstrapAdminEmail}`);
  }

  const orgCount = await prisma.organization.count();
  if (orgCount === 0) {
    await prisma.organization.create({
      data: {
        name: 'OfferTrust Reference Corp',
        domain: 'offertrust.local',
        industry: 'Software & Cloud',
        hqLocation: 'San Francisco, CA',
        sizeBand: '100-500',
        kybStatus: 'verified',
        domainDnsCheck: true,
        registryCheck: true,
        signatoryVerified: true,
        authorizedSignatory: 'Platform Administrator',
      },
    });
    console.log('[Seed] Created initial verified organization directory entry.');
  }
}

main()
  .catch((err) => {
    console.error('[Seed Failed]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
