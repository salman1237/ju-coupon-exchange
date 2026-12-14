FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
COPY server/package.json server/package.json
RUN npm install --workspace server --include-workspace-root
COPY server server
RUN npm run build --workspace server

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY server/package.json server/package.json
RUN npm install --workspace server --include-workspace-root --omit=dev
COPY --from=build /app/server/dist server/dist
COPY server/prisma server/prisma
EXPOSE 4000
CMD ["node", "server/dist/index.js"]
