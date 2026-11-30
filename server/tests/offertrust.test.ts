import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const tempDir = path.join(os.tmpdir(), `offertrust-test-${Date.now()}`);
const testDbPath = path.join(tempDir, 'test.db');
const testStorageDir = path.join(tempDir, 'private-storage');

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${testDbPath}`;
process.env.PRIVATE_STORAGE_DIR = testStorageDir;
process.env.JWT_SECRET = 'test-jwt-secret-for-offertrust-suite-12345';
process.env.PASSPORT_SIGNING_SECRET = 'test-hmac-secret-for-offertrust-suite-12345';

let app: ReturnType<(typeof import('../src/app.js'))['createApp']>;
let prisma: (typeof import('../src/db/prisma.js'))['prisma'];
let generateOfficialOfferPdf: (typeof import('../src/services/pdfService.js'))['generateOfficialOfferPdf'];
let hashPassword: (typeof import('../src/utils/crypto.js'))['hashPassword'];

describe('OfferTrust Full-Stack Backend Integration', () => {
  beforeAll(async () => {
    await fs.mkdir(tempDir, { recursive: true });
    await fs.mkdir(testStorageDir, { recursive: true });

    // Apply Prisma schema to isolated SQLite test DB
    execFileSync(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['prisma', 'db', 'push', '--skip-generate'],
      {
        cwd: path.resolve(process.cwd()),
        env: { ...process.env, DATABASE_URL: `file:${testDbPath}` },
        stdio: 'pipe',
        shell: process.platform === 'win32',
      }
    );

    const appMod = await import('../src/app.js');
    const prismaMod = await import('../src/db/prisma.js');
    const pdfMod = await import('../src/services/pdfService.js');
    const cryptoMod = await import('../src/utils/crypto.js');

    app = appMod.createApp();
    prisma = prismaMod.prisma;
    generateOfficialOfferPdf = pdfMod.generateOfficialOfferPdf;
    hashPassword = cryptoMod.hashPassword;

    await prisma.user.create({
      data: {
        email: 'admin@test.offertrust',
        passwordHash: await hashPassword('AdminPass!2026'),
        name: 'Test Admin',
        role: 'admin',
        title: 'TrustOps Lead',
        location: 'Austin, TX',
        avatarInitials: 'TA',
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  });

  it('enforces authentication, RBAC, official offer PDF + signed QR, PDF upload mismatch/duplicate detection, IDOR protection, consent redaction, and TrustOps workflows', async () => {
    const adminAgent = request.agent(app);
    const companyAgent = request.agent(app);
    const candidateAgent = request.agent(app);
    const otherCandidateAgent = request.agent(app);
    const hrAgent = request.agent(app);

    // 1. Login Admin & register Company, Candidates, HR
    const adminLogin = await adminAgent
      .post('/api/auth/login')
      .send({ email: 'admin@test.offertrust', password: 'AdminPass!2026' });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');

    const compReg = await companyAgent.post('/api/auth/register').send({
      name: 'Marcus Vance',
      email: 'marcus@vanta.test',
      password: 'Password!123',
      role: 'company',
      title: 'VP Talent',
      organizationName: 'VantaScale Test',
      organizationDomain: 'vanta.test',
      location: 'San Francisco, CA',
    });
    expect(compReg.status).toBe(201);
    const companyOrgId = compReg.body.user.organizationId as string;

    const candReg = await candidateAgent.post('/api/auth/register').send({
      name: 'Maya Lin',
      email: 'maya@candidate.test',
      password: 'Password!123',
      role: 'candidate',
      title: 'Staff Engineer',
      location: 'San Francisco, CA',
    });
    expect(candReg.status).toBe(201);

    const otherCandReg = await otherCandidateAgent.post('/api/auth/register').send({
      name: 'Other Candidate',
      email: 'other@candidate.test',
      password: 'Password!123',
      role: 'candidate',
      title: 'Engineer',
      location: 'NYC',
    });
    expect(otherCandReg.status).toBe(201);

    const hrReg = await hrAgent.post('/api/auth/register').send({
      name: 'Elena HR',
      email: 'elena@helios.test',
      password: 'Password!123',
      role: 'hr',
      title: 'HR Partner',
      organizationName: 'Helios Test',
      organizationDomain: 'helios.test',
      location: 'New York, NY',
    });
    expect(hrReg.status).toBe(201);

    // RBAC check: Candidate cannot access Admin or Company endpoints
    const forbiddenAdmin = await candidateAgent.get('/api/admin/overview');
    expect(forbiddenAdmin.status).toBe(403);
    const forbiddenCompany = await hrAgent.post('/api/company/offers').send({});
    expect(forbiddenCompany.status).toBe(403);

    // 2. Admin approves Company KYB
    const approveOrg = await adminAgent
      .patch(`/api/admin/organizations/${companyOrgId}/status`)
      .send({ status: 'verified', note: 'KYB passed in test' });
    expect(approveOrg.status).toBe(200);
    expect(approveOrg.body.organization.kybStatus).toBe('verified');

    // 3. Company issues official offer -> generates real PDF + signed QR Passport
    const issueRes = await companyAgent.post('/api/company/offers').send({
      candidateName: 'Maya Lin',
      candidateEmail: 'maya@candidate.test',
      roleTitle: 'Staff Distributed Systems Engineer',
      department: 'Core Infra',
      level: 'L6',
      location: 'San Francisco, CA',
      workMode: 'Hybrid',
      baseSalary: 235000,
      annualBonus: 35000,
      equityTotal: 400000,
      equityVestingYears: 4,
      signingBonus: 25000,
      startDate: '2027-01-15',
      expiresAt: '2027-06-30',
      clauses: ['Standard 4-year vesting'],
    });
    expect(issueRes.status).toBe(201);
    const issuedOffer = issueRes.body.offer;
    expect(issuedOffer.verificationStatus).toBe('Verified');
    expect(issuedOffer.signatureValid).toBe(true);
    expect(issuedOffer.documentId).toBeTruthy();

    // 4. Verify signed QR Passport endpoint & tamper check
    const verifyGood = await request(app).get(
      `/api/passports/${issuedOffer.passportToken}/verify?sig=${issuedOffer.passportSignature}`
    );
    expect(verifyGood.status).toBe(200);
    expect(verifyGood.body.signatureValid).toBe(true);
    expect(verifyGood.body.baseSalary).toBe(235000);

    const verifyTampered = await request(app).get(
      `/api/passports/${issuedOffer.passportToken}/verify?sig=${'0'.repeat(64)}`
    );
    expect(verifyTampered.status).toBe(200);
    expect(verifyTampered.body.signatureValid).toBe(false);

    // 5. Private Document Access & IDOR prevention
    const ownerDownload = await candidateAgent.get(`/api/documents/${issuedOffer.documentId}/download`);
    expect(ownerDownload.status).toBe(200);
    expect(ownerDownload.headers['content-type']).toContain('application/pdf');

    const idorDownload = await otherCandidateAgent.get(
      `/api/documents/${issuedOffer.documentId}/download`
    );
    expect(idorDownload.status).toBe(403);

    const hrRawDownload = await hrAgent.get(`/api/documents/${issuedOffer.documentId}/download`);
    expect(hrRawDownload.status).toBe(403);

    // 6. Consent enforcement: hide baseSalary & enable email gate + grant/revoke
    await candidateAgent.patch('/api/candidate/consent').send({
      showBaseSalary: false,
      requireEmailBeforeView: true,
    });

    const gatedPassport = await request(app).get(`/api/passports/${issuedOffer.passportToken}/verify`);
    expect(gatedPassport.status).toBe(200);
    expect(gatedPassport.body.emailRequired).toBe(true);
    expect(gatedPassport.body.baseSalary).toBeUndefined();

    const unlockedPassport = await request(app)
      .post(`/api/passports/${issuedOffer.passportToken}/unlock`)
      .send({ verifierEmail: 'recruiter@partner.test' });
    expect(unlockedPassport.status).toBe(200);
    expect(unlockedPassport.body.emailRequired).toBe(false);
    expect(unlockedPassport.body.baseSalary).toBeNull();

    // HR Search must redact baseSalary (returns 0)
    const hrOverview = await hrAgent.get('/api/hr/overview');
    expect(hrOverview.status).toBe(200);
    const hrSawOffer = hrOverview.body.offers.find((o: { id: string }) => o.id === issuedOffer.id);
    expect(hrSawOffer.compensation.baseSalary).toBe(0);
    expect(hrSawOffer.documentId).toBeUndefined();

    // Grant then revoke access for specific email
    const grantRes = await candidateAgent.post('/api/candidate/consent/grants').send({
      organizationName: 'Partner Corp',
      requesterName: 'Bob Recruiter',
      requesterEmail: 'bob@partner.test',
      expiryDays: 30,
    });
    expect(grantRes.status).toBe(201);
    const revokeRes = await candidateAgent.post(
      `/api/candidate/consent/grants/${grantRes.body.grantId}/revoke`
    );
    expect(revokeRes.status).toBe(200);

    const revokedUnlock = await request(app)
      .post(`/api/passports/${issuedOffer.passportToken}/unlock`)
      .send({ verifierEmail: 'bob@partner.test' });
    expect(revokedUnlock.status).toBe(403);

    // 7. Reject invalid non-PDF upload (magic bytes)
    const badFileRes = await candidateAgent
      .post('/api/candidate/offers/extract')
      .attach('file', Buffer.from('NOT_A_PDF_HEADER'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(badFileRes.status).toBe(400);

    // 8. Real PDF upload -> extraction + SHA-256 + mismatch detection + duplicate detection
    const uploadedPdfBuffer = await generateOfficialOfferPdf({
      offerCode: 'EXT-9999',
      passportToken: 'EXT-PASS',
      companyName: 'VantaScale Test',
      companyDomain: 'vanta.test',
      candidateName: 'Maya Lin',
      candidateEmail: 'maya@candidate.test',
      roleTitle: 'Senior Engineer',
      department: 'Engineering',
      level: 'L5',
      location: 'Remote',
      workMode: 'Remote',
      baseSalary: 180000,
      annualBonus: 18000,
      equityTotal: 200000,
      equityVestingYears: 4,
      signingBonus: 10000,
      startDate: '2027-03-01',
      expiresAt: '2027-07-01',
      clauses: ['Standard employment agreement'],
    });

    const extractRes = await candidateAgent
      .post('/api/candidate/offers/extract')
      .attach('file', uploadedPdfBuffer, {
        filename: 'Vanta_Offer.pdf',
        contentType: 'application/pdf',
      });
    expect(extractRes.status).toBe(200);
    expect(extractRes.body.claims.baseSalary).toBe(180000);

    // Candidate submits inflated claimed baseSalary ($240,000 vs $180,000 extracted)
    const uploadSubmit = await candidateAgent
      .post('/api/candidate/offers')
      .field('companyId', companyOrgId)
      .field('roleTitle', 'Senior Engineer')
      .field('department', 'Engineering')
      .field('level', 'L5')
      .field('location', 'Remote')
      .field('workMode', 'Remote')
      .field('baseSalary', '240000')
      .field('annualBonus', '18000')
      .field('equityTotal', '200000')
      .field('signingBonus', '10000')
      .field('startDate', '2027-03-01')
      .field('expiresAt', '2027-07-01')
      .attach('file', uploadedPdfBuffer, {
        filename: 'Vanta_Offer.pdf',
        contentType: 'application/pdf',
      });
    expect(uploadSubmit.status).toBe(201);
    const uploadedOffer = uploadSubmit.body.offer;
    expect(uploadedOffer.verificationStatus).toBe('Pending Verification');
    expect(
      uploadedOffer.anomalyFindings.some(
        (f: { code: string }) => f.code === 'EXTRACTED_BASE_MISMATCH'
      )
    ).toBe(true);

    // Duplicate upload triggers EXACT_DUPLICATE_HASH
    const dupSubmit = await otherCandidateAgent
      .post('/api/candidate/offers')
      .field('companyId', companyOrgId)
      .field('roleTitle', 'Senior Engineer')
      .field('department', 'Engineering')
      .field('level', 'L5')
      .field('location', 'Remote')
      .field('workMode', 'Remote')
      .field('baseSalary', '180000')
      .field('annualBonus', '18000')
      .field('equityTotal', '200000')
      .field('signingBonus', '10000')
      .field('startDate', '2027-03-01')
      .field('expiresAt', '2027-07-01')
      .attach('file', uploadedPdfBuffer, {
        filename: 'Vanta_Offer_Copy.pdf',
        contentType: 'application/pdf',
      });
    expect(dupSubmit.status).toBe(201);
    expect(
      dupSubmit.body.offer.anomalyFindings.some(
        (f: { code: string }) => f.code === 'EXACT_DUPLICATE_HASH'
      )
    ).toBe(true);

    // 9. Company rejects fraudulent upload -> HR escalates -> Admin resolves & blacklists
    const companyReject = await companyAgent
      .post(`/api/company/submitted-offers/${uploadedOffer.id}/confirm`)
      .send({ decision: 'reject', note: 'Base salary inflated by $60k compared to HR record' });
    expect(companyReject.status).toBe(200);
    expect(companyReject.body.offer.verificationStatus).toBe('Rejected');

    const hrAlerts = (await hrAgent.get('/api/hr/overview')).body.fraudAlerts;
    expect(hrAlerts.length).toBeGreaterThan(0);
    const escalateRes = await hrAgent.post(`/api/hr/fraud-alerts/${hrAlerts[0].id}/escalate`);
    expect(escalateRes.status).toBe(201);
    const caseId = escalateRes.body.investigationCase.id as string;

    const resolveCase = await adminAgent.patch(`/api/admin/investigations/${caseId}`).send({
      status: 'resolved_fraud',
      note: 'Confirmed compensation alteration after PDF inspection.',
    });
    expect(resolveCase.status).toBe(200);
    expect(resolveCase.body.investigationCase.status).toBe('resolved_fraud');

    const blRes = await adminAgent.post('/api/admin/blacklist').send({
      entityValue: uploadedOffer.sha256Hash,
      entityType: 'Document Hash',
      reason: 'Confirmed altered offer PDF',
      severity: 'High',
    });
    expect(blRes.status).toBe(201);

    const adminOverview = await adminAgent.get('/api/admin/overview');
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.auditLogs.length).toBeGreaterThan(5);
  });
});
