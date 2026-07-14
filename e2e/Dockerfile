FROM node:24-bookworm-slim AS dev
WORKDIR /app
COPY package*.json ./
RUN npm install
RUN npx playwright install --with-deps chromium
CMD ["npm", "test"]
