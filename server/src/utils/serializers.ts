import {
  AccessGrant,
  ConsentSetting,
  Offer,
  OfferDocument,
  OfferTimelineEvent,
  Organization,
  User,
} from '@prisma/client';
import { verifyPassportSignature } from './crypto.js';

export type OfferWithRelations = Offer & {
  documents: OfferDocument[];
  timeline: OfferTimelineEvent[];
};

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function isOfferExpired(offer: Pick<Offer, 'expiresAt' | 'verificationStatus'>): boolean {
  if (offer.verificationStatus === 'Expired') return true;
  if (!offer.expiresAt) return false;
  const exp = new Date(offer.expiresAt);
  if (Number.isNaN(exp.getTime())) return false;
  // End of expiration day
  exp.setUTCHours(23, 59, 59, 999);
  return Date.now() > exp.getTime();
}

export function serializeOffer(offer: OfferWithRelations) {
  const doc = offer.documents[0];
  const expired = isOfferExpired(offer);
  const effectiveVerification =
    expired && offer.verificationStatus === 'Pending Verification'
      ? 'Expired'
      : offer.verificationStatus;

  const signatureValid = verifyPassportSignature(
    {
      passportToken: offer.passportToken,
      offerCode: offer.offerCode,
      sha256Hash: offer.sha256Hash,
      issuedAt: offer.issuedAt.toISOString(),
    },
    offer.passportSignature
  );

  return {
    id: offer.id,
    offerCode: offer.offerCode,
    passportToken: offer.passportToken,
    passportSignature: offer.passportSignature,
    signatureValid,
    candidateId: offer.candidateId,
    candidateName: offer.candidateName,
    candidateEmail: offer.candidateEmail,
    companyId: offer.companyId,
    companyName: offer.companyName,
    companyDomain: offer.companyDomain,
    roleTitle: offer.roleTitle,
    department: offer.department,
    level: offer.level,
    location: offer.location,
    workMode: offer.workMode,
    employmentType: offer.employmentType,
    compensation: {
      baseSalary: offer.baseSalary,
      annualBonus: offer.annualBonus,
      equityTotal: offer.equityTotal,
      equityVestingYears: offer.equityVestingYears,
      signingBonus: offer.signingBonus,
      currency: offer.currency,
    },
    issuedAt: offer.issuedAt.toISOString(),
    startDate: offer.startDate,
    expiresAt: offer.expiresAt,
    source: offer.source,
    documentId: doc?.id,
    pdfFileName: doc?.originalFileName,
    pdfFileSizeKb: doc ? Math.max(1, Math.round(doc.sizeBytes / 1024)) : undefined,
    extractionMethod: doc?.extractionMethod,
    simulatedDocHash: offer.sha256Hash,
    sha256Hash: offer.sha256Hash,
    verificationStatus: effectiveVerification,
    lifecycleStatus: offer.lifecycleStatus,
    clauses: safeJsonParse<string[]>(offer.clausesJson, []),
    anomalyFindings: safeJsonParse(offer.anomalyFindingsJson, []),
    aiAdvisory: safeJsonParse(offer.aiAdvisoryJson, null),
    timeline: offer.timeline
      .slice()
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((evt) => ({
        id: evt.id,
        timestamp: evt.createdAt.toISOString(),
        actor: evt.actor,
        actorRole: evt.actorRole,
        action: evt.action,
        note: evt.note ?? undefined,
      })),
  };
}

export function serializeConsent(
  setting: ConsentSetting,
  grants: AccessGrant[]
) {
  const now = Date.now();
  return {
    candidateId: setting.candidateId,
    showEmployerAndRole: setting.showEmployerAndRole,
    showBaseSalary: setting.showBaseSalary,
    showBonusAndEquity: setting.showBonusAndEquity,
    showSigningBonus: setting.showSigningBonus,
    showStartDates: setting.showStartDates,
    allowHrDirectorySearch: setting.allowHrDirectorySearch,
    linkExpiryDays: setting.linkExpiryDays as 7 | 30 | 90,
    requireEmailBeforeView: setting.requireEmailBeforeView,
    grants: grants.map((g) => {
      const effectiveStatus =
        g.status === 'active' && g.expiresAt.getTime() < now ? 'expired' : g.status;
      return {
        id: g.id,
        organizationName: g.organizationName,
        requesterName: g.requesterName,
        requesterEmail: g.requesterEmail,
        grantedAt: g.grantedAt.toISOString(),
        expiresAt: g.expiresAt.toISOString(),
        scope: safeJsonParse<string[]>(g.scopeJson, []),
        status: effectiveStatus,
      };
    }),
  };
}

export function redactOfferForHr(
  offer: OfferWithRelations,
  consent: ConsentSetting | null
) {
  const base = serializeOffer(offer);
  const showEmployer = consent?.showEmployerAndRole ?? true;
  const showBase = consent?.showBaseSalary ?? false;
  const showBonusEquity = consent?.showBonusAndEquity ?? false;
  const showSigning = consent?.showSigningBonus ?? false;
  const showDates = consent?.showStartDates ?? true;

  return {
    ...base,
    // Never expose private candidate raw document download to unauthorized HR
    documentId: undefined,
    companyName: showEmployer ? base.companyName : 'Redacted by Candidate Consent',
    companyDomain: showEmployer ? base.companyDomain : 'redacted',
    roleTitle: showEmployer ? base.roleTitle : 'Redacted by Candidate Consent',
    startDate: showDates ? base.startDate : 'Redacted',
    expiresAt: showDates ? base.expiresAt : 'Redacted',
    compensation: {
      baseSalary: showBase ? base.compensation.baseSalary : 0,
      annualBonus: showBonusEquity ? base.compensation.annualBonus : 0,
      equityTotal: showBonusEquity ? base.compensation.equityTotal : 0,
      equityVestingYears: base.compensation.equityVestingYears,
      signingBonus: showSigning ? base.compensation.signingBonus : 0,
      currency: base.compensation.currency,
    },
    redactions: {
      employerAndRole: !showEmployer,
      baseSalary: !showBase,
      bonusAndEquity: !showBonusEquity,
      signingBonus: !showSigning,
      startDates: !showDates,
    },
  };
}

export function serializeUser(user: User & { organization?: Organization | null }) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    title: user.title,
    organizationId: user.organizationId ?? undefined,
    organizationName: user.organization?.name ?? undefined,
    location: user.location,
    status: user.status,
    avatarInitials: user.avatarInitials,
    workAuthDemo: user.workAuth ?? undefined,
    joinedAt: user.createdAt.toISOString(),
  };
}

export function serializeOrganization(org: Organization & { _count?: { offers: number } }) {
  return {
    id: org.id,
    name: org.name,
    domain: org.domain,
    industry: org.industry,
    hqLocation: org.hqLocation,
    sizeBand: org.sizeBand,
    kybStatus: org.kybStatus,
    domainDnsCheck: org.domainDnsCheck,
    registryCheck: org.registryCheck,
    signatoryVerified: org.signatoryVerified,
    authorizedSignatory: org.authorizedSignatory,
    joinedAt: org.createdAt.toISOString(),
    offersIssuedCount: org._count?.offers ?? 0,
  };
}
