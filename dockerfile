# Etapa 1: instala as dependências, compila o TypeScript e gera o CSS do Tailwind
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && rm -rf src/ts

# Etapa 2: serve os arquivos estáticos com nginx
FROM nginx:alpine
COPY --from=build /app/src /usr/share/nginx/html
EXPOSE 80
