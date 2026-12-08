FROM node:22-bookworm-slim

# Install LibreOffice Writer & standard fonts for headless DOCX-to-PDF conversion
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer \
    libreoffice-common \
    fonts-dejavu \
    fonts-liberation \
    ca-certificates \
    openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

COPY tsconfig*.json ./
COPY src ./src/
COPY templates ./templates/
COPY scripts ./scripts/

RUN npx prisma generate && npm run build

RUN mkdir -p /app/storage /app/data

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]
