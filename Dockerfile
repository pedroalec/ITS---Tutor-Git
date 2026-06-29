FROM node:22-alpine

WORKDIR /app

# Copia somente arquivos de dependência primeiro para aproveitar cache de build
COPY package*.json ./

RUN npm ci

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev:docker"]
