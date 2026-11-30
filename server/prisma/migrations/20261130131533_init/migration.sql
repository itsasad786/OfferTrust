-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "industry" TEXT NOT NULL DEFAULT 'Technology',
    "hqLocation" TEXT NOT NULL DEFAULT 'San Francisco, CA',
    "sizeBand" TEXT NOT NULL DEFAULT '100-500',
    "kybStatus" TEXT NOT NULL DEFAULT 'pending_review',
    "domainDnsCheck" BOOLEAN NOT NULL DEFAULT false,
    "registryCheck" BOOLEAN NOT NULL DEFAULT false,
    "signatoryVerified" BOOLEAN NOT NULL DEFAULT false,
    "authorizedSignatory" TEXT NOT NULL DEFAULT 'Pending Signatory',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT 'Remote',
    "workAuth" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "avatarInitials" TEXT NOT NULL,
    "organizationId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "usedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "offerCode" TEXT NOT NULL,
    "passportToken" TEXT NOT NULL,
    "passportSignature" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "candidateName" TEXT NOT NULL,
    "candidateEmail" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "companyDomain" TEXT NOT NULL,
    "roleTitle" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "workMode" TEXT NOT NULL,
    "employmentType" TEXT NOT NULL DEFAULT 'Full-Time',
    "baseSalary" INTEGER NOT NULL,
    "annualBonus" INTEGER NOT NULL DEFAULT 0,
    "equityTotal" INTEGER NOT NULL DEFAULT 0,
    "equityVestingYears" INTEGER NOT NULL DEFAULT 4,
    "signingBonus" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "issuedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startDate" TEXT NOT NULL,
    "expiresAt" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "verificationStatus" TEXT NOT NULL DEFAULT 'Pending Verification',
    "lifecycleStatus" TEXT NOT NULL DEFAULT 'active',
    "clausesJson" TEXT NOT NULL DEFAULT '[]',
    "extractedText" TEXT,
    "extractedClaimsJson" TEXT,
    "anomalyFindingsJson" TEXT NOT NULL DEFAULT '[]',
    "aiAdvisoryJson" TEXT,
    "sha256Hash" TEXT NOT NULL,
    "textShinglesJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Offer_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Offer_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Organization" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OfferDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "offerId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256Hash" TEXT NOT NULL,
    "extractionMethod" TEXT NOT NULL DEFAULT 'pdf-parse',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OfferDocument_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "OfferTimelineEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "offerId" TEXT NOT NULL,
    "actorId" TEXT,
    "actor" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OfferTimelineEvent_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ConsentSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "candidateId" TEXT NOT NULL,
    "showEmployerAndRole" BOOLEAN NOT NULL DEFAULT true,
    "showBaseSalary" BOOLEAN NOT NULL DEFAULT true,
    "showBonusAndEquity" BOOLEAN NOT NULL DEFAULT true,
    "showSigningBonus" BOOLEAN NOT NULL DEFAULT false,
    "showStartDates" BOOLEAN NOT NULL DEFAULT true,
    "allowHrDirectorySearch" BOOLEAN NOT NULL DEFAULT true,
    "linkExpiryDays" INTEGER NOT NULL DEFAULT 30,
    "requireEmailBeforeView" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ConsentSetting_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AccessGrant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "candidateId" TEXT NOT NULL,
    "organizationName" TEXT NOT NULL,
    "requesterName" TEXT NOT NULL,
    "requesterEmail" TEXT NOT NULL,
    "scopeJson" TEXT NOT NULL DEFAULT '["identity","offer_validity","compensation","dates"]',
    "status" TEXT NOT NULL DEFAULT 'active',
    "grantedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    CONSTRAINT "AccessGrant_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VerificationRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestCode" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "passportToken" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "candidateName" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "roleTitle" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "requestedByOrg" TEXT NOT NULL,
    "requestedByHr" TEXT NOT NULL,
    "priority" TEXT NOT NULL DEFAULT 'Standard',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "notes" TEXT NOT NULL,
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "VerificationRequest_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "VerificationRequest_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "VerificationRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VerificationLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "offerId" TEXT NOT NULL,
    "passportToken" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "candidateName" TEXT NOT NULL,
    "verifierOrg" TEXT NOT NULL,
    "verifierName" TEXT NOT NULL,
    "scopeAccessed" TEXT NOT NULL DEFAULT '[]',
    "outcome" TEXT NOT NULL,
    "checkedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VerificationLog_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FraudAlert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "alertCode" TEXT NOT NULL,
    "offerId" TEXT NOT NULL,
    "candidateName" TEXT NOT NULL,
    "companyName" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "claimedSummary" TEXT NOT NULL,
    "referenceSummary" TEXT NOT NULL,
    "reportedBy" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "detectedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FraudAlert_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InvestigationCase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "caseCode" TEXT NOT NULL,
    "fraudAlertId" TEXT,
    "offerId" TEXT,
    "subjectName" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "assignedTo" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "summary" TEXT NOT NULL,
    "openedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InvestigationCase_fraudAlertId_fkey" FOREIGN KEY ("fraudAlertId") REFERENCES "FraudAlert" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "InvestigationCase_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "Offer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InvestigationNote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "caseId" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InvestigationNote_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "InvestigationCase" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BlacklistEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entryCode" TEXT NOT NULL,
    "entityValue" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "addedBy" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AppealRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "appealCode" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "appellantId" TEXT,
    "appellantName" TEXT NOT NULL,
    "appellantRole" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "evidenceFile" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decisionNote" TEXT,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AppealRecord_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "InvestigationCase" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "targetRole" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "linkTo" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT,
    "actorName" TEXT NOT NULL,
    "actorRole" TEXT NOT NULL,
    "organization" TEXT,
    "action" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "details" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Organization_domain_key" ON "Organization"("domain");

-- CreateIndex
CREATE INDEX "Organization_kybStatus_idx" ON "Organization"("kybStatus");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_organizationId_idx" ON "User"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_idx" ON "PasswordResetToken"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_offerCode_key" ON "Offer"("offerCode");

-- CreateIndex
CREATE UNIQUE INDEX "Offer_passportToken_key" ON "Offer"("passportToken");

-- CreateIndex
CREATE INDEX "Offer_candidateId_idx" ON "Offer"("candidateId");

-- CreateIndex
CREATE INDEX "Offer_companyId_idx" ON "Offer"("companyId");

-- CreateIndex
CREATE INDEX "Offer_verificationStatus_idx" ON "Offer"("verificationStatus");

-- CreateIndex
CREATE INDEX "Offer_sha256Hash_idx" ON "Offer"("sha256Hash");

-- CreateIndex
CREATE UNIQUE INDEX "OfferDocument_storageKey_key" ON "OfferDocument"("storageKey");

-- CreateIndex
CREATE INDEX "OfferDocument_offerId_idx" ON "OfferDocument"("offerId");

-- CreateIndex
CREATE INDEX "OfferDocument_sha256Hash_idx" ON "OfferDocument"("sha256Hash");

-- CreateIndex
CREATE INDEX "OfferTimelineEvent_offerId_idx" ON "OfferTimelineEvent"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "ConsentSetting_candidateId_key" ON "ConsentSetting"("candidateId");

-- CreateIndex
CREATE INDEX "AccessGrant_candidateId_status_idx" ON "AccessGrant"("candidateId", "status");

-- CreateIndex
CREATE INDEX "AccessGrant_requesterEmail_idx" ON "AccessGrant"("requesterEmail");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationRequest_requestCode_key" ON "VerificationRequest"("requestCode");

-- CreateIndex
CREATE INDEX "VerificationRequest_offerId_idx" ON "VerificationRequest"("offerId");

-- CreateIndex
CREATE INDEX "VerificationRequest_candidateId_idx" ON "VerificationRequest"("candidateId");

-- CreateIndex
CREATE INDEX "VerificationRequest_status_idx" ON "VerificationRequest"("status");

-- CreateIndex
CREATE INDEX "VerificationLog_candidateId_idx" ON "VerificationLog"("candidateId");

-- CreateIndex
CREATE INDEX "VerificationLog_offerId_idx" ON "VerificationLog"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "FraudAlert_alertCode_key" ON "FraudAlert"("alertCode");

-- CreateIndex
CREATE INDEX "FraudAlert_status_idx" ON "FraudAlert"("status");

-- CreateIndex
CREATE INDEX "FraudAlert_offerId_idx" ON "FraudAlert"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "InvestigationCase_caseCode_key" ON "InvestigationCase"("caseCode");

-- CreateIndex
CREATE INDEX "InvestigationCase_status_idx" ON "InvestigationCase"("status");

-- CreateIndex
CREATE INDEX "InvestigationNote_caseId_idx" ON "InvestigationNote"("caseId");

-- CreateIndex
CREATE UNIQUE INDEX "BlacklistEntry_entryCode_key" ON "BlacklistEntry"("entryCode");

-- CreateIndex
CREATE INDEX "BlacklistEntry_entityValue_status_idx" ON "BlacklistEntry"("entityValue", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AppealRecord_appealCode_key" ON "AppealRecord"("appealCode");

-- CreateIndex
CREATE INDEX "AppealRecord_status_idx" ON "AppealRecord"("status");

-- CreateIndex
CREATE INDEX "Notification_targetRole_read_idx" ON "Notification"("targetRole", "read");

-- CreateIndex
CREATE INDEX "Notification_userId_read_idx" ON "Notification"("userId", "read");

-- CreateIndex
CREATE INDEX "AuditLog_actorRole_idx" ON "AuditLog"("actorRole");

-- CreateIndex
CREATE INDEX "AuditLog_resourceType_resourceId_idx" ON "AuditLog"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
