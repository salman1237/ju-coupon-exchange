FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
COPY client/package.json client/package.json
RUN npm install --workspace client --include-workspace-root
COPY client client
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build --workspace client

FROM nginx:1.27-alpine AS runtime
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
EXPOSE 80
