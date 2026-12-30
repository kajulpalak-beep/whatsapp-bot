FROM node:20-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates tar gzip && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY . .
RUN mkdir -p sessions botdata/tmp cache
ENV NODE_ENV=production
EXPOSE 5000
CMD ["node", "index.js"]
