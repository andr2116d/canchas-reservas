# Imagen de la API. Se construye desde la raíz del monorepo:
#   docker build -f server/Dockerfile --target produccion .
#   docker build -f server/Dockerfile --target migraciones .
FROM node:24-slim AS base
WORKDIR /app

# Dependencias del workspace del server, con el cliente de Prisma generado.
FROM base AS dependencias
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY server/prisma server/prisma
COPY server/prisma.config.ts server/
RUN npm ci --workspace server --include-workspace-root=false --ignore-scripts \
  && npm run db:generate -w server

FROM dependencias AS compilacion
COPY server server
RUN npm run db:generate -w server && npm run build -w server

# Tarea que aplica las migraciones pendientes antes de cada despliegue; lleva el CLI de Prisma.
FROM dependencias AS migraciones
ENV NODE_ENV=production
USER node
WORKDIR /app/server
CMD ["npx", "prisma", "migrate", "deploy"]

# La API: solo el código compilado y las dependencias de producción.
FROM base AS produccion
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY server/package.json server/
RUN npm ci --workspace server --include-workspace-root=false --omit=dev --ignore-scripts \
  && npm cache clean --force
COPY --from=compilacion /app/server/dist server/dist
USER node
WORKDIR /app/server
EXPOSE 3001
CMD ["node", "dist/main"]
