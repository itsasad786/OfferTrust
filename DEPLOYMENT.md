# OfferTrust Production Deployment & Environment Guide

## 1. Environment Variables
Copy `.env.example` to `server/.env` (and configure in your container/PaaS secrets manager):

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | SQLite (`file:./dev.db`) for local development or PostgreSQL URL (`postgresql://...`) in production |
| `PORT` | Yes | Express API port (default `4000`) |
| `NODE_ENV` | Yes | `development` or `production` (`Secure` cookies & strict secret checks enabled in `production`) |
| `CLIENT_ORIGIN` | Yes | Allowed CORS origin for frontend (e.g. `https://app.offertrust.com`) |
| `JWT_SECRET` | Yes | 32+ char random secret for signing HTTP-only JWT session cookies |
| `PASSPORT_SIGNING_SECRET` | Yes | Separate 32+ char secret for HMAC-SHA256 QR Offer Passport signatures |
| `PRIVATE_STORAGE_DIR` | Yes | Private filesystem path outside any public static root (`./storage/private`) |
| `MAX_UPLOAD_MB` | No | Max PDF upload size in MB (default `10`) |
| `TESSERACT_CMD` | No | Path/command for Tesseract OCR v5+ binary (default `tesseract`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | SMTP credentials for password-reset emails. When unset, reset tokens are persisted in DB without claiming email delivery. |
| `GEMINI_API_KEY` or `OPENAI_API_KEY` | Optional | Enables advisory-only AI document analysis (`aiAdvisoryJson`). Never auto-verifies or auto-blacklists. |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Optional | Object storage configuration for multi-instance deployments. |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` | Bootstrap | Used solely by `npm --prefix server run seed` to create the initial Administrator account. |

## 2. Switching SQLite to PostgreSQL for Production & Vercel
1. A PostgreSQL-ready schema is included at `server/prisma/schema.postgres.prisma`.
2. Set `DATABASE_URL` to your PostgreSQL connection string (`postgresql://...`).
3. Push/deploy the schema:
   ```bash
   npx --prefix server prisma db push --schema=server/prisma/schema.postgres.prisma
   ```
4. For Vercel deployments, `vercel.json` automatically runs `npm run vercel-build`, routes `/api/*` to the serverless handler at `api/index.ts`, and serves the Vite SPA from `dist/`.

## 3. Local Full-Stack Development
```bash
# Terminal 1: API Server (http://localhost:4000)
npm --prefix server run prisma:migrate
npm --prefix server run seed
npm run dev:server

# Terminal 2: Frontend Vite Dev Server (http://localhost:5173)
npm run dev
```

## 4. Isolated Demo Workspace
The **"Launch Demo Workspace"** button and `/demo/*` routes operate strictly on client-side `localStorage` (`offertrust_demo_store_v1`) and never read from or mutate the production database.
