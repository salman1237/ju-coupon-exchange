FROM node:20-alpine AS build
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json ./
COPY server/package.json server/package.json
RUN npm install --workspace server --include-workspace-root
COPY server server
RUN npx --workspace server prisma generate
RUN npm run build --workspace server

FROM node:20-alpine AS runtime
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY server/package.json server/package.json
RUN npm install --workspace server --include-workspace-root --omit=dev
COPY --from=build /app/server/dist server/dist
COPY server/prisma server/prisma
RUN npx --workspace server prisma generate
EXPOSE 4000
CMD ["sh", "-c", "npx --workspace server prisma migrate deploy && npx --workspace server tsx prisma/seed.ts && node server/dist/index.js"]
