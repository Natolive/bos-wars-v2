# Le jeu compilé (dist/, produit par la CI) et le serveur multijoueur ; le Caddy du serveur ajoute le HTTPS.
FROM node:22.23.2-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server server
COPY src/net src/net
COPY dist dist
USER node
CMD ["node", "server/index.ts"]
