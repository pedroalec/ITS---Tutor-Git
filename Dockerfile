FROM node:20-alpine

WORKDIR /app

# Copia somente arquivos de dependência primeiro para aproveitar cache de build
COPY package*.json ./

RUN npm ci

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
