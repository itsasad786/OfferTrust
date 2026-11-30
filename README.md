# OfferTrust

**Cryptographic offer-letter verification, consent-based compensation sharing, and recruitment fraud governance.**

OfferTrust is a full-stack recruitment-tech SaaS platform designed to eliminate offer-letter tampering and unverified salary claims while giving candidates strict control over their compensation privacy. It connects **Candidates**, **HR Professionals**, **Issuing Companies**, and **TrustOps Administrators** around a shared verification ledger, cryptographically signed QR Offer Passports, and an evidence-backed fraud review workflow.

---

## Table of Contents

- [Live Application & Demo Workspace](#live-application--demo-workspace)
- [Key Features](#key-features)
- [Role-Based Workflows](#role-based-workflows)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Local Installation](#local-installation)
- [Environment Variables](#environment-variables)
- [API Overview](#api-overview)
- [Security & Privacy Model](#security--privacy-model)
- [Production Limitations & Optional Integrations](#production-limitations--optional-integrations)
- [Testing](#testing)
- [Deployment (Vercel & PostgreSQL)](#deployment-vercel--postgresql)
- [License](#license)

---

## Live Application & Demo Workspace

- **Production Web App & API:** Deployable directly to Vercel (frontend static SPA served from `dist/` + Express API routed through `/api/*`).
- **Interactive Evaluation Mode (`Launch Demo Workspace`):** Clicking **Launch Demo Workspace** on the landing page opens the `/demo/*` routes (`/demo/candidate`, `/demo/hr`, `/demo/company`, `/demo/admin`).
  - Runs entirely in the browser using seeded sample state in `localStorage` (`offertrust_demo_store_v1`).
  - Completely isolated from the Express API and database so evaluators can explore all four role dashboards immediately without creating accounts or modifying production records.

---

## Key Features

- **Real PDF Ingestion & Claim Extraction:** Validates `%PDF-` file signatures and extracts text/metadata using `pdfjs-dist`, with an optional **Tesseract OCR** CLI fallback for scanned PDFs lacking an embedded text layer.
- **SHA-256 Fingerprinting & Duplicate Detection:** Computes a SHA-256 hash for every uploaded or company-issued PDF (`EXACT_DUPLICATE_HASH`) and uses normalized 4-gram text shingling with Jaccard similarity (`NEAR_DUPLICATE_TEXT`) to detect edited copies of existing letters.
- **Independent Issuer Confirmation:** Candidate-uploaded offers always enter as `Pending Verification`. Automated checks and optional AI analysis remain strictly advisory; an uploaded offer transitions to `Verified` only after independent confirmation by the verified issuing company or TrustOps Admin review.
- **Signed QR Offer Passports:** Generates unique Passport tokens (`OT-PASS-...`) with detached **HMAC-SHA256** signatures verified via `crypto.timingSafeEqual`, with expiration tracking and lookup logging.
- **Backend-Enforced Field-Level Consent:** Candidates control visibility per field (employer/role, base salary, bonus/equity, signing bonus, target dates, HR directory visibility, and optional email-gate unlock). Redaction happens on the server before responses are sent.
- **Official Company Offer Issuance:** Verified organizations can generate official PDF offer letters (`pdfkit`) with unique Offer IDs, embedded hashes, and lifecycle status tracking (`Offered`, `Accepted`, `Declined`, `Withdrawn`, `Joined`).
- **Evidence-Based Fraud Governance & Appeals:** Supports fraud reporting, investigation case management, reasoned blacklisting, user appeals, and an immutable audit log.

---

## Role-Based Workflows

| Role | Route Prefix | Core Capabilities |
| --- | --- | --- |
| **Candidate** | `/candidate/*` | Profile management, multi-step PDF upload & claim review, offer status tracking, QR Offer Passport generation, field-level consent toggles, time-bound grant creation/revocation, and notifications. |
| **HR Professional** | `/hr/*` | Search consent-enabled candidates, submit offer verification checks/requests, inspect authorized compensation fields, view aggregated compensation insights, and file/escalate fraud alerts. |
| **Company** | `/company/*` | Organization registration & KYB submission, official PDF offer generation, confirming/rejecting candidate-submitted offers, lifecycle updates, and hiring analytics. |
| **Administrator (TrustOps)** | `/admin/*` | Organization KYB approvals, user status controls, manual verification overrides, fraud alert escalation, investigation cases, blacklist registry, appeal resolution, and full audit logs. |

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Framer Motion, Lucide React, `qrcode.react` |
| **Backend** | Node.js, Express 4, TypeScript, Zod, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `jsonwebtoken`, `multer` |
| **Document & PDF Pipeline** | `pdfjs-dist`, `pdf-parse`, `pdfkit`, Tesseract CLI (`tesseract`, optional OCR fallback) |
| **Database & ORM** | Prisma ORM (`@prisma/client` v6) — SQLite (`schema.prisma`) for local dev, PostgreSQL (`schema.postgres.prisma`) for production |
| **Testing** | Vitest, Supertest |

---

## Architecture

```text
+-------------------------------------------------------------------+
|  Browser Client (React 19 + TypeScript + Vite SPA)                |
|  ├── /demo/*  ──► Isolated client-side OfferTrustProvider          |
|  └── /auth/*, /candidate/*, /hr/*, /company/*, /admin/*, /verify  |
+---------------------------------+---------------------------------+
                                  | HTTPS (HttpOnly JWT Cookie)
                                  v
+-------------------------------------------------------------------+
|  Express API (server/src/app.ts & api/index.ts for Vercel)        |
|  ├── Security: Helmet, CORS, Rate Limiters, RBAC & IDOR Guards    |
|  ├── Verification: PDF/OCR Parser, SHA-256, Shingles, HMAC QR     |
|  ├── Privacy: Server-side field redaction & time-bound grants     |
|  └── Governance: Fraud reports, Investigations, Blacklist, Audit  |
+---------------------------------+---------------------------------+
                                  | Prisma Client
                                  v
+-------------------------------------------------------------------+
|  SQLite (local dev.db)  /  PostgreSQL (Neon, Supabase, etc.)      |
+-------------------------------------------------------------------+
```

---

## Local Installation

### Prerequisites

- **Node.js 20+** and **npm**
- **Optional:** **Tesseract OCR v5+** (`tesseract` available on `PATH`) for scanned PDF OCR fallback

### Setup Steps

```bash
# 1. Install root (frontend) and server (backend) dependencies
npm install
npm --prefix server install

# 2. Create backend environment config
cp .env.example server/.env

# 3. Generate Prisma client, run SQLite migrations, and seed bootstrap admin
npm --prefix server run prisma:generate
npm --prefix server run prisma:migrate -- --name init
npm --prefix server run seed
```

### Run in Development

Start the backend API (`http://localhost:4000`) and Vite dev server (`http://localhost:5173`) in separate terminals:

```bash
# Terminal 1: Backend API
npm run dev:server

# Terminal 2: Frontend
npm run dev
```

---

## Environment Variables

Configure these in `server/.env` for local development, or in your hosting provider's environment settings for production.

| Variable | Required | Default / Example | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | **Yes** | `file:./dev.db` | SQLite file path locally, or PostgreSQL connection URI (`postgresql://...`) in production. |
| `PORT` | Local | `4000` | Port for the standalone Express HTTP server. |
| `NODE_ENV` | **Yes (Prod)** | `development` / `production` | Enables `Secure` cookies and strict production secret validation when set to `production`. |
| `CLIENT_ORIGIN` | **Yes (Prod)** | `http://localhost:5173` | Allowed CORS origin for browser requests (exact `https://...` domain, no trailing slash). |
| `JWT_SECRET` | **Yes (Prod)** | *(dev fallback only)* | 16+ char (32+ recommended) secret for signing JWT session cookies. Throws in `production` if missing/weak. |
| `PASSPORT_SIGNING_SECRET` | **Yes (Prod)** | *(dev fallback only)* | Separate 16+ char (32+ recommended) secret for HMAC-SHA256 Offer Passport signatures. Throws in `production` if missing/weak. |
| `PRIVATE_STORAGE_DIR` | No | `./storage/private` | Directory for storing uploaded/generated PDFs outside public static roots (auto-falls back to OS temp dir on Vercel). |
| `MAX_UPLOAD_MB` | No | `10` | Maximum allowed PDF upload size in megabytes. |
| `TESSERACT_CMD` | No | `tesseract` | Executable path or command name for Tesseract OCR. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | *(unset)* | Enables transactional email delivery for password resets via `nodemailer`. |
| `GEMINI_API_KEY` or `OPENAI_API_KEY` | Optional | *(unset)* | Enables optional advisory document analysis (`aiAdvisoryJson`). |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Optional | *(unset)* | Object-storage configuration metadata (see [Production Limitations](#production-limitations--optional-integrations)). |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | Seed only | `admin@offertrust.local` | Used solely by `npm --prefix server run seed` to create the initial `admin` user. |

---

## API Overview

All application endpoints live under `/api`:

| Prefix | Highlights |
| --- | --- |
| `/api/health` | `GET /` — Returns API status, storage mode, SMTP status, and AI advisory status. |
| `/api/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `PATCH /profile`, `POST /forgot-password`, `POST /reset-password`, `GET /organizations`. |
| `/api/candidate` | `GET /overview`, `POST /offers/extract` (PDF extraction preview), `POST /offers`, `PATCH /offers/:id/lifecycle`, `PATCH /consent`, `POST /consent/grants`, `POST /consent/grants/:grantId/revoke`, notification endpoints. |
| `/api/hr` | `GET /overview`, `POST /offers/:id/check`, `POST /requests`, `PATCH /requests/:id`, `GET /compensation-insights`, `POST /fraud-alerts`, `POST /fraud-alerts/:id/escalate`, `POST /fraud-alerts/:id/dismiss`, notification endpoints. |
| `/api/company` | `GET /overview`, `POST /offers` (generates official PDF), `PATCH /offers/:id/lifecycle`, `POST /submitted-offers/:id/confirm`, `POST /organization/verify-kyb`, notification endpoints. |
| `/api/admin` | `GET /overview`, `PATCH /organizations/:id/status`, `POST /users/:id/toggle-status`, `PATCH /offers/:id/verification`, `POST /fraud-alerts/:id/escalate`, `POST /fraud-alerts/:id/dismiss`, `PATCH /investigations/:id`, `POST /blacklist`, `POST /blacklist/:id/toggle`, `POST /appeals/:id/resolve`, notification endpoints. |
| `/api/passports` | `GET /:token/verify`, `POST /:token/unlock` (consent-filtered QR Passport verification). |
| `/api/documents` | `GET /:id/download` (IDOR-protected PDF download for owning Candidate, issuing Company, or Admin). |

---

## Security & Privacy Model

- **Authentication & Passwords:** Passwords are hashed with Node's `crypto.scrypt` (16-byte random salt) and verified using `crypto.timingSafeEqual`. Sessions use `HttpOnly`, `SameSite=Lax` JWT cookies (`Secure: true` in production). Public registration only permits `candidate`, `hr`, and `company` roles; `admin` accounts are provisioned via the bootstrap seed script.
- **Authorization & IDOR Prevention:** Every role router enforces `requireAuth` and `requireRole`. Document downloads (`GET /api/documents/:id/download`) verify ownership or issuer/admin privileges before streaming any PDF.
- **Server-Side Redaction:** HR directory responses (`redactOfferForHr`) and Passport verification responses (`buildConsentFilteredPassportResponse`) filter compensation fields on the server according to the candidate's current `ConsentSetting` and `ConsentGrant` state.
- **HTTP & Upload Hardening:** Configured with `helmet`, strict origin-checked `cors`, `express-rate-limit` on auth (`30 req / 15m`), uploads (`25 req / 15m`), and public passport lookups (`60 req / 1m`), plus `%PDF-` magic-byte verification and path-traversal checks on storage keys.

---

## Production Limitations & Optional Integrations

- **Document Storage (`server/src/services/storageService.ts`):** `savePrivatePdf` and `readPrivatePdf` read and write files on the local filesystem (`env.privateStorageDir`). Even if `S3_*` environment variables are provided (which updates `/api/health` status metadata), direct S3 upload/download SDK calls are not yet implemented. When running on **Vercel serverless**, `PRIVATE_STORAGE_DIR` falls back to `os.tmpdir()/offertrust-private`, which is **ephemeral** across cold starts and function instances; persistent multi-instance deployments require integrating an object-store SDK (S3/R2/GCS) or a persistent volume.
- **Email Delivery (`server/src/services/emailService.ts`):** Password-reset emails require `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS`. When unconfigured, reset tokens are still securely hashed (`SHA-256`) and stored in `PasswordResetToken`, and the API reports `smtpConfigured: false` rather than simulating email delivery.
- **OCR Fallback (`server/src/services/pdfService.ts`):** Scanned PDFs with fewer than 40 extracted text characters trigger `tesseract` via child process; serverless environments without the Tesseract binary installed will fall back to PDF metadata/filename parsing only.
- **AI Advisory (`GEMINI_API_KEY` / `OPENAI_API_KEY`):** Optional and strictly advisory (`aiAdvisoryJson`); deterministic hash/shingle/metadata checks run regardless, and AI never auto-verifies or auto-blacklists.

---

## Testing

The backend includes both unit tests (`server/tests/unit.test.ts`) and an end-to-end Supertest + Prisma integration suite (`server/tests/offertrust.test.ts`):

```bash
# Run all unit and integration tests
npm test

# Type-check and build both frontend and backend
npm run build:all
```

---

## Deployment (Vercel & PostgreSQL)

This repository is preconfigured for Vercel via [vercel.json](./vercel.json) and [api/index.ts](./api/index.ts), with a PostgreSQL Prisma schema at [server/prisma/schema.postgres.prisma](./server/prisma/schema.postgres.prisma).

1. **Provision PostgreSQL:** Create a managed PostgreSQL database (e.g., Supabase or Neon) and obtain the connection string (`DATABASE_URL`).
2. **Push the PostgreSQL Schema:**
   ```bash
   DATABASE_URL="postgresql://..." npx --prefix server prisma db push --schema=server/prisma/schema.postgres.prisma
   ```
3. **Configure Vercel Environment Variables (Production):**
   - `DATABASE_URL`
   - `NODE_ENV=production`
   - `CLIENT_ORIGIN=https://<your-domain>.vercel.app`
   - `JWT_SECRET` (32+ char random string)
   - `PASSPORT_SIGNING_SECRET` (separate 32+ char random string)
4. **Deploy:** Connect the GitHub repository in Vercel (or run `npx vercel --prod`). Vercel runs `npm run vercel-build`, serves the Vite SPA from `dist/`, and routes `/api/*` to `api/index.ts`.

---

## License

Copyright © 2026 Asad Ali.  All rights reserved.
