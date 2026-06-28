FROM node:24-alpine AS dev
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm install
CMD ["npm", "start", "--", "--host", "0.0.0.0", "--poll", "500"]

FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm install
COPY . .
RUN npm run build
