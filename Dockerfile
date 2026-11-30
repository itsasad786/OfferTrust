# OfferTrust Production Dockerfile (Frontend + Backend)
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY server/package.json server/package-lock.json* ./server/
RUN npm --prefix server ci

COPY . .
RUN npm --prefix server run prisma:generate
RUN npm run build
RUN npm --prefix server run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Optional Tesseract OCR binary for scanned PDF fallback
RUN apk add --no-cache tesseract-ocr

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/server/package.json ./server/package.json
COPY --from=builder /app/server/node_modules ./server/node_modules
COPY --from=builder /app/server/prisma ./server/prisma

RUN mkdir -p /app/server/storage/private

EXPOSE 4000
CMD ["sh", "-c", "npx --prefix server prisma migrate deploy && node server/dist/index.js"]
