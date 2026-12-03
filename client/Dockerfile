# Imagen de la web. Se construye desde la raíz del monorepo:
#   docker build -f client/Dockerfile .
FROM node:24-slim AS base
WORKDIR /app

FROM base AS dependencias
COPY package.json package-lock.json ./
COPY client/package.json client/
RUN npm ci --workspace client --include-workspace-root=false --ignore-scripts

# Salida standalone: Next copia solo lo que la web usa al ejecutarse.
FROM dependencias AS compilacion
COPY client client
# La dirección pública arma los enlaces absolutos de la metadata (imagen al compartir).
ARG URL_PUBLICA
ENV NEXT_TELEMETRY_DISABLED=1 SALIDA_STANDALONE=1 URL_PUBLICA=$URL_PUBLICA
RUN npm run build -w client

FROM base AS produccion
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
# Los archivos son del usuario node: Next guarda en .next/cache las imágenes que optimiza.
COPY --chown=node:node --from=compilacion /app/client/.next/standalone ./
COPY --chown=node:node --from=compilacion /app/client/.next/static client/.next/static
COPY --chown=node:node --from=compilacion /app/client/public client/public
USER node
EXPOSE 3000
CMD ["node", "client/server.js"]
