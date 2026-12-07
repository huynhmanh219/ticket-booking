FROM node:24-alpine AS builder

WORKDIR /app

RUN apk add --no-cache openssl

COPY package.json yarn.lock ./

RUN yarn install --ignore-engines --frozen-lockfile

COPY . .
RUN DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy" npx prisma generate
RUN yarn build


FROM node:24-alpine AS runner

WORKDIR /app
RUN apk add --no-cache openssl


ENV NODE_ENV=production


COPY package.json yarn.lock ./
RUN yarn install --production --ignore-engines --frozen-lockfile

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/dist ./dist

EXPOSE 3001
CMD ["sh","-c","npx prisma migrate deploy && node dist/main.js"]