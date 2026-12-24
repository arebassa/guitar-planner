FROM node:24-alpine AS dev
WORKDIR /app
COPY package*.json ./
RUN npm install
# Run tsx directly: `npm start` would print its banner on stdout, which is the MCP channel.
CMD ["node_modules/.bin/tsx", "src/infrastructure/entrypoints/index.ts"]
