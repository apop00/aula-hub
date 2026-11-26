FROM node:20-slim

WORKDIR /app

# Install server dependencies
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

# Install and build client
COPY client/package*.json ./client/
RUN npm --prefix client ci || npm --prefix client install
COPY client ./client
RUN npm --prefix client run build

# Copy server source
COPY server ./server

ENV NODE_ENV=production
ENV PORT=3001
ENV DATA_DIR=/data
ENV ENABLE_DEMO_SWITCH=false

EXPOSE 3001

CMD ["node", "server/index.js"]
