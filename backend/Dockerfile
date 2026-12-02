FROM node:22-alpine AS build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/backend/dist ./dist
COPY backend/db ./db
COPY backend/openapi ./openapi
COPY frontend /app/frontend
EXPOSE 3000
USER node
CMD ["node", "dist/server.js"]
