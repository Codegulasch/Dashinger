# Für die Home-Assistant-App. Docker-Installationen ohne HA nehmen compose.yaml.
FROM node:22-alpine
LABEL io.hass.type="app" io.hass.version="0.5.0" io.hass.arch="aarch64|amd64"
RUN apk add --no-cache tzdata
WORKDIR /app
COPY package.json ./
COPY server server
COPY integration ./integration
COPY web web
ENV DATEN=/data PORT=8190
CMD ["node", "server/haupt.js"]
