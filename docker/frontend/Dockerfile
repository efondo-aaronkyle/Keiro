# Node 22 Alpine container for Keiro Vue 3 + Vite PWA dev server (non-root)
FROM node:22-alpine AS dev

WORKDIR /app

COPY --chown=node:node frontend/package*.json ./
RUN mkdir -p /app/node_modules && chown -R node:node /app

USER node
RUN npm ci || npm install

EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
