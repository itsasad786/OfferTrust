# OfferTrust — Trust Every Offer. Verify Every Claim.

**OfferTrust** is a full-stack recruitment-tech SaaS platform that eliminates offer-letter fraud, protects candidate compensation privacy, and gives HR teams, issuing employers, and TrustOps administrators a single auditable verification ledger.

---

## 1. Chosen Vertical

**Vertical:** Recruitment-Tech & Employment Trust Infrastructure (HR Tech / Enterprise Verification SaaS)

In modern hiring loops, candidates frequently present competing offer letters during salary negotiation, while recruiters and employers struggle to verify whether an uploaded PDF offer is authentic or altered—without forcing candidates to leak sensitive compensation terms across unverified channels. OfferTrust bridges this trust gap across four distinct role-based workspaces:

1. **Candidate (`/candidate/*`)** — Manages received and uploaded offers, generates cryptographically signed QR Offer Passports, and enforces granular field-level consent and access revocation.
2. **HR Professional (`/hr/*`)** — Searches consent-enabled candidates, inspects signed Passports, submits issuer verification requests, views privacy-protected compensation percentiles, and escalates fraud alerts.
3. **Company (`/company/*`)** — Completes organization KYB checks, generates official signed PDF offer letters, confirms or flags candidate-submitted PDFs, and tracks acceptance analytics.
4. **Administrator / TrustOps (`/admin/*`)** — Governs organization KYB approvals, user accounts, global offer verification overrides, fraud investigations, the blacklist registry, appeals, and immutable audit logs.

> **Interactive Evaluation Mode (`/demo/*`):** The **"Launch Demo Workspace"** button opens a self-contained client-side sandbox (`localStorage`) pre-populated with sample data so reviewers can explore all four roles immediately without touching production database records.

---

## 2. Approach & Core Logic

OfferTrust is built around **zero-trust document verification** combined with **backend-enforced candidate consent**:

### A. Real Document Verification Pipeline (`server/src/services/`)
1. **Strict Ingestion & Private Storage (`storageService.ts`)**:
   - Validates `%PDF-` magic bytes and size limits (max `10 MB`) before storing documents outside any public static root (`server/storage/private/` locally, `/tmp` or S3-compatible object storage in serverless/cloud deployments).
   - Serves PDF downloads strictly through `GET /api/documents/:id/download` with IDOR ownership checks (accessible only to the owning Candidate, the issuing Company, or a TrustOps Admin—never to external HR or public endpoints).
2. **PDF Parsing & Tesseract OCR Fallback (`pdfService.ts`)**:
   - Extracts embedded text and PDF metadata via `pdfjs-dist` (`pdfjs-dist/legacy/build/pdf.mjs`).
   - Falls back to **Tesseract OCR** (`tesseract` CLI) when a PDF lacks a readable text layer (`< 40` characters extracted), and parses structured claims (employer, role, base salary, bonus, equity, signing bonus, start/expiry dates).
3. **SHA-256 Fingerprinting & Near-Duplicate Detection (`verificationService.ts`)**:
   - Computes an exact **SHA-256** hash of every uploaded or generated PDF to catch identical re-submissions (`EXACT_DUPLICATE_HASH`).
   - Builds normalized 4-gram text shingles and calculates **Jaccard similarity** against existing offers to surface near-duplicate templates with altered compensation (`NEAR_DUPLICATE_TEXT`).
   - Flags extracted-vs-claimed salary discrepancies (`>5%` delta), suspicious raster/image-editor PDF producers, blacklist matches, and unverified issuer organizations.
4. **Human-in-the-Loop & Independent Issuer Confirmation**:
   - Candidate-uploaded PDFs always enter as `Pending Verification`.
   - Automated and optional AI advisory checks (`GEMINI_API_KEY` / `OPENAI_API_KEY`) strictly produce **advisory signals**—AI never independently marks an offer `Verified` or blacklists an account. Only independent confirmation by the verified issuing company (`POST /api/company/submitted-offers/:id/confirm`) or TrustOps review transitions an uploaded offer to `Verified`.
5. **Cryptographically Signed QR Offer Passports (`utils/crypto.ts`, `passportRoutes.ts`)**:
   - Generates a unique Passport token (`OT-PASS-...`) paired with a detached **HMAC-SHA256** signature covering `{ passportToken, offerCode, sha256Hash, issuedAt }`.
   - Public QR verification (`GET /api/passports/:token/verify`) validates the signature using `crypto.timingSafeEqual`, checks expiration (`Expired`), and logs every lookup.

### B. Backend-Enforced Field-Level Consent (`candidateRoutes.ts`, `passportRoutes.ts`, `hrRoutes.ts`)
- Candidates toggle visibility independently for **Employer & Role**, **Base Salary**, **Bonus & Equity**, **Signing Bonus**, **Target Dates**, **HR Directory Discovery**, and **Verifier Email Gate**.
- Redaction happens **on the server** (`redactOfferForHr` and `buildConsentFilteredPassportResponse`) so restricted figures are never transmitted in network responses.
- Candidates can issue time-bound organization access grants and revoke them instantly; revoked or expired verifiers receive `403 Forbidden`.

---

## 3. How the Solution Works (Architecture)

```text
React 19 + TypeScript + Tailwind v4 + Framer Motion (dist/)
   │
   ├── /demo/*  ──► Isolated OfferTrustProvider (localStorage sandbox)
   │
   └── /auth/*, /candidate/*, /hr/*, /company/*, /admin/*, /verify/:token
          │
          ▼  (HTTP-only JWT Cookie + credentials: 'include')
Express + TypeScript API (server/src/app.ts & api/index.ts on Vercel)
   ├── Auth & RBAC Middleware (scrypt + timingSafeEqual + express-rate-limit + Helmet)
   ├── PDF & OCR Pipeline (pdfjs-dist + Tesseract + PDFKit + SHA-256 + Shingles)
   ├── Consent & Passport Engine (HMAC-SHA256 + Field Redaction + IDOR Guards)
   └── Prisma ORM ──► SQLite (local dev.db) / PostgreSQL (production / Vercel)
```

---

## 4. Assumptions & Design Decisions

1. **Database Portability (SQLite Locally, PostgreSQL on Vercel/Cloud)**:
   - `server/prisma/schema.prisma` defaults to **SQLite** so evaluators can migrate, seed, and run the full test suite locally with zero external dependencies.
   - `server/prisma/schema.postgres.prisma` mirrors the exact schema for **PostgreSQL** (`Neon`, `Supabase`, or `Vercel Postgres`) because Vercel serverless functions have ephemeral local storage.
2. **External Credentials Are Optional & Transparent**:
   - **SMTP (`SMTP_*`)**: When unconfigured, password-reset tokens are securely hashed (`SHA-256`) and stored in `PasswordResetToken`, and the API truthfully reports `smtpConfigured: false` rather than fabricating email delivery.
   - **AI Advisory (`GEMINI_API_KEY` / `OPENAI_API_KEY`)**: When unconfigured, deterministic structural, hash, and duplicate checks operate normally and the advisory object states `configured: false`.
   - **Object Storage (`S3_*`)**: Private PDFs save to `server/storage/private/` locally and `os.tmpdir()` when running on Vercel without S3 credentials configured.
3. **Role Registration Boundary**:
   - Public sign-up provisions `candidate`, `hr`, or `company` accounts; `admin` (TrustOps) accounts are provisioned exclusively through the controlled bootstrap seed (`npm --prefix server run seed`) to prevent privilege escalation.

---

## 5. Engineering Standards & Rubric Alignment

- **Code Quality**: Clean separation across domain types (`src/types/domain.ts`, `server/prisma/schema.prisma`), reusable UI primitives (`src/components/ui/*`), dual context isolation (`src/store/offerTrustContext.ts`), modular route routers (`server/src/routes/*`), and service abstractions (`server/src/services/*`).
- **Security**:
  - `scrypt` password hashing with 16-byte random salts & `crypto.timingSafeEqual`
  - `HttpOnly`, `SameSite=Lax` JWT session cookies (`Secure` in production)
  - Strict RBAC & IDOR checks on all candidate, company, admin, and document endpoints
  - `helmet` security headers, origin-checked CORS, `express-rate-limit` on auth/uploads/public verification, and `%PDF-` magic-byte upload validation
- **Efficiency**: Vite vendor chunk splitting (`vendor-react`, `vendor-motion`, `vendor-ui`), indexed Prisma queries across foreign keys & `sha256Hash`, and client-side memoized table filtering/sorting.
- **Testing**: Automated unit tests (`server/tests/unit.test.ts`) and end-to-end Supertest + Prisma integration tests (`server/tests/offertrust.test.ts`) runnable via `npm test`.
- **Accessibility**: Semantic landmarks (`<main id="main-content">`), skip-to-content links, keyboard Escape closing on drawers/modals, `aria-expanded` / `aria-label` / `aria-live="polite"` attributes, and `<MotionConfig reducedMotion="user">` respecting OS reduced-motion preferences.

---

## 6. Local Setup & Running Tests

### Prerequisites
- **Node.js 20+** (tested on Node `v24.13.0`) and **npm**
- Optional: **Tesseract OCR** (`tesseract`) on `PATH` for scanned PDF OCR fallback

### Quick Start
```bash
# 1. Install frontend and backend dependencies
npm install
npm --prefix server install

# 2. Configure backend environment
cp .env.example server/.env

# 3. Generate Prisma client, apply SQLite migrations, and seed bootstrap admin
npm --prefix server run prisma:generate
npm --prefix server run prisma:migrate -- --name init
npm --prefix server run seed

# 4. Start backend API (:4000) and Vite frontend (:5173)
npm run dev:server
# In a second terminal:
npm run dev
```

### Verification Commands
```bash
# Run unit + full-stack integration tests
npm test

# Type-check & build both frontend and backend
npm run build:all
```

---

## 7. Deploying to Vercel

This repository is preconfigured for Vercel via `vercel.json` and `api/index.ts`:
1. Provision a managed PostgreSQL database (e.g., **Neon**, **Supabase**, or **Vercel Postgres**) and copy its connection string (`DATABASE_URL`).
2. Import the GitHub repository into Vercel.
3. Configure Environment Variables in **Vercel Project Settings -> Environment Variables**:
   - `DATABASE_URL` = your PostgreSQL URL (`postgresql://...`)
   - `NODE_ENV` = `production`
   - `CLIENT_ORIGIN` = your Vercel deployment URL (e.g., `https://offertrust.vercel.app`)
   - `JWT_SECRET` = 32+ char random string
   - `PASSPORT_SIGNING_SECRET` = separate 32+ char random string
   - Optional: `SMTP_*`, `GEMINI_API_KEY` / `OPENAI_API_KEY`, `S3_*`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`
4. Push schema to PostgreSQL once from your machine:
   ```bash
   npx --prefix server prisma db push --schema=server/prisma/schema.postgres.prisma
   ```
5. Deploy via Vercel dashboard or `npx vercel --prod`. See [DEPLOYMENT.md](./DEPLOYMENT.md) for full environment variable details.
